import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './components/shared/Toast'
import { ThemeProvider } from './context/ThemeContext'
import { DialProvider } from './context/DialContext'
import { ErrorBoundary } from './components/shared/ErrorBoundary'
import { initSentry } from './lib/sentry'
import { initAnalytics } from './lib/analytics'

// Observability (Sentry + PostHog) is non-critical and heavy. Fire it once the
// main thread is idle so it never competes with first paint / first content.
const initObservability = () => { initSentry(); initAnalytics() }
if ('requestIdleCallback' in window) {
  ;(window as any).requestIdleCallback(initObservability, { timeout: 3000 })
} else {
  setTimeout(initObservability, 2000)
}

// --vh: real viewport height for mobile (avoids 100vh browser chrome issues)
function setVh() {
  const vh = (window.visualViewport?.height ?? window.innerHeight) * 0.01
  document.documentElement.style.setProperty('--vh', `${vh}px`)
}

setVh()

if (window.visualViewport) {
  // Detect keyboard open: viewport shrinks > 150px from full window height
  const fullHeight = window.innerHeight
  let kbOpen = false
  window.visualViewport.addEventListener('resize', () => {
    const current = window.visualViewport!.height
    const isKeyboard = fullHeight - current > 150
    // Only react to the keyboard opening/closing. Do NOT setVh() on every
    // resize: the mobile address bar fires this event constantly while you
    // scroll, and recomputing --vh there resizes every full-height container
    // mid-scroll — that's the "UI moving all over" jitter. Keeping --vh stable
    // during scroll holds the layout still; we re-measure only when it matters.
    if (isKeyboard !== kbOpen) {
      kbOpen = isKeyboard
      document.body.classList.toggle('keyboard-open', isKeyboard)
      setVh()
    }
  })
}

// Re-measure on rotation (does not fire during scroll) and on plain window
// resize for browsers without visualViewport.
window.addEventListener('orientationchange', () => { window.setTimeout(setVh, 250) })
window.addEventListener('resize', () => {
  if (!window.visualViewport) setVh()
})

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <ErrorBoundary>
        <ThemeProvider>
          <AuthProvider>
            <DialProvider>
              <ToastProvider>
                <App />
              </ToastProvider>
            </DialProvider>
          </AuthProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </StrictMode>
  );
}
