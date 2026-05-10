import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import { User, LogOut } from 'lucide-react'
import { track } from '../lib/analytics'

async function checkIpLimit(action: 'signup' | 'login'): Promise<boolean> {
  try {
    const res = await supabase.functions.invoke('ip-rate-limit', { body: { action } })
    return res.data?.allowed !== false
  } catch {
    return true // fail open
  }
}

const AuthForm: React.FC = () => {
  const { user, profile, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const [message, setMessage] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [mfaLoading, setMfaLoading] = useState(false)

  const handleGoogleSignIn = async () => {
    setAuthLoading(true)
    const allowed = await checkIpLimit('login')
    if (!allowed) {
      setMessage('error:Too many attempts from your network. Try again later.')
      setAuthLoading(false)
      return
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setMessage('error:' + error.message)
    else track('sign_in', { method: 'google' })
    setAuthLoading(false)
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage('')
    setAuthLoading(true)
    try {
      const action = isRegistering ? 'signup' : 'login'
      const allowed = await checkIpLimit(action)
      if (!allowed) {
        setMessage('error:Too many attempts from your network. Try again later.')
        return
      }

      if (isRegistering) {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { data: { username } }
        })
        if (error) throw error
        setMessage('success:Registration successful! You are now signed in.')
        track('sign_up', { method: 'email' })
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        // Check if MFA challenge is required (user has 2FA enabled)
        const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
        if (aalData?.nextLevel === 'aal2' && aalData.nextLevel !== aalData.currentLevel) {
          const { data: factors } = await supabase.auth.mfa.listFactors()
          const totp = factors?.totp?.[0]
          if (totp) { setMfaFactorId(totp.id); return }
        }
        setMessage('success:Welcome back.')
        track('sign_in', { method: 'email' })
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

  const handleMfaVerify = async () => {
    if (!mfaFactorId || mfaCode.length !== 6) return
    setMfaLoading(true)
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: mfaFactorId, code: mfaCode })
    if (error) {
      setMessage('error:Invalid code. Try again.')
    } else {
      setMfaFactorId(null)
      setMfaCode('')
      setMessage('success:Welcome back.')
      track('sign_in', { method: 'email_mfa' })
    }
    setMfaLoading(false)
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
          CROSSOUL
        </h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-2)', fontWeight: '400' }}>
          {user ? 'Your Account' : mfaFactorId ? 'Two-factor verification' : isRegistering ? 'Create your account' : 'Sign in to continue'}
        </p>
      </div>

      {mfaFactorId ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-3)', textAlign: 'center', lineHeight: 1.55 }}>
            Enter the 6-digit code from your authenticator app.
          </p>
          <input
            type="text" inputMode="numeric" maxLength={6}
            placeholder="000000"
            value={mfaCode} onChange={e => setMfaCode(e.target.value.replace(/\D/g, ''))}
            style={{
              width: '100%', padding: '0.85rem 1rem', borderRadius: 'var(--r-lg)',
              border: '1px solid var(--sep-2)', background: 'var(--bg-2)',
              color: 'var(--text-1)', fontSize: '1.5rem', textAlign: 'center',
              letterSpacing: '0.4em', fontFamily: 'monospace', outline: 'none',
            }}
          />
          <button
            onClick={handleMfaVerify}
            disabled={mfaLoading || mfaCode.length !== 6}
            style={{
              padding: '0.9rem 1rem', background: 'var(--accent)', color: 'var(--accent-fg)',
              border: 'none', borderRadius: 'var(--r-lg)', fontSize: '0.95rem',
              fontWeight: '600', cursor: mfaLoading || mfaCode.length !== 6 ? 'default' : 'pointer',
              fontFamily: 'var(--font)', opacity: mfaLoading || mfaCode.length !== 6 ? 0.6 : 1,
            }}
          >
            {mfaLoading ? 'Verifying…' : 'Verify'}
          </button>
          <button
            onClick={() => { setMfaFactorId(null); setMfaCode('') }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', fontSize: '0.82rem', fontFamily: 'var(--font)' }}
          >
            Back to sign in
          </button>
          <AnimatePresence>
            {message && (
              <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                style={{ fontSize: '0.82rem', color: message.startsWith('success:') ? 'var(--green)' : 'var(--red)', textAlign: 'center', fontWeight: '500' }}>
                {message.replace(/^(success:|error:)/, '')}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>
      ) : user ? (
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

          {/* Divider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '0.25rem 0' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--sep-2)' }} />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>or</span>
            <div style={{ flex: 1, height: 1, background: 'var(--sep-2)' }} />
          </div>

          {/* Google OAuth */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={authLoading}
            style={{
              padding: '0.85rem 1rem',
              background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
              borderRadius: 'var(--r-lg)', color: 'var(--text-1)',
              cursor: authLoading ? 'default' : 'pointer',
              fontFamily: 'var(--font)', fontWeight: '500', fontSize: '0.9rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem',
              transition: 'background var(--t-fast)',
            }}
            onMouseEnter={e => { if (!authLoading) e.currentTarget.style.background = 'var(--bg-3)' }}
            onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-2)'}
          >
            {/* Google SVG icon */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Continue with Google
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

export default AuthForm
