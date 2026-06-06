// Edge Function: send-push
// Looks up FCM tokens for a user and sends a push notification via FCM HTTP v1.
// Required env vars (set with: supabase secrets set --env-file ./supabase/.env):
//   FCM_PROJECT_ID
//   FCM_CLIENT_EMAIL
//   FCM_PRIVATE_KEY            (replace literal \n with real newlines, then wrap in quotes)
//   SUPABASE_URL               (auto-injected)
//   SUPABASE_SERVICE_ROLE_KEY  (auto-injected)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface PushRequest {
  userId: string
  title: string
  body: string
  data?: Record<string, string>
}

// ── Build a Google OAuth2 access token from a service-account JWT ──
async function getFcmAccessToken(): Promise<string> {
  const clientEmail = Deno.env.get('FCM_CLIENT_EMAIL')!
  const privateKeyPem = Deno.env.get('FCM_PRIVATE_KEY')!
  const now = Math.floor(Date.now() / 1000)

  const header = { alg: 'RS256', typ: 'JWT' }
  const payload = {
    iss: clientEmail,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }
  const enc = (obj: object) =>
    btoa(JSON.stringify(obj)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
  const unsigned = `${enc(header)}.${enc(payload)}`

  const pemBody = privateKeyPem
    .replace(/\\n/g, '\n')                       // literal "\n" → real newline (env-var safety)
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '')
  const der = Uint8Array.from(atob(pemBody), c => c.charCodeAt(0))
  const key = await crypto.subtle.importKey(
    'pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']
  )
  const sigBuf = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))
  const sig = btoa(String.fromCharCode(...new Uint8Array(sigBuf)))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${sig}`,
    }),
  })
  const json = await tokenRes.json()
  if (!json.access_token) throw new Error(`FCM token error: ${JSON.stringify(json)}`)
  return json.access_token
}

async function sendToToken(
  accessToken: string,
  projectId: string,
  token: string,
  platform: string,
  title: string,
  body: string,
  data: Record<string, string>,
): Promise<{ ok: boolean; remove: boolean }> {
  // Convert all data values to strings (FCM v1 requirement)
  const dataStrings = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, String(v)]),
  )

  // Tag/group key: one notification per conversation, new ones replace older
  const tag = data.conversationId ? `conv:${data.conversationId}` : (data.type ?? 'crossoul')
  const webLink = data.type === 'message' && data.conversationId
    ? `/#/chat/${data.conversationId}`
    : data.type === 'connection_request' ? '/#/chats' : '/'

  const message: Record<string, any> = {
    token,
    notification: { title, body },
    data: dataStrings,

    android: {
      priority: 'HIGH',
      collapse_key: tag,
      notification: {
        channel_id: 'messages',
        tag,
        icon: 'ic_launcher',
        notification_priority: 'PRIORITY_HIGH',
        default_sound: true,
        default_vibrate_timings: true,
        // sticky:false — user can swipe-dismiss
      },
    },

    apns: {
      headers: {
        'apns-priority': '10',
        'apns-collapse-id': tag,
      },
      payload: {
        aps: {
          alert: { title, body },
          sound: 'default',
          'mutable-content': 1,
          'thread-id': tag,
          category: data.type === 'message' ? 'MESSAGE_CATEGORY' : 'DEFAULT_CATEGORY',
        },
      },
    },

    webpush: {
      headers: { Urgency: 'high', TTL: '86400' },
      notification: {
        title, body, tag, renotify: true, requireInteraction: false,
        icon: '/icon-192.png', badge: '/icon-192.png',
      },
      fcm_options: { link: webLink },
    },
  }

  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  })
  if (res.ok) return { ok: true, remove: false }
  const errJson = await res.json().catch(() => ({}))
  const errCode = errJson?.error?.details?.[0]?.errorCode || errJson?.error?.status
  const remove = errCode === 'UNREGISTERED' || errCode === 'INVALID_ARGUMENT' || res.status === 404
  console.warn(`[send-push] ${platform} token failed (${errCode || res.status})`, errJson?.error?.message)
  return { ok: false, remove }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  // AUTH GATE: only the backend may send pushes. The legit caller is the DB
  // trigger (007_push_notifications), which calls with the service-role key.
  // Without this, anyone with the public anon key could push any message to any
  // user (phishing/spam). Reject everything that isn't the service-role key.
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const authHeader = req.headers.get('Authorization') || ''
  if (authHeader !== `Bearer ${serviceKey}`) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    const { userId, title, body, data = {} } = (await req.json()) as PushRequest
    if (!userId || !title) {
      return new Response(JSON.stringify({ error: 'userId and title required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    const { data: tokens, error } = await supabase
      .from('user_push_tokens')
      .select('token, platform')
      .eq('user_id', userId)

    if (error) throw error
    if (!tokens || tokens.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const projectId = Deno.env.get('FCM_PROJECT_ID')!
    const accessToken = await getFcmAccessToken()

    const results = await Promise.all(
      tokens.map(t => sendToToken(accessToken, projectId, t.token, t.platform, title, body, data)),
    )
    const stale = tokens.filter((_, i) => results[i].remove).map(t => t.token)
    if (stale.length) {
      await supabase.from('user_push_tokens').delete().in('token', stale)
    }

    const sent = results.filter(r => r.ok).length
    return new Response(JSON.stringify({ sent, removed: stale.length }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    console.error('send-push error:', e)
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
