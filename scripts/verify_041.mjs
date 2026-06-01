// Post-migration-041 verification: prove the leaks are closed AND legit paths still work.
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
const U = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY
const svcH = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' }
const rid = Math.random().toString(36).slice(2, 8)
const j = async r => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }
const H = (tok) => ({ apikey: ANON, Authorization: `Bearer ${tok}` })

// PASS if anon/attacker gets 0 rows OR a permission error
function checkClosed(label, status, data) {
  const rows = Array.isArray(data) ? data.length : null
  const denied = status === 401 || status === 403 || (data && data.code === '42501')
  const closed = denied || rows === 0
  console.log(`${closed ? '✅ CLOSED ' : '🔴 OPEN   '} | ${label}: ${denied ? 'denied(' + status + ')' : rows + ' rows'}`)
}
function checkWorks(label, ok, detail) {
  console.log(`${ok ? '✅ works  ' : '🔴 BROKE  '} | ${label}: ${detail}`)
}

let aId, aTok
try {
  // ─── ANON (logged-out) ───
  console.log('=== ANON — sensitive reads must be CLOSED ===')
  const aH = { apikey: ANON, Authorization: `Bearer ${ANON}` }
  for (const [label, path] of [
    ['users.email', 'users?select=id,email&limit=3'],
    ['messages', 'messages?select=*&limit=3'],
    ['conversation_members', 'conversation_members?select=*&limit=3'],
    ['posts (raw, user_id)', 'posts?select=id,user_id&limit=3'],
    ['cafe_checkins', 'cafe_checkins?select=*&limit=3'],
  ]) {
    const r = await fetch(`${U}/rest/v1/${path}`, { headers: aH }); checkClosed(label, r.status, await j(r))
  }
  console.log('\n=== ANON — legit public surfaces must WORK ===')
  let r = await fetch(`${U}/rest/v1/users?select=id,username,avatar_url&limit=2`, { headers: aH }); let d = await j(r)
  checkWorks('public profiles (safe cols)', Array.isArray(d) && d.length > 0, `${d.length} rows`)
  r = await fetch(`${U}/rest/v1/posts_safe?select=id,author_username&limit=2`, { headers: aH }); d = await j(r)
  checkWorks('posts_safe feed', Array.isArray(d), `${Array.isArray(d) ? d.length + ' rows' : JSON.stringify(d).slice(0,50)}`)
  r = await fetch(`${U}/rest/v1/rpc/cafe_checkin_counts`, { method: 'POST', headers: { ...svcH, apikey: ANON, Authorization: `Bearer ${ANON}` }, body: JSON.stringify({ p_cafe_ids: [] }) })
  checkWorks('cafe_checkin_counts RPC', r.status === 200, `status ${r.status}`)

  // ─── AUTHENTICATED attacker ───
  const email = `verify041_${rid}@example.com`
  aId = (await j(await fetch(`${U}/auth/v1/admin/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ email, password: 'Verify!' + rid, email_confirm: true }) }))).id
  await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ id: aId, username: `verify041_${rid}` }) })
  aTok = (await j(await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'Verify!' + rid }) }))).access_token

  console.log('\n=== AUTHENTICATED non-member attacker — must be CLOSED ===')
  for (const [label, path] of [
    ['messages (others)', 'messages?select=*&limit=5'],
    ['conversation_members (others)', 'conversation_members?select=*&limit=5'],
    ['cafe_checkins (others)', 'cafe_checkins?select=*&limit=5'],
    ['users.email (others)', 'users?select=id,email&limit=3'],
  ]) {
    const rr = await fetch(`${U}/rest/v1/${path}`, { headers: H(aTok) }); checkClosed(label, rr.status, await j(rr))
  }
  console.log('\n=== AUTHENTICATED — own access must WORK ===')
  const mp = await j(await fetch(`${U}/rest/v1/rpc/get_my_profile`, { method: 'POST', headers: { ...H(aTok), 'Content-Type': 'application/json' }, body: '{}' }))
  checkWorks('get_my_profile (own row incl email)', Array.isArray(mp) && mp[0]?.id === aId, Array.isArray(mp) ? `email=${mp[0]?.email ? 'present' : 'missing'}` : JSON.stringify(mp).slice(0,60))
} catch (e) {
  console.log('ERROR:', e.message)
} finally {
  if (aId) await fetch(`${U}/auth/v1/admin/users/${aId}`, { method: 'DELETE', headers: svcH })
  console.log('\n(cleanup: test user removed)')
}
