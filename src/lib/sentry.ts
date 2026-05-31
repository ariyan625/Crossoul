// Sentry is lazy-loaded inside initSentry so the SDK (~100kB) never lands in the
// first-paint bundle. initSentry is fired after the app paints (see main.tsx).
export async function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN
  if (!dsn) return

  const Sentry = await import('@sentry/react')
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    // Capture 100% of errors, 10% of performance traces (free tier friendly)
    tracesSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    replaysSessionSampleRate: 0.0,
    integrations: [
      Sentry.browserTracingIntegration(),
    ],
    // Don't send PII
    beforeSend(event) {
      if (event.user) {
        delete event.user.email
        delete event.user.username
      }
      return event
    },
  })
}
