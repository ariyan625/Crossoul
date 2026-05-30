// One-off: shrink oversized images already in Supabase storage, in place.
// Resizes to max 1280px JPEG q75 and overwrites the same path (URL unchanged).
// Skips external URLs (unsplash/giphy/imgflip) and anything already small.
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import { readFileSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n').filter(l => l.includes('=') && !l.trim().startsWith('#'))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')] })
)
const URL_ = env.VITE_SUPABASE_URL
const db = createClient(URL_, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const PUBLIC = '/storage/v1/object/public/'
const parse = (u) => {
  if (!u || !u.includes(PUBLIC)) return null
  const rest = u.split(PUBLIC)[1]
  const slash = rest.indexOf('/')
  return { bucket: rest.slice(0, slash), path: rest.slice(slash + 1) }
}

// Collect every storage image URL referenced in the DB.
const urls = new Set()
const add = (v) => { if (typeof v === 'string') v.split(',').forEach(x => parse(x) && urls.add(x)) }
const pull = async (table, cols) => {
  const { data } = await db.from(table).select(cols)
  ;(data ?? []).forEach(r => cols.split(',').map(c => c.trim()).forEach(c => {
    const v = r[c]; if (Array.isArray(v)) v.forEach(add); else add(v)
  }))
}
await pull('cafes', 'cover_url, photos')
await pull('cafe_menu_items', 'image_url')
await pull('users', 'avatar_url, cover_url')
await pull('community_stamps', 'meme_url')
await pull('posts', 'media_url, media_type')

console.log(`Found ${urls.size} candidate storage images.`)
let shrunk = 0, saved = 0, skipped = 0, failed = 0

for (const u of urls) {
  const loc = parse(u); if (!loc) { skipped++; continue }
  try {
    const res = await fetch(u)
    if (!res.ok) { skipped++; continue }
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length < 200 * 1024) { skipped++; continue } // already small
    const out = await sharp(buf).rotate().resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 75 }).toBuffer()
    if (out.length >= buf.length) { skipped++; continue }
    const { error } = await db.storage.from(loc.bucket).upload(loc.path, out, { upsert: true, contentType: 'image/jpeg', cacheControl: '31536000' })
    if (error) { failed++; continue }
    shrunk++; saved += buf.length - out.length
    process.stdout.write(`\r  shrunk ${shrunk}  (${(saved / 1048576).toFixed(1)} MB saved)`)
  } catch { failed++ }
}
console.log(`\nDone. shrunk ${shrunk}, skipped ${skipped}, failed ${failed}, saved ${(saved / 1048576).toFixed(1)} MB.`)
