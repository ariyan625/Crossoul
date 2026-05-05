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

initSentry()
initAnalytics()

// --vh: real viewport height for mobile (avoids 100vh browser chrome issues)
function setVh() {
  const vh = (window.visualViewport?.height ?? window.innerHeight) * 0.01
  document.documentElement.style.setProperty('--vh', `${vh}px`)
}

setVh()

if (window.visualViewport) {
  // Detect keyboard open: viewport shrinks > 150px from full window height
  const fullHeight = window.innerHeight
  window.visualViewport.addEventListener('resize', () => {
    setVh()
    const current = window.visualViewport!.height
    const isKeyboard = fullHeight - current > 150
    document.body.classList.toggle('keyboard-open', isKeyboard)
  })
}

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
