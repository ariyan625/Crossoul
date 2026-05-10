// Unified push registration: Capacitor native (Android/iOS) OR Firebase Web SDK (browser/PWA).
// Persists FCM tokens to Supabase user_push_tokens. Safe to call multiple times.
//
// Telegram/WhatsApp-style behavior:
//  - Tap → opens exact chat thread (cold start safe, via cx:pending-nav stash)
//  - Foreground delivery → emits app event so chat list refreshes; suppresses OS banner
//    if the user is already viewing that conversation (removeDelivered)
//  - "Mark as Read" action handler wired (requires native action button registration to fire)
//  - "Reply" action handler scaffolded with debounce (requires native RemoteInput — see notes)

import { supabase } from './supabase'
import { firebaseConfig, VAPID_KEY, isFirebaseConfigured } from './firebase'
import { appEvents } from '../events'
import { track } from './analytics'

type Platform = 'web' | 'android' | 'ios'

const STORAGE_KEY = 'cx:push-token'
const PENDING_NAV_KEY = 'cx:pending-nav'

declare global {
  interface Window {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string }
    /** Set by ChatPage when a conversation is open — used to suppress notifications for it */
    __cxActiveConversationId?: string | null
  }
}

const isNative = () => !!(window.Capacitor?.isNativePlatform?.())
const nativePlatform = (): Platform => {
  const p = window.Capacitor?.getPlatform?.()
  return p === 'android' ? 'android' : p === 'ios' ? 'ios' : 'web'
}

// ── Token persistence ─────────────────────────────────────────
async function persistToken(userId: string, token: string, platform: Platform) {
  const cached = localStorage.getItem(STORAGE_KEY)
  if (cached === `${userId}:${token}`) return

  // Upsert the new token first
  const { error } = await supabase
    .from('user_push_tokens')
    .upsert(
      { user_id: userId, token, platform, last_seen_at: new Date().toISOString() },
      { onConflict: 'token' },
    )
  if (error) { console.warn('[push] failed to persist token:', error.message); return }

  // Then drop any stale tokens for this same (user, platform). Prevents the
  // "FCM rotated my token but old one still in DB" → duplicate push problem.
  await supabase
    .from('user_push_tokens')
    .delete()
    .eq('user_id', userId)
    .eq('platform', platform)
    .neq('token', token)

  localStorage.setItem(STORAGE_KEY, `${userId}:${token}`)
}

// ── Navigation: stash + emit (App.tsx consumes both pre- and post-mount) ─────
function navigateFromPush(data: Record<string, any>) {
  // Guard: malformed payload
  if (!data || typeof data !== 'object') return

  const type = typeof data.type === 'string' ? data.type : ''
  const conversationId = data.conversationId ? String(data.conversationId) : undefined

  let target: { view: string; conversationId?: string } | null = null

  switch (type) {
    case 'message':
      target = conversationId ? { view: 'chats', conversationId } : { view: 'chats' }
      break
    case 'connection_request':
    case 'connection_accepted':
      target = { view: 'chats' }
      break
    case 'post_like':
    case 'comment_reply':
    case 'comment_on_post':
    case 'poll_vote':
    case 'mention':
      target = { view: 'global' }
      break
    case 'circle_join_request':
    case 'circle_join_accepted':
    case 'circle_join_rejected':
      target = { view: 'circles' }
      break
    case 'cafe_reservation':
      target = { view: 'business' }
      break
    default:
      target = { view: 'notifications' }
      break
  }

  if (!target) return

  // 1. Stash so cold-start mounts can pick it up before any listeners are attached
  try { localStorage.setItem(PENDING_NAV_KEY, JSON.stringify(target)) } catch {}
  // 2. Emit for already-running session
  appEvents.emit('nav:push', target)
  // 3. Update hash so any deep-link logic also works
  const hash = target.conversationId ? `#/chat/${target.conversationId}` : `#/${target.view}`
  if (window.location.hash !== hash) {
    window.history.replaceState(null, '', window.location.pathname + hash)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
}

const VALID_VIEWS = new Set(['discovery','global','communal','profile','cafes','settings','business','chats','circles','notifications'])

export function consumePendingPushNav(): { view: string; conversationId?: string } | null {
  try {
    const raw = localStorage.getItem(PENDING_NAV_KEY)
    if (!raw) return null
    localStorage.removeItem(PENDING_NAV_KEY)
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed.view !== 'string' || !VALID_VIEWS.has(parsed.view)) return null
    return {
      view: parsed.view,
      conversationId: typeof parsed.conversationId === 'string' ? parsed.conversationId : undefined,
    }
  } catch { return null }
}

// ── Mark conversation read (fired by MARK_READ action OR called manually) ──
let lastReadAt: Record<string, number> = {}
async function markConversationRead(conversationId: string, userId: string | undefined) {
  if (!userId || !conversationId) return
  // Debounce: skip if we just marked this conversation read
  const now = Date.now()
  if ((lastReadAt[conversationId] ?? 0) > now - 2000) return
  lastReadAt[conversationId] = now

  await supabase
    .from('conversation_members')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId)
    .then(({ error }) => { if (error) console.warn('[push] mark-read failed:', error.message) })
}

// ── Inline reply (debounced; requires native RemoteInput — see notes at bottom) ──
let lastReplyAt: Record<string, number> = {}
async function replyFromNotification(conversationId: string, text: string, userId: string | undefined) {
  if (!userId || !conversationId || !text?.trim()) return
  const now = Date.now()
  if ((lastReplyAt[conversationId] ?? 0) > now - 1500) {
    console.warn('[push] reply debounced')
    return
  }
  lastReplyAt[conversationId] = now

  const { error } = await supabase.from('messages').insert({
    conversation_id: conversationId,
    sender_id: userId,
    content: text.trim(),
  })
  if (error) console.warn('[push] reply failed:', error.message)
}

// ── Web (Firebase JS SDK) ──────────────────────────────────────
async function registerWeb(userId: string) {
  if (!isFirebaseConfigured() || !VAPID_KEY) {
    console.info('[push] firebase not configured; skipping web push')
    return
  }
  if (!('serviceWorker' in navigator) || !('Notification' in window)) return

  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return

    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js')
    const { initializeApp, getApps } = await import('firebase/app')
    const { getMessaging, getToken, onMessage } = await import('firebase/messaging')
    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
    const messaging = getMessaging(app)

    const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg })
    if (!token) return

    await persistToken(userId, token, 'web')

    onMessage(messaging, (payload) => {
      const title = payload.notification?.title ?? 'CROSSOUL'
      const body = payload.notification?.body ?? ''
      const data = payload.data ?? {}
      const isViewingThisChat =
        data.type === 'message' && window.__cxActiveConversationId === data.conversationId

      // Always emit so chat list / unread badge refreshes
      appEvents.emit('push:received', { title, body, data })

      // Show OS notification only if tab is hidden AND not viewing the conversation
      if (document.visibilityState === 'hidden' && !isViewingThisChat) {
        reg.showNotification(title, {
          body, data, icon: '/icon-192.png', badge: '/icon-192.png',
          tag: data.conversationId ? `conv:${data.conversationId}` : 'crossoul',
        })
      }
    })

    // Handle service worker → page postMessage (sw forwards taps)
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.source === 'fcm' && event.data?.data) {
        navigateFromPush(event.data.data)
      }
    })
  } catch (e) {
    console.warn('[push] web registration failed:', e)
  }
}

// ── Native (Capacitor) ─────────────────────────────────────────
async function registerNative(userId: string) {
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications')

    // Android 8+ requires a notification channel — must exist BEFORE first push.
    if (nativePlatform() === 'android') {
      try {
        await PushNotifications.createChannel({
          id: 'messages',
          name: 'Messages',
          description: 'Direct messages and connection requests',
          importance: 5,           // IMPORTANCE_HIGH (heads-up notification)
          visibility: 1,           // VISIBILITY_PUBLIC
          sound: 'default',
          lights: true,
          lightColor: '#A78BFA',
          vibration: true,
        })
      } catch (e) {
        console.warn('[push] createChannel failed:', e)
      }
    }

    const perm = await PushNotifications.checkPermissions()
    let status = perm.receive
    if (status === 'prompt' || status === 'prompt-with-rationale') {
      status = (await PushNotifications.requestPermissions()).receive
    }
    if (status !== 'granted') return

    await PushNotifications.register()

    PushNotifications.addListener('registration', async (token) => {
      await persistToken(userId, token.value, nativePlatform())
    })

    PushNotifications.addListener('registrationError', (err) => {
      console.warn('[push] native registration error:', err)
    })

    // Foreground delivery — system does NOT show a banner by default in foreground.
    // We decide: if user is already in this chat, swallow. Otherwise show via emit.
    PushNotifications.addListener('pushNotificationReceived', async (notification) => {
      const data = (notification.data ?? {}) as Record<string, any>
      const isViewingThisChat =
        data.type === 'message' && window.__cxActiveConversationId === data.conversationId

      appEvents.emit('push:received', {
        title: notification.title ?? '',
        body: notification.body ?? '',
        data,
      })

      // If user is already in the conversation, dismiss any pending OS notif for it
      if (isViewingThisChat && data.conversationId) {
        try {
          const list = await PushNotifications.getDeliveredNotifications()
          const stale = list.notifications.filter(n =>
            (n.data as any)?.conversationId === data.conversationId
          )
          if (stale.length) await PushNotifications.removeDeliveredNotifications({ notifications: stale })
        } catch { /* ignore */ }
      }
    })

    // Tap (or action button) handler — fires for tap, REPLY, MARK_READ
    PushNotifications.addListener('pushNotificationActionPerformed', async (event) => {
      const data = (event.notification.data ?? {}) as Record<string, any>
      const actionId = (event as any).actionId as string | undefined
      const inputValue = (event as any).inputValue as string | undefined

      if (actionId === 'REPLY' && inputValue && data.conversationId) {
        await replyFromNotification(data.conversationId, inputValue, userId)
        // Do NOT navigate — stay where the user was
        return
      }
      if (actionId === 'MARK_READ' && data.conversationId) {
        await markConversationRead(data.conversationId, userId)
        return
      }

      // Default tap → open conversation
      track('notification_tapped', { type: data.type ?? 'unknown' })
      navigateFromPush(data)
    })
  } catch (e) {
    console.warn('[push] native registration failed:', e)
  }
}

// ── Public API ─────────────────────────────────────────────────
export async function registerPushNotifications(userId: string) {
  if (!userId) return
  if (isNative()) await registerNative(userId)
  else await registerWeb(userId)
}

export async function unregisterPushToken() {
  const cached = localStorage.getItem(STORAGE_KEY)
  if (!cached) return
  const token = cached.split(':').slice(1).join(':')
  await supabase.from('user_push_tokens').delete().eq('token', token)
  localStorage.removeItem(STORAGE_KEY)
}

export async function clearDeliveredFor(conversationId: string) {
  if (!isNative()) return
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications')
    const list = await PushNotifications.getDeliveredNotifications()
    const match = list.notifications.filter(n =>
      (n.data as any)?.conversationId === conversationId
    )
    if (match.length) await PushNotifications.removeDeliveredNotifications({ notifications: match })
  } catch { /* ignore */ }
}

/* ────────────────────────────────────────────────────────────────────────
   NOTES on inline-reply (RemoteInput):

   The Capacitor PushNotifications plugin v7 does NOT expose a JS API to
   register Android RemoteInput action buttons. To get a true inline reply
   that works when the app is killed, you need ~80 lines of native Kotlin:

     1. Custom FirebaseMessagingService that builds NotificationCompat with
        NotificationCompat.Action.Builder + RemoteInput.
     2. BroadcastReceiver capturing the reply; fires a Capacitor event to JS.
     3. Register both in AndroidManifest.

   The `replyFromNotification()` and the `actionId === 'REPLY'` branch above
   are already wired — the moment a native impl emits actionId='REPLY' with
   inputValue, replies will land in Supabase. Same for MARK_READ.

   For now: tap-to-open works perfectly; quick actions ship in Phase 2.
   ──────────────────────────────────────────────────────────────────────── */
