// Final verification: send-push auth, check-in dedup (045), self-redeem (044).
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
const U = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY
const svcH = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' }
const rid = Math.random().toString(36).slice(2, 8)
const j = async r => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }
const H = (tok, x = {}) => ({ apikey: ANON, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', ...x })
const R = (label, ok, d = '') => console.log(`${ok ? '✅ SECURED' : '🔴 OPEN  '} | ${label}${d ? ' — ' + d : ''}`)

let aId
try {
  // 1. send-push must reject the anon key now
  const sp = await fetch(`${U}/functions/v1/send-push`, { method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: '00000000-0000-0000-0000-000000000000', title: 'X', body: 'y' }) })
  R('send-push rejects anon caller', sp.status === 401, `status ${sp.status} (was 200)`)

  // setup attacker
  aId = (await j(await fetch(`${U}/auth/v1/admin/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ email: `va_${rid}@x.com`, password: 'Va!' + rid, email_confirm: true }) }))).id
  await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ id: aId, username: `va_${rid}` }) })
  const aTok = (await j(await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `va_${rid}@x.com`, password: 'Va!' + rid }) }))).access_token
  if (!aTok) throw new Error('signin failed (rate limit?) wait 60s')

  // 2. check-in dedup
  const cafe = (await j(await fetch(`${U}/rest/v1/cafes?select=id&limit=1`, { headers: svcH })))[0]
  const c1 = await fetch(`${U}/rest/v1/cafe_checkins`, { method: 'POST', headers: H(aTok), body: JSON.stringify({ user_id: aId, cafe_id: cafe.id }) })
  const c2 = await fetch(`${U}/rest/v1/cafe_checkins`, { method: 'POST', headers: H(aTok), body: JSON.stringify({ user_id: aId, cafe_id: cafe.id }) })
  const cnt = (await j(await fetch(`${U}/rest/v1/rpc/cafe_checkin_counts`, { method: 'POST', headers: H(aTok), body: JSON.stringify({ p_cafe_ids: [cafe.id] }) })))[0]?.count ?? 0
  R('check-in dedup (045)', c1.status === 201 && c2.status !== 201 && Number(cnt) === 1, `1st=${c1.status} 2nd=${c2.status} count=${cnt}`)
  await fetch(`${U}/rest/v1/cafe_checkins?user_id=eq.${aId}`, { method: 'DELETE', headers: svcH })

  // 3. self-redeem coupon (044)
  const item = (await j(await fetch(`${U}/rest/v1/cafe_menu_items?select=id,cafe_id,name,discount_percent&discount_percent=gt.0&limit=1`, { headers: svcH })))[0]
  const cp = await j(await fetch(`${U}/rest/v1/coupons`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ user_id: aId, cafe_id: item.cafe_id, code: 'VA-' + rid, menu_item_id: item.id, discount_percent: item.discount_percent, item_name: item.name, expires_at: new Date(Date.now() + 864e5).toISOString() }) }))
  const couponId = Array.isArray(cp) ? cp[0]?.id : null
  if (couponId) {
    await fetch(`${U}/rest/v1/coupons?id=eq.${couponId}`, { method: 'PATCH', headers: H(aTok), body: JSON.stringify({ is_redeemed: true }) })
    const stored = (await j(await fetch(`${U}/rest/v1/coupons?select=is_redeemed&id=eq.${couponId}`, { headers: svcH })))[0]
    R('self-redeem own coupon blocked (044)', !stored?.is_redeemed, stored?.is_redeemed ? 'still redeemable!' : 'unchanged')
    await fetch(`${U}/rest/v1/coupons?id=eq.${couponId}`, { method: 'DELETE', headers: svcH })
  } else { console.log('ℹ️  could not claim a coupon to test (no live item deal?)') }
} catch (e) { console.log('ERROR:', e.message) }
finally {
  await fetch(`${U}/rest/v1/cafe_checkins?user_id=eq.${aId}`, { method: 'DELETE', headers: svcH }).catch(() => {})
  if (aId) await fetch(`${U}/auth/v1/admin/users/${aId}`, { method: 'DELETE', headers: svcH })
  console.log('\n(cleanup done)')
}
