import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string }
    __cxActiveConversationId?: string | null
    __cxBackInterceptor?: (() => void) | null
  }
}

const isAndroid = () =>
  !!(window.Capacitor?.isNativePlatform?.()) &&
  window.Capacitor?.getPlatform?.() === 'android'

/**
 * Intercepts the Android hardware back button and routes it through
 * the app's History API navigation stack — Instagram/Telegram style.
 *
 * - Specific chat open  → history.back() → lands on chat list
 * - Any inner screen    → history.back()
 * - Home (global feed)  → double-tap within 2s to exit, first tap shows toast
 *
 * Relies on window.history.state.view set by App.tsx handleViewChange.
 * Clean up is automatic on unmount.
 */
export function useAndroidBackHandler(showToast?: (msg: string) => void) {
  const lastBackAt = useRef(0)

  useEffect(() => {
    if (!isAndroid()) return

    let handle: { remove: () => void } | null = null
    let active = true

    async function setup() {
      try {
        const { App } = await import('@capacitor/app')

        const listener = await App.addListener('backButton', async () => {
          if (!active) return

          const state = window.history.state as {
            view?: string
            conversationId?: string
          } | null

          const view = state?.view
          // "Home" = global feed, discovery, or freshly booted (no state yet)
          const isOnHome = !view || view === 'global' || view === 'discovery'

          // Let registered interceptors (e.g. Settings pane) handle back first
          if (window.__cxBackInterceptor) {
            window.__cxBackInterceptor()
            return
          }

          // Any inner screen (chats list, specific chat, profile, settings, etc.)
          if (!isOnHome) {
            window.history.back()
            return
          }

          // Home: require double-tap to exit (prevents accidental exit)
          const now = Date.now()
          if (now - lastBackAt.current < 2000) {
            App.exitApp()
          } else {
            lastBackAt.current = now
            showToast?.('Press back again to exit')
          }
        })

        if (active) {
          handle = listener
        } else {
          listener.remove()
        }
      } catch {
        // Silently ignore in browser / non-Android environments
      }
    }

    setup()
    return () => {
      active = false
      handle?.remove()
    }
  }, [showToast])
}
