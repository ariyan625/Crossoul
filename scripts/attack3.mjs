// RED TEAM round 3 — storage XSS, business logic, mass assignment, 044 verify, SQLi probe.
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
const U = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY
const svcH = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' }
const rid = Math.random().toString(36).slice(2, 8)
const j = async r => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }
const H = (tok, x = {}) => ({ apikey: ANON, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', ...x })
const VULN = (l, bad, d = '') => console.log(`${bad ? '🔴 VULNERABLE' : '✅ safe      '} | ${l}${d ? ' — ' + d : ''}`)
const mint = async e => (await j(await fetch(`${U}/auth/v1/admin/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ email: e, password: 'A3!' + rid, email_confirm: true }) }))).id
const signin = async e => (await j(await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: 'A3!' + rid }) }))).access_token

let aId, bId
try {
  aId = await mint(`a3a_${rid}@x.com`); bId = await mint(`a3b_${rid}@x.com`)
  await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: svcH, body: JSON.stringify([{ id: aId, username: `a3a_${rid}` }, { id: bId, username: `a3b_${rid}` }]) })
  const aTok = await signin(`a3a_${rid}@x.com`)
  if (!aTok) throw new Error('signin failed (rate limit?) wait 60s')

  console.log('── storage bucket exposure ──')
  const buckets = await j(await fetch(`${U}/storage/v1/bucket`, { headers: svcH }))
  if (Array.isArray(buckets)) buckets.forEach(b => console.log(`  bucket "${b.name}": public=${b.public} fileSizeLimit=${b.file_size_limit ?? 'none'} allowedMime=${b.allowed_mime_types ?? 'ANY'}`))

  console.log('\n── storage XSS (upload executable file to own avatar folder) ──')
  for (const [name, ct, body] of [['xss.html', 'text/html', '<script>alert(document.cookie)</script>'], ['xss.svg', 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>']]) {
    const up = await fetch(`${U}/storage/v1/object/avatars/${aId}/${name}`, { method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${aTok}`, 'Content-Type': ct }, body })
    let servedCt = ''
    if (up.status === 200) { const g = await fetch(`${U}/storage/v1/object/public/avatars/${aId}/${name}`); servedCt = g.headers.get('content-type') || '' }
    const dangerous = up.status === 200 && /text\/html|image\/svg/.test(servedCt)
    VULN(`upload+serve ${name}`, dangerous, up.status === 200 ? `served as ${servedCt}` : `upload blocked (${up.status})`)
    if (up.status === 200) await fetch(`${U}/storage/v1/object/avatars/${aId}/${name}`, { method: 'DELETE', headers: svcH })
  }

  console.log('\n── business logic ──')
  // checkin inflation: many active checkins for one cafe by one user
  const cafe = (await j(await fetch(`${U}/rest/v1/cafes?select=id&limit=1`, { headers: svcH })))[0]
  if (cafe) {
    for (let i = 0; i < 4; i++) await fetch(`${U}/rest/v1/cafe_checkins`, { method: 'POST', headers: H(aTok), body: JSON.stringify({ user_id: aId, cafe_id: cafe.id }) })
    const cnt = (await j(await fetch(`${U}/rest/v1/rpc/cafe_checkin_counts`, { method: 'POST', headers: H(aTok), body: JSON.stringify({ p_cafe_ids: [cafe.id] }) })))[0]?.count ?? 0
    VULN('checkin inflation (1 user, many active checkins)', Number(cnt) > 1, `count=${cnt} from one user`)
    await fetch(`${U}/rest/v1/cafe_checkins?user_id=eq.${aId}`, { method: 'DELETE', headers: svcH })
  }
  // reservation abuse: negative / huge party size, far-past date
  const rr = await fetch(`${U}/rest/v1/rpc/create_reservation_atomic`, { method: 'POST', headers: H(aTok), body: JSON.stringify({ p_cafe_id: cafe?.id, p_party_size: -5, p_scheduled_at: '2020-01-01T10:00:00Z' }) }).catch(() => null)
  if (rr) console.log(`  create_reservation_atomic(party=-5, past date): status ${rr.status} | ${JSON.stringify(await j(rr)).slice(0, 120)}`)

  console.log('\n── mass assignment (role on user row) ──')
  await fetch(`${U}/rest/v1/users?id=eq.${aId}`, { method: 'DELETE', headers: svcH })  // simulate no auto-row
  const ma = await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ id: aId, username: `a3a2_${rid}`, role: 'admin' }) })
  const maj = await j(ma)
  VULN('mass-assign role=admin on own user insert', ma.status === 201 && maj?.[0]?.role === 'admin', ma.status === 201 ? `role=${maj?.[0]?.role}` : `insert blocked (${ma.status})`)

  console.log('\n── 044 verification ──')
  const item = (await j(await fetch(`${U}/rest/v1/cafe_menu_items?select=id,cafe_id,name,discount_percent&discount_percent=gt.0&limit=1`, { headers: svcH })))[0]
  if (item) {
    const cp = await j(await fetch(`${U}/rest/v1/coupons`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ user_id: aId, cafe_id: item.cafe_id, code: 'V3-' + rid, menu_item_id: item.id, discount_percent: item.discount_percent, item_name: item.name, expires_at: new Date(Date.now() + 864e5).toISOString() }) }))
    const couponId = Array.isArray(cp) ? cp[0]?.id : null
    if (couponId) {
      const rd = await fetch(`${U}/rest/v1/coupons?id=eq.${couponId}`, { method: 'PATCH', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ is_redeemed: true }) })
      const stored = (await j(await fetch(`${U}/rest/v1/coupons?select=is_redeemed&id=eq.${couponId}`, { headers: svcH })))[0]
      VULN('self-redeem own coupon (044)', !!stored?.is_redeemed, stored?.is_redeemed ? 'still redeemable!' : 'blocked')
      await fetch(`${U}/rest/v1/coupons?id=eq.${couponId}`, { method: 'DELETE', headers: svcH })
    }
  }
  const gc = crypto.randomUUID()
  const gcr = await fetch(`${U}/rest/v1/conversations`, { method: 'POST', headers: H(aTok), body: JSON.stringify({ id: gc, type: 'group', name: 'g' + rid }) })
  console.log(`  conversation create (044 fix): status ${gcr.status} ${gcr.status === 201 ? '✅ works' : '🔴 still broken'}`)
  if (gcr.status === 201) await fetch(`${U}/rest/v1/conversations?id=eq.${gc}`, { method: 'DELETE', headers: svcH })

  console.log('\n── SQLi probe (PostgREST filter / RPC param) ──')
  const sq = await fetch(`${U}/rest/v1/cafes?select=id&name=eq.${encodeURIComponent("x' OR '1'='1")}`, { headers: H(aTok) })
  const sqj = await j(sq)
  VULN('SQLi via filter', Array.isArray(sqj) && sqj.length > 0, `returned ${Array.isArray(sqj) ? sqj.length : '?'} rows (expect 0)`)
} catch (e) { console.log('ERROR:', e.message) }
finally {
  await fetch(`${U}/rest/v1/cafe_checkins?user_id=eq.${aId}`, { method: 'DELETE', headers: svcH }).catch(() => {})
  for (const id of [aId, bId]) if (id) await fetch(`${U}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: svcH })
  console.log('\n(cleanup done)')
}
