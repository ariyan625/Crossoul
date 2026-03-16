import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'

const AuthTest: React.FC = () => {
  const { user, profile, loading } = useAuth()
  const [email, setEmail] = useState('')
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
          email,
          password,
        })
        if (error) throw error
        setMessage('Registration successful! You should be logged in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (error) throw error
        setMessage('Login successful!')
      }
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setAuthLoading(false)
    }
  }

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
      <div className="loading-spinner"></div>
    </div>
  )

  return (
    <div style={{ 
      padding: '2rem', 
      maxWidth: '400px', 
      margin: '2rem auto',
      background: 'rgba(255, 255, 255, 0.8)',
      backdropFilter: 'blur(10px)',
      borderRadius: '24px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.05)',
      border: '1px solid rgba(255,255,255,0.3)'
    }}>
      <h2 style={{ 
        textAlign: 'center', 
        marginBottom: '2rem',
        fontSize: '1.8rem',
        background: 'linear-gradient(135deg, var(--kindred-purple), var(--muted-blue))',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        fontWeight: '700'
      }}>
        {user ? 'Profile Settings' : (isRegistering ? 'Join the Circle' : 'Welcome Back')}
      </h2>

      {user ? (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <div style={{ padding: '1rem', background: '#f8f9fa', borderRadius: '16px' }}>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Account</p>
            <p style={{ fontWeight: '600' }}>{user.email}</p>
          </div>
          
          <div style={{ padding: '1rem', background: '#f8f9fa', borderRadius: '16px' }}>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Alias</p>
            <p style={{ fontWeight: '600' }}>{profile?.alias_name || 'Calculating resonance...'}</p>
          </div>

          <button 
            onClick={() => supabase.auth.signOut()}
            style={{
              marginTop: '1rem',
              padding: '1rem',
              background: '#fff',
              border: '1px solid #eee',
              borderRadius: '16px',
              color: '#ff4444',
              cursor: 'pointer',
              fontWeight: '600',
              transition: 'all 0.2s'
            }}
          >
            Sign Out
          </button>
        </motion.div>
      ) : (
        <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input 
            type="email" 
            placeholder="Email address" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            required
            style={{ 
              padding: '1rem', 
              borderRadius: '12px', 
              border: '1px solid #eee',
              outline: 'none',
              fontSize: '1rem'
            }}
          />
          <input 
            type="password" 
            placeholder="Password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            required
            style={{ 
              padding: '1rem', 
              borderRadius: '12px', 
              border: '1px solid #eee',
              outline: 'none',
              fontSize: '1rem'
            }}
          />
          
          <button 
            type="submit" 
            disabled={authLoading}
            style={{ 
              padding: '1rem', 
              borderRadius: '12px', 
              border: 'none',
              background: 'var(--kindred-gradient)',
              color: 'white',
              fontSize: '1rem',
              fontWeight: '600',
              cursor: 'pointer',
              opacity: authLoading ? 0.7 : 1,
              transition: 'transform 0.2s'
            }}
          >
            {authLoading ? 'Processing...' : (isRegistering ? 'Create Account' : 'Sign In')}
          </button>

          <p 
            onClick={() => setIsRegistering(!isRegistering)}
            style={{ 
              textAlign: 'center', 
              fontSize: '0.9rem', 
              color: 'var(--muted-blue)', 
              cursor: 'pointer',
              marginTop: '0.5rem'
            }}
          >
            {isRegistering ? 'Already in the circle? Sign in' : 'New here? Create an account'}
          </p>

          <AnimatePresence>
            {message && (
              <motion.p 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ 
                  fontSize: '0.85rem', 
                  color: message.startsWith('Error') ? '#ff4444' : '#00c851',
                  textAlign: 'center',
                  marginTop: '1rem'
                }}
              >
                {message}
              </motion.p>
            )}
          </AnimatePresence>
        </form>
      )}
    </div>
  )
}

export default AuthTest
