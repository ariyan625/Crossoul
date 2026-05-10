import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

// Limits per IP per window
const LIMITS: Record<string, { max: number; windowSeconds: number }> = {
  signup: { max: 5, windowSeconds: 3600 },       // 5 signups/hour per IP
  login: { max: 20, windowSeconds: 900 },         // 20 login attempts/15 min per IP
  post: { max: 30, windowSeconds: 3600 },         // 30 posts/hour per IP (stricter than per-user)
  message: { max: 200, windowSeconds: 3600 },     // 200 messages/hour per IP
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const JSON_HEADERS = { 'Content-Type': 'application/json', ...CORS }

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })

  try {
    const { action } = await req.json() as { action: string }

    if (!action || !LIMITS[action]) {
      return new Response(JSON.stringify({ allowed: true }), { headers: JSON_HEADERS })
    }

    // Extract real IP (Cloudflare → CF-Connecting-IP, fallback to x-forwarded-for)
    const ip =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      req.headers.get('x-real-ip') ||
      'unknown'

    const limit = LIMITS[action]
    const windowStart = new Date(Date.now() - limit.windowSeconds * 1000).toISOString()
    const key = `${action}:${ip}`

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

    // Count recent requests from this IP for this action
    const { count, error } = await supabase
      .from('ip_rate_log')
      .select('*', { count: 'exact', head: true })
      .eq('key', key)
      .gte('created_at', windowStart)

    if (error) {
      // Fail open — don't block users if rate log is unavailable
      console.error('ip_rate_log query error:', error)
      return new Response(JSON.stringify({ allowed: true }), {
        headers: JSON_HEADERS,
      })
    }

    const currentCount = count ?? 0

    if (currentCount >= limit.max) {
      return new Response(
        JSON.stringify({
          allowed: false,
          reason: `Too many ${action} attempts. Try again later.`,
          retryAfter: limit.windowSeconds,
        }),
        { status: 429, headers: JSON_HEADERS }
      )
    }

    // Log this request
    await supabase.from('ip_rate_log').insert({ key, action, ip })

    return new Response(JSON.stringify({ allowed: true }), {
      headers: JSON_HEADERS,
    })
  } catch (err) {
    console.error('ip-rate-limit error:', err)
    // Fail open
    return new Response(JSON.stringify({ allowed: true }), {
      headers: JSON_HEADERS,
    })
  }
})
