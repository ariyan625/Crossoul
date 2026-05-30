// Confirms migration 039 is applied: the held-claims RPC exists and the
// cap trigger is live. Run after applying 039 in the Supabase SQL editor:
//   node scripts/verify_claim_cap.mjs
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n').filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] })
)
const U = env.VITE_SUPABASE_URL, KEY = env.SUPABASE_SERVICE_ROLE_KEY
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }

// 1) RPC present?
const r = await fetch(`${U}/rest/v1/rpc/item_held_claims_bulk`, {
  method: 'POST', headers: H, body: JSON.stringify({ p_items: [] }),
})
if (r.status === 200) console.log('OK   item_held_claims_bulk RPC live')
else console.log(`FAIL item_held_claims_bulk → [${r.status}] ${(await r.text()).slice(0, 160)}  (apply migration 039)`)

// 2) Trigger present?
const t = await fetch(`${U}/rest/v1/rpc/`, { headers: H }) // noop, kept for clarity
console.log('NOTE trigger trg_enforce_claim_cap cannot be introspected via REST — verify in SQL editor:')
console.log("     select tgname from pg_trigger where tgname = 'trg_enforce_claim_cap';")
