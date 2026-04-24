import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import { User, LogOut } from 'lucide-react'

const AuthTest: React.FC = () => {
  const { user, profile, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const [message, setMessage] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage('')
    setAuthLoading(true)
    try {
      if (isRegistering) {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { data: { username } }
        })
        if (error) throw error
        setMessage('success:Registration successful! You are now signed in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        setMessage('success:Welcome back.')
      }
    } catch (err: any) {
      const msg: string = err.message ?? ''
      if (msg.includes('Invalid login credentials')) {
        setMessage('error:Incorrect email or password.')
      } else if (msg.includes('Email not confirmed')) {
        setMessage('error:Please confirm your email before signing in.')
      } else if (msg.includes('User already registered')) {
        setMessage('error:An account with this email already exists.')
      } else if (msg.includes('Password')) {
        setMessage('error:' + msg)
      } else if (msg.includes('Database error')) {
        setMessage('error:Server error — ' + msg)
      } else {
        setMessage('error:' + msg)
      }
    } finally {
      setAuthLoading(false)
    }
  }

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
      <div className="loading-spinner" />
    </div>
  )

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '0.85rem 1rem',
    borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
    background: 'var(--bg-2)', color: 'var(--text-1)',
    fontSize: '0.95rem', outline: 'none',
    fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
    transition: 'border-color var(--t-fast)',
  }

  return (
    <div style={{
      background: 'var(--glass-modal)',
      backdropFilter: 'blur(30px) saturate(180%)',
      WebkitBackdropFilter: 'blur(30px) saturate(180%)',
      border: '1px solid var(--glass-border)',
      borderRadius: 'var(--r-xl)', padding: '2rem',
    }}>

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
        <h1 style={{
          fontSize: '1.5rem', fontWeight: '700',
          letterSpacing: 'var(--tracking-tighter)',
          color: 'var(--text-1)', marginBottom: '0.35rem'
        }}>
          CROSSOULS
        </h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-2)', fontWeight: '400' }}>
          {user ? 'Your Account' : isRegistering ? 'Create your account' : 'Sign in to continue'}
        </p>
      </div>

      {user ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {/* Avatar */}
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem' }}>
            <div style={{
              width: 64, height: 64, borderRadius: 'var(--r-pill)',
              background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-2)'
            }}>
              <User size={28} strokeWidth={2} />
            </div>
          </div>

          <InfoRow label="Account" value={user.email ?? ''} />
          <InfoRow label="Alias" value={profile?.alias_name || '—'} />

          <button
            onClick={() => supabase.auth.signOut()}
            style={{
              marginTop: '0.75rem', padding: '0.85rem 1rem',
              background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
              borderRadius: 'var(--r-lg)', color: 'var(--red)',
              cursor: 'pointer', fontFamily: 'var(--font)',
              fontWeight: '500', fontSize: '0.9rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
              transition: 'background var(--t-fast)',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
            onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-2)'}
          >
            <LogOut size={16} strokeWidth={2} /> Sign Out
          </button>
        </motion.div>
      ) : (
        <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <input
            type="email" placeholder="Email address"
            value={email} onChange={(e) => setEmail(e.target.value)} required
            style={inputStyle}
            onFocus={e => e.target.style.borderColor = 'var(--sep)'}
            onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
          />
          {isRegistering && (
            <input
              type="text" placeholder="Username"
              value={username} onChange={(e) => setUsername(e.target.value)} required
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = 'var(--sep)'}
              onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
            />
          )}
          <input
            type="password" placeholder="Password"
            value={password} onChange={(e) => setPassword(e.target.value)} required
            style={inputStyle}
            onFocus={e => e.target.style.borderColor = 'var(--sep)'}
            onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
          />

          <button
            type="submit" disabled={authLoading}
            style={{
              padding: '0.9rem 1rem',
              background: authLoading ? 'var(--bg-3)' : 'var(--accent)',
              color: authLoading ? 'var(--text-3)' : 'var(--accent-fg)',
              border: 'none', borderRadius: 'var(--r-lg)',
              fontSize: '0.95rem', fontWeight: '600', cursor: authLoading ? 'default' : 'pointer',
              fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
              transition: 'opacity var(--t-fast)', marginTop: '0.25rem',
            }}
          >
            {authLoading ? 'Processing…' : isRegistering ? 'Create Account' : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={() => { setIsRegistering(v => !v); setMessage('') }}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-2)', fontSize: '0.85rem',
              fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
              padding: '0.4rem', textAlign: 'center',
              transition: 'color var(--t-fast)',
            }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-2)'}
          >
            {isRegistering ? 'Already have an account? Sign in' : 'No account? Create one'}
          </button>

          <AnimatePresence>
            {message && (
              <motion.p
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{
                  fontSize: '0.82rem',
                  color: message.startsWith('success:') ? 'var(--green)' : 'var(--red)',
                  textAlign: 'center', padding: '0.25rem 0',
                  fontWeight: '500',
                }}
              >
                {message.replace(/^(success:|error:)/, '')}
              </motion.p>
            )}
          </AnimatePresence>
        </form>
      )}
    </div>
  )
}

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div style={{ padding: '0.85rem 1rem', background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)' }}>
    <p style={{ fontSize: '0.72rem', color: 'var(--text-3)', marginBottom: '0.2rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
    <p style={{ fontWeight: '500', color: 'var(--text-1)', fontSize: '0.9rem' }}>{value}</p>
  </div>
)

export default AuthTest
