// PostHog is lazy-loaded on first use so the SDK stays out of the first-paint
// bundle. Every export is fire-and-forget (returns void) so callers — which may
// live in eagerly-imported components like ChatWindow/PostDraft — never pull the
// SDK into their chunk.
import type { PostHog } from 'posthog-js'

let _phPromise: Promise<PostHog | null> | null = null

function loadPosthog(): Promise<PostHog | null> {
  const key = import.meta.env.VITE_POSTHOG_KEY
  if (!key) return Promise.resolve(null)
  if (!_phPromise) {
    _phPromise = import('posthog-js')
      .then(m => {
        m.default.init(key, {
          api_host: import.meta.env.VITE_POSTHOG_HOST ?? 'https://app.posthog.com',
          capture_pageview: false,
          autocapture: false,
          persistence: 'localStorage',
        })
        return m.default
      })
      .catch(() => null)
  }
  return _phPromise
}

export function initAnalytics() {
  // Warm the lazy SDK (after first paint — see main.tsx). No-op without a key.
  void loadPosthog()
}

export function identify(userId: string) {
  loadPosthog().then(p => p?.identify(userId)).catch(() => {})
}

export function track(event: string, props?: Record<string, unknown>) {
  loadPosthog().then(p => p?.capture(event, props)).catch(() => {})
}

export function resetAnalytics() {
  loadPosthog().then(p => p?.reset()).catch(() => {})
}
