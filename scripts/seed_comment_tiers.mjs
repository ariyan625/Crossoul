// One-off: seed 3 posts with 6 / 22 / 57 comments to verify the comment-tier glyph.
// Marked with 🧪 so they're easy to spot + delete. Idempotent (clears prior 🧪 posts first).
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n').filter(l => l.includes('=') && !l.trim().startsWith('#'))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')] })
)
const url = env.VITE_SUPABASE_URL
const key = env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) { console.error('Missing SUPABASE url/service key'); process.exit(1) }
const db = createClient(url, key, { auth: { persistSession: false } })

const EMAIL = 'crossoul15@gmail.com'

// Resolve the author (the person testing) via auth admin → fall back to first user.
let authorId
const { data: list } = await db.auth.admin.listUsers({ perPage: 200 })
authorId = list?.users?.find(u => u.email === EMAIL)?.id
if (!authorId) {
  const { data: anyUser } = await db.from('users').select('id').limit(1).single()
  authorId = anyUser?.id
}
if (!authorId) { console.error('No user found to attribute posts to'); process.exit(1) }

// Comments are self-authored by the post owner on purpose: a comment from
// someone else fires a push-notification trigger (rate-limited to 50/hr/user),
// which blocks the 50+ tier. Self-comments notify no one. Count is all we test.
const commenters = [authorId]

// Copy campus_id + post_type from an existing post so the rows look native.
const { data: sample } = await db.from('posts').select('campus_id, post_type').limit(1).maybeSingle()
const campus_id = sample?.campus_id ?? null
const post_type = sample?.post_type ?? 'pulse'

// Clear previous test posts (cascade should remove their comments; clear explicitly too).
const { data: old } = await db.from('posts').select('id').like('content', '🧪%')
const oldIds = (old ?? []).map(p => p.id)
if (oldIds.length) {
  await db.from('comments').delete().in('post_id', oldIds)
  await db.from('posts').delete().in('id', oldIds)
  console.log(`Cleared ${oldIds.length} prior test post(s).`)
}

const SAMPLE_COMMENTS = [
  'this is so real', 'lmaooo', 'fr fr', 'who else', 'no thoughts just vibes',
  'underrated take', 'okay but actually', 'screaming', 'this resonates', 'need more of this',
  'why is this me', 'sending to my circle', 'iconic', 'the accuracy', 'felt that',
]

const posts = [
  { tag: '0–9 → resonance-speech mark', body: 'Testing the resonance-speech glyph — a few comments here.', n: 6 },
  { tag: '10–49 → stacked bubbles', body: 'Double-digit thread — should show the stacked bubbles now.', n: 22 },
  { tag: '50+ → buzzing flame', body: 'This thread is on fire — flame tier check.', n: 57 },
]

// Spread comment timestamps ~45 min apart across the past so the hourly
// comment rate-limit (counts comments in the last hour) is never tripped.
let tick = 0
const pastTime = () => new Date(Date.now() - (++tick) * 45 * 60000).toISOString()

for (const p of posts) {
  const { data: post, error } = await db.from('posts').insert({
    user_id: authorId, campus_id, circle_id: null,
    content: `🧪 ${p.body}`, is_anonymous: false, post_type,
  }).select('id').single()
  if (error) { console.error('post insert failed:', error.message); continue }

  const rows = Array.from({ length: p.n }, (_, i) => ({
    post_id: post.id,
    user_id: commenters[i % commenters.length],
    content: `${SAMPLE_COMMENTS[i % SAMPLE_COMMENTS.length]} (${i + 1})`,
    is_anonymous: false,
    parent_id: null,
    created_at: pastTime(),
  }))
  const { error: cErr } = await db.from('comments').insert(rows)
  console.log(cErr
    ? `  post ${post.id}: ${p.n} comments FAILED — ${cErr.message}`
    : `  ✓ ${p.tag}: post ${post.id} with ${p.n} comments`)
}
console.log('Done.')
