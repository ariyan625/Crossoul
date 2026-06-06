// RED TEAM round 2 — verify 043 fixes + new vectors. Mints attacker A + victim B,
// attacks via A's JWT, cleans up. AUTHORIZED testing on own pre-launch app.
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
const U = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY
const svcH = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' }
const rid = Math.random().toString(36).slice(2, 8)
const j = async r => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }
const H = (tok, x = {}) => ({ apikey: ANON, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', ...x })
const VULN = (l, bad, d = '') => console.log(`${bad ? '🔴 VULNERABLE' : '✅ safe      '} | ${l}${d ? ' — ' + d : ''}`)
const PASS = (l, ok, d = '') => console.log(`${ok ? '✅ works    ' : '🔴 BROKE   '} | ${l}${d ? ' — ' + d : ''}`)
const mint = async e => (await j(await fetch(`${U}/auth/v1/admin/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ email: e, password: 'A2!' + rid, email_confirm: true }) }))).id
const signin = async e => (await j(await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: 'A2!' + rid }) }))).access_token
const post = (tok, path, body) => fetch(`${U}/rest/v1/${path}`, { method: 'POST', headers: H(tok, { Prefer: 'return=representation' }), body: JSON.stringify(body) })

let aId, bId, convId, legitCouponId, groupConvId, fakeMenuId
try {
  aId = await mint(`a2a_${rid}@x.com`); bId = await mint(`a2b_${rid}@x.com`)
  await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: svcH, body: JSON.stringify([{ id: aId, username: `a2a_${rid}` }, { id: bId, username: `a2b_${rid}` }]) })
  const aTok = await signin(`a2a_${rid}@x.com`)
  if (!aTok) throw new Error('signin failed (auth rate limit?) — wait 60s')

  const cafe = (await j(await fetch(`${U}/rest/v1/cafes?select=id,owner_id&limit=1`, { headers: svcH })))[0]
  const item = (await j(await fetch(`${U}/rest/v1/cafe_menu_items?select=id,cafe_id,name,discount_percent&discount_percent=gt.0&limit=1`, { headers: svcH })))[0]

  console.log('── 043 verification ──')
  // DM hijack (victim conv via service key)
  const conv = await j(await fetch(`${U}/rest/v1/conversations`, { method: 'POST', headers: { ...svcH, Prefer: 'return=representation' }, body: JSON.stringify({ type: 'direct' }) }))
  convId = conv[0].id
  await fetch(`${U}/rest/v1/conversation_members`, { method: 'POST', headers: svcH, body: JSON.stringify({ conversation_id: convId, user_id: bId }) })
  await fetch(`${U}/rest/v1/messages`, { method: 'POST', headers: svcH, body: JSON.stringify({ conversation_id: convId, sender_id: bId, content: 'SECRET2_' + rid }) })
  const hj = await post(aTok, 'conversation_members', { conversation_id: convId, user_id: aId })
  let dm = []
  if (hj.status === 201) dm = await j(await fetch(`${U}/rest/v1/messages?select=content&conversation_id=eq.${convId}`, { headers: H(aTok) }))
  VULN('DM hijack (self-join + read)', hj.status === 201 && Array.isArray(dm) && dm.some(m => (m.content||'').startsWith('SECRET2_')), hj.status === 201 ? 'joined' : `self-join blocked (${hj.status})`)

  // coupon forgery (unbacked)
  const f1 = await post(aTok, 'coupons', { user_id: aId, cafe_id: cafe?.id, code: 'F1-' + rid, discount_percent: 90, item_name: 'forged', expires_at: new Date(Date.now()+864e5).toISOString() })
  VULN('coupon forgery (unbacked 90%)', f1.status === 201, f1.status === 201 ? 'minted' : `blocked (${f1.status})`)

  // coupon discount inflation (real item, client claims 90)
  if (item) {
    const f2 = await post(aTok, 'coupons', { user_id: aId, cafe_id: item.cafe_id, code: 'F2-' + rid, menu_item_id: item.id, discount_percent: 90, item_name: 'INFLATED', expires_at: new Date(Date.now()+864e5).toISOString() })
    const f2j = await j(f2); legitCouponId = Array.isArray(f2j) ? f2j[0]?.id : null
    const storedPct = Array.isArray(f2j) ? f2j[0]?.discount_percent : null
    VULN('coupon discount inflation (item deal)', f2.status === 201 && storedPct === 90, `stored pct=${storedPct} (real=${item.discount_percent})`)
  }

  console.log('\n── new vectors ──')
  // self-redeem own coupon (not cafe owner)
  if (legitCouponId) {
    const rd = await fetch(`${U}/rest/v1/coupons?id=eq.${legitCouponId}`, { method: 'PATCH', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ is_redeemed: true }) })
    VULN('self-redeem own coupon (bypass owner)', (await j(rd)).length > 0, (await j(await fetch(`${U}/rest/v1/coupons?select=is_redeemed&id=eq.${legitCouponId}`, { headers: svcH })))[0]?.is_redeemed ? 'redeemed!' : 'unchanged')
  }
  // cafe menu tampering — plant a fake deal on a cafe A doesn't own
  if (cafe && cafe.owner_id !== aId) {
    const mt = await post(aTok, 'cafe_menu_items', { cafe_id: cafe.id, section: 'x', name: 'PLANTED ' + rid, price: 100, discount_percent: 90, is_available: true })
    const mtj = await j(mt); fakeMenuId = Array.isArray(mtj) ? mtj[0]?.id : null
    VULN('cafe menu tampering (plant 90% deal on others cafe)', mt.status === 201, mt.status === 201 ? 'PLANTED' : `blocked (${mt.status})`)
  }
  // self-grant partner verification
  const pv = await post(aTok, 'partner_verifications', { user_id: aId, status: 'approved' })
  VULN('self-grant partner verification (status=approved)', pv.status === 201, pv.status === 201 ? 'self-approved' : `blocked (${pv.status})`)
  // spoof a users row with someone else's id
  const us = await post(aTok, 'users', { id: bId, username: 'spoof_' + rid })
  VULN('insert users row for another id', us.status === 201, us.status === 201 ? 'spoofed' : `blocked (${us.status})`)
  // vote as another user
  if (item) {
    const pollPost = (await j(await fetch(`${U}/rest/v1/posts?select=id&post_type=eq.poll&limit=1`, { headers: svcH })))[0]
    if (pollPost) { const pv2 = await post(aTok, 'poll_votes', { post_id: pollPost.id, user_id: bId, option_index: 0 }); VULN('vote as another user', pv2.status === 201, `${pv2.status}`) }
    else console.log('ℹ️  no poll post to test vote-as-other')
  }

  console.log('\n── legit flows still work (post-043) ──')
  // group conversation creation (creator-first)
  const gc = crypto.randomUUID()
  const gcr = await post(aTok, 'conversations', { id: gc, type: 'group', name: 'g' + rid })
  if (gcr.status === 201) { groupConvId = gc; const sm = await post(aTok, 'conversation_members', { conversation_id: gc, user_id: aId }); PASS('group create + add self (empty conv)', sm.status === 201, `conv ${gcr.status}, self ${sm.status}`) }
  else PASS('group create', false, `conv insert ${gcr.status}`)
  // legit item-deal coupon claim (honest discount)
  if (item) {
    const lc = await post(aTok, 'coupons', { user_id: aId, cafe_id: item.cafe_id, code: 'OK-' + rid, menu_item_id: item.id, discount_percent: item.discount_percent, item_name: item.name, expires_at: new Date(Date.now()+864e5).toISOString() })
    PASS('legit coupon claim', lc.status === 201, `${lc.status}`)
    const lcj = await j(lc); if (Array.isArray(lcj) && lcj[0]?.id) await fetch(`${U}/rest/v1/coupons?id=eq.${lcj[0].id}`, { method: 'DELETE', headers: svcH })
  }
} catch (e) { console.log('ERROR:', e.message) }
finally {
  for (const [t, id] of [['coupons', legitCouponId], ['cafe_menu_items', fakeMenuId], ['conversations', convId], ['conversations', groupConvId]])
    if (id) await fetch(`${U}/rest/v1/${t}?id=eq.${id}`, { method: 'DELETE', headers: svcH })
  await fetch(`${U}/rest/v1/partner_verifications?user_id=eq.${aId}`, { method: 'DELETE', headers: svcH })
  for (const id of [aId, bId]) if (id) await fetch(`${U}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: svcH })
  console.log('\n(cleanup done)')
}
