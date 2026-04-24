import React from 'react'
import { motion } from 'framer-motion'
import { Sparkles, Settings } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import DigitalCard from '../components/layout/DigitalCard'

interface ProfileViewProps {
  onNavigateToSettings?: () => void
}

const ProfileView: React.FC<ProfileViewProps> = ({ onNavigateToSettings }) => {
  const { profile, user } = useAuth()

  const initials = profile?.username
    ? profile.username.slice(0, 2).toUpperCase()
    : user?.email?.[0]?.toUpperCase() ?? '?'

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
      style={{ maxWidth: 620, margin: '0 auto' }}
    >
      {/* ── Hero Card ── */}
      <div style={{
        background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
        border: '1px solid var(--sep-2)', overflow: 'hidden',
        marginBottom: '1rem', boxShadow: 'var(--shadow-sm)',
      }}>
        {/* Gradient banner */}
        <div style={{
          height: 96,
          background: 'linear-gradient(160deg, var(--bg-3) 0%, var(--bg-4) 100%)',
          position: 'relative',
        }}>
          <div style={{ position: 'absolute', top: '50%', right: '1.5rem', transform: 'translateY(-50%)', opacity: 0.12 }}>
            <Sparkles size={56} color="var(--text-1)" />
          </div>
        </div>

        <div style={{ padding: '0 1.25rem 1.25rem' }}>
          {/* Avatar row */}
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: -28, marginBottom: '0.875rem' }}>
            <div style={{
              width: 56, height: 56, borderRadius: 'var(--r-pill)',
              background: 'var(--bg-4)', border: '3px solid var(--bg-2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-1)',
              boxShadow: 'var(--shadow-sm)', flexShrink: 0,
            }}>
              {initials}
            </div>
            {onNavigateToSettings && (
              <button onClick={onNavigateToSettings} style={{
                background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
                borderRadius: 'var(--r-lg)', padding: '0.4rem 0.75rem',
                cursor: 'pointer', color: 'var(--text-2)', display: 'flex',
                alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem',
                fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
                transition: 'background var(--t-fast)',
              }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-4)'}
                onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-3)'}
              >
                <Settings size={13} strokeWidth={2} /> Edit
              </button>
            )}
          </div>

          {/* Name / meta */}
          <p style={{ fontWeight: '700', fontSize: '1.1rem', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)', marginBottom: '0.2rem' }}>
            {profile?.username ?? 'Anonymous'}
          </p>
          {profile?.alias_name && (
            <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', marginBottom: '0.2rem', fontWeight: '500' }}>
              @{profile.alias_name} · alias
            </p>
          )}
          <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontWeight: '500', marginBottom: '0.75rem' }}>
            {user?.email}
          </p>
          {profile?.bio && (
            <p style={{ fontSize: '0.875rem', color: 'var(--text-2)', lineHeight: '1.6', fontWeight: '400', marginBottom: '1rem' }}>
              {profile.bio}
            </p>
          )}

          {/* Stats row */}
          <div style={{ display: 'flex', gap: '1.25rem', paddingTop: '0.875rem', borderTop: '1px solid var(--sep-2)' }}>
            {[
              ['Member', profile?.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : '—'],
              ['Since', profile?.created_at ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—'],
            ].map(([label, value]) => (
              <div key={label}>
                <p style={{ fontWeight: '700', fontSize: '0.95rem', letterSpacing: 'var(--tracking)', color: 'var(--text-1)', marginBottom: '0.1rem' }}>
                  {value}
                </p>
                <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: '600' }}>
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Bridge Cards ── */}
      <div style={{
        background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
        border: '1px solid var(--sep-2)', padding: '1.25rem',
        boxShadow: 'var(--shadow-sm)',
      }}>
        <DigitalCard />
      </div>
    </motion.div>
  )
}

export default ProfileView
