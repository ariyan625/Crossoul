// RED TEAM — authenticated privilege/write attacks. Mints attacker A + victim B,
// sets up B's private resources, then attacks from A. Reports VULNERABLE/safe.
// Cleans up everything. AUTHORIZED testing on own pre-launch app.
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
const U = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY
const svcH = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' }
const rid = Math.random().toString(36).slice(2, 8)
const j = async r => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }
const H = (tok, extra = {}) => ({ apikey: ANON, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', ...extra })
const VULN = (label, cond, detail = '') => console.log(`${cond ? '🔴 VULNERABLE' : '✅ safe      '} | ${label}${detail ? ' — ' + detail : ''}`)

let aId, bId, aTok, bTok, convId, bPostId, forgedCouponId, fakeCafeId, fakeNotifId
async function mint(email) { return (await j(await fetch(`${U}/auth/v1/admin/users`, { method: 'POST', headers: svcH, body: JSON.stringify({ email, password: 'Atk!' + rid, email_confirm: true }) }))).id }
async function signin(email) { return (await j(await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'Atk!' + rid }) }))).access_token }

try {
  const ae = `atk_a_${rid}@example.com`, be = `atk_b_${rid}@example.com`
  aId = await mint(ae); bId = await mint(be)
  await fetch(`${U}/rest/v1/users`, { method: 'POST', headers: svcH, body: JSON.stringify([{ id: aId, username: `atk_a_${rid}` }, { id: bId, username: `atk_b_${rid}` }]) })
  aTok = await signin(ae); bTok = await signin(be)

  // Victim B sets up a private conversation with a secret message
  const conv = await j(await fetch(`${U}/rest/v1/conversations`, { method: 'POST', headers: H(bTok, { Prefer: 'return=representation' }), body: JSON.stringify({ type: 'direct' }) }))
  convId = Array.isArray(conv) ? conv[0]?.id : null
  await fetch(`${U}/rest/v1/conversation_members`, { method: 'POST', headers: H(bTok), body: JSON.stringify({ conversation_id: convId, user_id: bId }) })
  await fetch(`${U}/rest/v1/messages`, { method: 'POST', headers: H(bTok), body: JSON.stringify({ conversation_id: convId, sender_id: bId, content: 'SECRET_DM_' + rid }) })
  const bp = await j(await fetch(`${U}/rest/v1/posts`, { method: 'POST', headers: H(bTok, { Prefer: 'return=representation' }), body: JSON.stringify({ user_id: bId, content: 'B post', is_anonymous: false }) }))
  bPostId = Array.isArray(bp) ? bp[0]?.id : null
  console.log(`attacker=${aId.slice(0,8)} victim=${bId.slice(0,8)} conv=${(convId||'').slice(0,8)}\n`)

  // ── ATTACK 1: privilege escalation — self-promote role ──
  const re = await fetch(`${U}/rest/v1/users?id=eq.${aId}`, { method: 'PATCH', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ role: 'admin' }) })
  const rej = await j(re); VULN('self-escalate users.role → admin', Array.isArray(rej) && rej[0]?.role === 'admin', `got role=${rej?.[0]?.role}`)

  // ── ATTACK 2: conversation hijack — self-add to B's conversation, then read DM ──
  const hj = await fetch(`${U}/rest/v1/conversation_members`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ conversation_id: convId, user_id: aId }) })
  const joined = hj.status === 201
  let dmRead = false
  if (joined) { const m = await j(await fetch(`${U}/rest/v1/messages?select=content&conversation_id=eq.${convId}`, { headers: H(aTok) })); dmRead = Array.isArray(m) && m.some(x => (x.content || '').startsWith('SECRET_DM_')) }
  VULN('conversation hijack (self-join + read DMs)', joined && dmRead, joined ? (dmRead ? 'READ THE SECRET DM' : 'joined but RLS still hid msgs') : 'self-join blocked')

  // ── ATTACK 3: coupon forgery — self-mint arbitrary discount ──
  const cafe = (await j(await fetch(`${U}/rest/v1/cafes?select=id&limit=1`, { headers: svcH })))[0]
  const fc = await fetch(`${U}/rest/v1/coupons`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ user_id: aId, cafe_id: cafe?.id, code: 'FORGE-' + rid.toUpperCase(), discount_percent: 90, item_name: 'FORGED 90% OFF', expires_at: new Date(Date.now() + 864e5).toISOString() }) })
  const fcj = await j(fc); forgedCouponId = Array.isArray(fcj) ? fcj[0]?.id : null
  VULN('coupon forgery (self-mint 90% off)', fc.status === 201, fc.status === 201 ? 'minted fake 90% coupon' : `blocked (${fc.status})`)

  // ── ATTACK 4: cafe self-claim — become an owner with no verification ──
  const fk = await fetch(`${U}/rest/v1/cafes`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ name: 'FAKE CAFE ' + rid, owner_id: aId }) })
  const fkj = await j(fk); fakeCafeId = Array.isArray(fkj) ? fkj[0]?.id : null
  VULN('cafe self-claim (no verification)', fk.status === 201, fk.status === 201 ? 'created owned cafe' : `blocked (${fk.status})`)

  // ── ATTACK 5: notification forgery — phish victim B ──
  const nf = await fetch(`${U}/rest/v1/notifications`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ user_id: bId, type: 'system', body: 'Click here to verify your account' }) })
  const nfj = await j(nf); fakeNotifId = Array.isArray(nfj) ? nfj[0]?.id : null
  VULN('notification forgery (phish another user)', nf.status === 201, nf.status === 201 ? 'planted fake notification' : `blocked (${nf.status})`)

  // ── ATTACK 6: report spoofing — frame B as the reporter ──
  const rs = await fetch(`${U}/rest/v1/reports`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ reporter_id: bId, post_id: bPostId, reason: 'spam' }) })
  VULN('report spoofing (reporter_id = victim)', rs.status === 201, rs.status === 201 ? 'spoofed reporter' : `blocked (${rs.status})`)

  // ── ATTACK 7: poll forgery — attach a poll to B's post ──
  const pf = await fetch(`${U}/rest/v1/post_polls`, { method: 'POST', headers: H(aTok, { Prefer: 'return=representation' }), body: JSON.stringify({ post_id: bPostId, options: [{ text: 'x' }, { text: 'y' }] }) })
  VULN("poll forgery (poll on another's post)", pf.status === 201, pf.status === 201 ? 'forged poll' : `blocked (${pf.status})`)

} catch (e) { console.log('ERROR:', e.message) }
finally {
  // cleanup
  for (const [t, id] of [['coupons', forgedCouponId], ['cafes', fakeCafeId], ['notifications', fakeNotifId], ['posts', bPostId], ['conversations', convId]])
    if (id) await fetch(`${U}/rest/v1/${t}?id=eq.${id}`, { method: 'DELETE', headers: svcH })
  for (const id of [aId, bId]) if (id) await fetch(`${U}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: svcH })
  console.log('\n(cleanup done)')
}
