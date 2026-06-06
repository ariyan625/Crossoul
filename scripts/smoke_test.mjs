// Functional smoke test — logs in as a minted user and exercises every major
// feature's real read+write path (RLS applies, so this proves the app's flows
// still work after the 039/040/041/042 lockdown). Cleans up after itself.
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
const U = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY
const svcH = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' }
const rid = Math.random().toString(36).slice(2, 8)
const j = async r => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }
let pass = 0, fail = 0
const ok = (label, cond, detail = '') => { console.log(`${cond ? '✅' : '🔴'} ${label}${detail ? ' — ' + detail : ''}`); cond ? pass++ : fail++ }

let aId, aTok, postId, convId, couponId
const aH = () => ({ apikey: ANON, Authorization: `Bearer ${aTok}`, 'Content-Type': 'application/json', Prefer: 'return=representation' })
const post = (path, body) => fetch(`${U}/rest/v1/${path}`, { method: 'POST', headers: aH(), body: JSON.stringify(body) })
const get = (path, tok = aTok) => fetch(`${U}/rest/v1/${path}`, { headers: { apikey: ANON, Authorization: `Bearer ${tok}` } })
const rpc = (fn, body) => fetch(`${U}/rest/v1/rpc/${fn}`, { method: 'POST', headers: aH(), body: JSON.stringify(body) })

try {
  // setup
  const email = `smoke_${rid}@example.com`
  aId = (await j(await fetch(`${U}/auth/v1/admin/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ email, password: 'Smoke!' + rid, email_confirm: true }) }))).id
  await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ id: aId, username: `smoke_${rid}` }) })
  aTok = (await j(await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'Smoke!' + rid }) }))).access_token
  ok('login + session', !!aTok)

  // 1. profile (get_my_profile RPC)
  const mp = await j(await rpc('get_my_profile', {}))
  ok('get_my_profile', Array.isArray(mp) && mp[0]?.id === aId, `username=${mp?.[0]?.username}`)

  // 2. feed read (posts_safe with embedded author from 040)
  const feed = await j(await get('posts_safe?select=id,content,author_username,campus_name&limit=5'))
  ok('feed read (posts_safe + author)', Array.isArray(feed) && 'author_username' in (feed[0] ?? { author_username: 1 }))

  // 3. create post
  const np = await j(await post('posts', { user_id: aId, content: `SMOKE_${rid}`, is_anonymous: false }))
  postId = Array.isArray(np) ? np[0]?.id : null
  ok('create post', !!postId)

  // 4. comment
  if (postId) {
    const nc = await j(await post('comments', { post_id: postId, user_id: aId, content: 'smoke comment', is_anonymous: false }))
    ok('create comment', Array.isArray(nc) && nc[0]?.id)
    const cs = await j(await get(`comments?select=id&post_id=eq.${postId}`))
    ok('read own comments', Array.isArray(cs) && cs.length >= 1, `${cs.length}`)
  }

  // 5. like + read (post_likes authenticated-only from 042)
  if (postId) {
    const nl = await post('post_likes', { post_id: postId, user_id: aId })
    ok('like post', nl.status === 201)
    const likes = await j(await get(`post_likes?select=post_id&post_id=eq.${postId}`))
    ok('read likes (authenticated)', Array.isArray(likes) && likes.length >= 1)
  }

  // 6. checkin + count RPC (041)
  const cafe = (await j(await fetch(`${U}/rest/v1/cafes?select=id&limit=1`, { headers: svcH })))[0]
  if (cafe) {
    const ci = await post('cafe_checkins', { user_id: aId, cafe_id: cafe.id })
    ok('check in', ci.status === 201)
    const counts = await j(await rpc('cafe_checkin_counts', { p_cafe_ids: [cafe.id] }))
    ok('cafe_checkin_counts RPC', Array.isArray(counts) && Number(counts[0]?.count ?? 0) >= 1)
  }

  // 7. claim coupon (cap trigger from 039)
  const item = (await j(await fetch(`${U}/rest/v1/cafe_menu_items?select=id,cafe_id,name,discount_percent,max_claims&discount_percent=gt.0&max_claims=is.null&limit=1`, { headers: svcH }))) [0]
  if (item) {
    const code = `SMOKE-${rid.toUpperCase()}`
    const cp = await post('coupons', { user_id: aId, cafe_id: item.cafe_id, code, menu_item_id: item.id, discount_percent: item.discount_percent, item_name: item.name, expires_at: new Date(Date.now() + 864e5).toISOString() })
    const cpj = await j(cp); couponId = Array.isArray(cpj) ? cpj[0]?.id : null
    ok('claim coupon (cap trigger)', cp.status === 201, `code=${code}`)
    const myc = await j(await get(`coupons?select=code&user_id=eq.${aId}`))
    ok('read my coupons', Array.isArray(myc) && myc.length >= 1)
  }

  // 8. conversation + message (member-gated messages from 041)
  const conv = await j(await post('conversations', { type: 'direct' }))
  convId = Array.isArray(conv) ? conv[0]?.id : null
  if (convId) {
    await post('conversation_members', { conversation_id: convId, user_id: aId })
    const msg = await post('messages', { conversation_id: convId, sender_id: aId, content: 'smoke msg' })
    ok('send message (own convo)', msg.status === 201)
    const back = await j(await get(`messages?select=content&conversation_id=eq.${convId}`))
    ok('read own convo messages', Array.isArray(back) && back.length >= 1)
  }

  // 9. poll tallies RPC + cafes/menu read
  const pt = await rpc('poll_tallies', { p_post_ids: [] }); ok('poll_tallies RPC', pt.status === 200)
  const cafes = await j(await get('cafes?select=id,name&limit=3')); ok('cafes read', Array.isArray(cafes) && cafes.length > 0)
  const menu = await j(await get('cafe_menu_items?select=id,name&limit=3')); ok('menu items read', Array.isArray(menu))
} catch (e) { console.log('ERROR:', e.message); fail++ }
finally {
  if (convId) await fetch(`${U}/rest/v1/conversations?id=eq.${convId}`, { method: 'DELETE', headers: svcH })
  if (couponId) await fetch(`${U}/rest/v1/coupons?id=eq.${couponId}`, { method: 'DELETE', headers: svcH })
  if (postId) await fetch(`${U}/rest/v1/posts?id=eq.${postId}`, { method: 'DELETE', headers: svcH })
  if (aId) await fetch(`${U}/auth/v1/admin/users/${aId}`, { method: 'DELETE', headers: svcH })
  console.log(`\n──────── ${pass} passed, ${fail} failed ────────`)
}
