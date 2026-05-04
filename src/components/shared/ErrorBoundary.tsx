import React from 'react'

interface Props { children: React.ReactNode }
interface State { hasError: boolean }

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', minHeight: '100dvh',
          padding: '2rem', background: '#09090b', color: '#fff', textAlign: 'center',
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: 16,
            background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.5rem', marginBottom: '1.25rem',
          }}>⚠</div>
          <h2 style={{ fontWeight: '700', fontSize: '1.1rem', marginBottom: '0.5rem' }}>
            Something went wrong
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.875rem', marginBottom: '1.5rem', maxWidth: 280, lineHeight: 1.55 }}>
            The app hit an unexpected error. Tap reload to try again.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '0.65rem 1.5rem', borderRadius: '99px',
              background: '#7c3aed', color: '#fff', border: 'none',
              fontWeight: '600', cursor: 'pointer', fontSize: '0.875rem',
            }}
          >
            Reload app
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
