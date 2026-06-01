// Post-042 verification: likes/votes/campus closed to logged-out; legit paths work.
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
const U = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY
const svcH = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' }
const rid = Math.random().toString(36).slice(2, 8)
const j = async r => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }
const H = tok => ({ apikey: ANON, Authorization: `Bearer ${tok}` })
const closed = (label, status, data) => {
  const rows = Array.isArray(data) ? data.length : null
  const denied = status === 401 || status === 403 || (data && data.code === '42501')
  console.log(`${denied || rows === 0 ? '✅ CLOSED ' : '🔴 OPEN   '} | ${label}: ${denied ? 'denied(' + status + ')' : rows + ' rows'}`)
}
const works = (label, ok, detail) => console.log(`${ok ? '✅ works  ' : '🔴 BROKE  '} | ${label}: ${detail}`)

let aId, aTok
try {
  const aH = { apikey: ANON, Authorization: `Bearer ${ANON}` }
  console.log('=== ANON — must be CLOSED ===')
  for (const [l, p] of [['post_likes', 'post_likes?select=*&limit=3'], ['poll_votes', 'poll_votes?select=*&limit=3'], ['campus_memberships', 'campus_memberships?select=*&limit=3']]) {
    const r = await fetch(`${U}/rest/v1/${p}`, { headers: aH }); closed(l, r.status, await j(r))
  }
  const t = await fetch(`${U}/rest/v1/rpc/poll_tallies`, { method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_post_ids: [] }) })
  works('poll_tallies RPC (anon)', t.status === 200, `status ${t.status}`)

  const email = `verify042_${rid}@example.com`
  aId = (await j(await fetch(`${U}/auth/v1/admin/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ email, password: 'V!' + rid, email_confirm: true }) }))).id
  await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ id: aId, username: `verify042_${rid}` }) })
  aTok = (await j(await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'V!' + rid }) }))).access_token

  console.log('\n=== AUTHENTICATED ===')
  let r = await fetch(`${U}/rest/v1/poll_votes?select=*&limit=5`, { headers: H(aTok) }); closed("poll_votes (others' ballots)", r.status, await j(r))
  r = await fetch(`${U}/rest/v1/post_likes?select=*&limit=3`, { headers: H(aTok) }); const d = await j(r)
  works('post_likes readable when logged in (by design)', Array.isArray(d), `${Array.isArray(d) ? d.length + ' rows' : JSON.stringify(d).slice(0,40)}`)
} catch (e) { console.log('ERROR:', e.message) }
finally { if (aId) await fetch(`${U}/auth/v1/admin/users/${aId}`, { method: 'DELETE', headers: svcH }); console.log('\n(cleanup done)') }
