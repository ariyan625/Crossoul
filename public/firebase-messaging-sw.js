// Firebase Cloud Messaging service worker — handles background pushes for the web/PWA.
// Compat SDK is required because service workers can't do dynamic ESM imports reliably.

importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js')

// IMPORTANT: keep these in sync with src/lib/firebase.ts
// (Service workers can't read Vite's import.meta.env, so values are inlined.)
firebase.initializeApp({
  apiKey:            'AIzaSyAXks5xpCNqphGlhiCvSPFO6qlauhDe_Sk',
  authDomain:        'crossoul-8c103.firebaseapp.com',
  projectId:         'crossoul-8c103',
  storageBucket:     'crossoul-8c103.firebasestorage.app',
  messagingSenderId: '523219972208',
  appId:             '1:523219972208:web:9707bd1fdacd874aae84b5',
})

const messaging = firebase.messaging()

// Background messages: app is closed or tab not focused
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'CROSSOUL'
  const options = {
    body: payload.notification?.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: payload.data || {},
    tag: payload.data?.conversationId || payload.data?.type || 'crossoul',
    renotify: true,
  }
  self.registration.showNotification(title, options)
})

// Tap → focus existing tab or open a new one at the right deep-link
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  let path = '/'
  if (data.type === 'message' && data.conversationId) path = `/#/chat/${data.conversationId}`
  else if (data.type === 'connection_request')        path = '/#/chats'

  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of all) {
      if ('focus' in client) {
        client.postMessage({ source: 'fcm', data })
        client.navigate(path).catch(() => {})
        return client.focus()
      }
    }
    return self.clients.openWindow(path)
  })())
})
