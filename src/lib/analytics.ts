import posthog from 'posthog-js'

export function initAnalytics() {
  const key = import.meta.env.VITE_POSTHOG_KEY
  if (!key) return

  posthog.init(key, {
    api_host: import.meta.env.VITE_POSTHOG_HOST ?? 'https://app.posthog.com',
    capture_pageview: false,
    autocapture: false,
    persistence: 'localStorage',
  })
}

export function identify(userId: string) {
  if (!import.meta.env.VITE_POSTHOG_KEY) return
  posthog.identify(userId)
}

export function track(event: string, props?: Record<string, unknown>) {
  if (!import.meta.env.VITE_POSTHOG_KEY) return
  posthog.capture(event, props)
}

export function resetAnalytics() {
  if (!import.meta.env.VITE_POSTHOG_KEY) return
  posthog.reset()
}
