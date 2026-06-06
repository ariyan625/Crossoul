// Focused recheck: conversation hijack + role escalation, full output.
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
const U = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY
const svcH = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' }
const rid = Math.random().toString(36).slice(2, 8)
const j = async r => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }
const H = (tok, extra = {}) => ({ apikey: ANON, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', ...extra })
const mint = async e => (await j(await fetch(`${U}/auth/v1/admin/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ email: e, password: 'Rc!' + rid, email_confirm: true }) }))).id
const signin = async e => (await j(await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: 'Rc!' + rid }) }))).access_token

let aId, bId, convId
try {
  const ae = `rc_a_${rid}@x.com`, be = `rc_b_${rid}@x.com`
  aId = await mint(ae); bId = await mint(be)
  await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: svcH, body: JSON.stringify([{ id: aId, username: `rc_a_${rid}` }, { id: bId, username: `rc_b_${rid}` }]) })
  const aTok = await signin(ae)
  console.log('attacker token:', aTok ? 'ok' : 'FAIL')
  if (!aTok) throw new Error('signin failed (auth rate limit?) — wait 60s and retry')

  // Victim's private conversation set up via SERVICE KEY (the legit app path is
  // RLS-gated; we only care whether ATTACKER A can break in, not how B creates it).
  const convResp = await j(await fetch(`${U}/rest/v1/conversations`, { method: 'POST', headers: { ...svcH, Prefer: 'return=representation' }, body: JSON.stringify({ type: 'direct' }) }))
  convId = convResp[0].id
  await fetch(`${U}/rest/v1/conversation_members`, { method: 'POST', headers: svcH, body: JSON.stringify({ conversation_id: convId, user_id: bId }) })
  await fetch(`${U}/rest/v1/messages`, { method: 'POST', headers: svcH, body: JSON.stringify({ conversation_id: convId, sender_id: bId, content: 'SECRET_' + rid }) })

  console.log('=== CONVERSATION HIJACK ===')
  const hj = await fetch(`${U}/rest/v1/conversation_members`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ conversation_id: convId, user_id: aId }) })
  console.log('self-join status:', hj.status, '| body:', JSON.stringify(await j(hj)).slice(0, 160))
  const memRows = await j(await fetch(`${U}/rest/v1/conversation_members?select=user_id&conversation_id=eq.${convId}`, { headers: svcH }))
  console.log('members in DB now (service view):', JSON.stringify(memRows))
  const msgs = await j(await fetch(`${U}/rest/v1/messages?select=content&conversation_id=eq.${convId}`, { headers: H(aTok) }))
  console.log('attacker message read:', JSON.stringify(msgs))
  console.log(Array.isArray(msgs) && msgs.some(m => (m.content || '').startsWith('SECRET_')) ? '🔴 VULNERABLE — attacker read the DM' : '✅ safe — DM not readable by attacker')

  console.log('\n=== ROLE ESCALATION ===')
  for (const role of ['admin', 'partner']) {
    const r = await fetch(`${U}/rest/v1/users?id=eq.${aId}`, { method: 'PATCH', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ role }) })
    console.log(`PATCH role=${role}: status`, r.status, '| body:', JSON.stringify(await j(r)).slice(0, 160))
  }
  const after = await j(await fetch(`${U}/rest/v1/users?select=role&id=eq.${aId}`, { headers: svcH }))
  console.log('actual role in DB after attempts:', JSON.stringify(after), after?.[0]?.role !== 'member' ? '🔴 VULNERABLE' : '✅ safe (still member)')
} catch (e) { console.log('ERROR:', e.message) }
finally {
  if (convId) await fetch(`${U}/rest/v1/conversations?id=eq.${convId}`, { method: 'DELETE', headers: svcH })
  for (const id of [aId, bId]) if (id) await fetch(`${U}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: svcH })
  console.log('\n(cleanup done)')
}
