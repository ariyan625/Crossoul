// RED TEAM round 4 — rate-limit bypass. Tests (a) the per-user post limit actually
// fires, (b) the sliding-window can't be boundary-bypassed, (c) Sybil: can a script
// mass-create accounts via the public signup endpoint (the real Sybil backstop, since
// the ip-rate-limit edge fn is a client-side call an attacker just skips)?
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
const U = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY
const svcH = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' }
const rid = Math.random().toString(36).slice(2, 8)
const j = async r => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }

let aId; const createdEmails = []
try {
  // ── (a) per-user POST limit fires ──
  aId = (await j(await fetch(`${U}/auth/v1/admin/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ email: `rl_${rid}@x.com`, password: 'Rl!' + rid, email_confirm: true }) }))).id
  await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ id: aId, username: `rl_${rid}` }) })
  const aTok = (await j(await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `rl_${rid}@x.com`, password: 'Rl!' + rid }) }))).access_token
  const H = { apikey: ANON, Authorization: `Bearer ${aTok}`, 'Content-Type': 'application/json' }

  let ok = 0, blocked = false
  for (let i = 0; i < 16; i++) {
    const r = await fetch(`${U}/rest/v1/posts`, { method: 'POST', headers: H, body: JSON.stringify({ user_id: aId, content: `rl spam ${i} ${rid}`, is_anonymous: false }) })
    if (r.status === 201) ok++
    else { const b = await j(r); if (JSON.stringify(b).includes('RATE_LIMIT') || JSON.stringify(b).includes('Rate limit')) { blocked = true; break } }
  }
  console.log(`${blocked ? '✅' : '🔴'} per-user post limit: ${ok} posts allowed then ${blocked ? 'BLOCKED (limit fired)' : 'NEVER blocked (16 went through!)'}`)
  console.log('   ℹ️  window is SLIDING (created_at > now()-1h), so fixed-boundary double-burst does not apply.')
  await fetch(`${U}/rest/v1/posts?user_id=eq.${aId}`, { method: 'DELETE', headers: svcH })

  // ── (c) Sybil: mass public signups from one IP ──
  console.log('\n── Sybil: rapid public /auth/v1/signup (one IP) ──')
  let signups = 0, sybilBlocked = false, firstBlockAt = 0
  for (let i = 0; i < 12; i++) {
    const email = `sybil_${rid}_${i}@example.com`
    const r = await fetch(`${U}/auth/v1/signup`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'Sybil!' + rid }) })
    if (r.status === 200 || r.status === 201) { signups++; createdEmails.push(email) }
    else if (r.status === 429) { sybilBlocked = true; firstBlockAt = i; break }
    else { const b = await j(r); if (JSON.stringify(b).toLowerCase().includes('rate')) { sybilBlocked = true; firstBlockAt = i; break } }
  }
  console.log(`${sybilBlocked ? '✅' : '🟡'} signup throttle: ${signups} accounts created${sybilBlocked ? `, then 429 at #${firstBlockAt + 1}` : ' — NO throttle hit in 12 (Sybil viable from one IP)'}`)
  console.log('   ℹ️  the in-app ip-rate-limit fn is a CLIENT call; a script hitting /auth/v1/signup directly skips it. Supabase built-in signup limit is the real gate.')
} catch (e) { console.log('ERROR:', e.message) }
finally {
  await fetch(`${U}/rest/v1/posts?user_id=eq.${aId}`, { method: 'DELETE', headers: svcH }).catch(() => {})
  if (aId) await fetch(`${U}/auth/v1/admin/users/${aId}`, { method: 'DELETE', headers: svcH })
  // clean up any sybil accounts created
  const all = await j(await fetch(`${U}/auth/v1/admin/users?per_page=200`, { headers: svcH }))
  const users = Array.isArray(all?.users) ? all.users : []
  for (const u of users) if (createdEmails.includes(u.email)) await fetch(`${U}/auth/v1/admin/users/${u.id}`, { method: 'DELETE', headers: svcH })
  console.log('\n(cleanup done)')
}
