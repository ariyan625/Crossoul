import React, { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import { Compass, Radio } from 'lucide-react'
import PostDraft from './PostDraft'
import PostList from './PostList'

interface Campus { id: string; name: string }

interface PulseFeedProps {
  onNavigate: (view: string, data?: any) => void
}

const PulseFeed: React.FC<PulseFeedProps> = ({ onNavigate }) => {
  const { user } = useAuth()
  const [communities, setCommunities] = useState<Campus[]>([])
  const [loading, setLoading] = useState(true)
  const [activeCampusId, setActiveCampusId] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    supabase
      .from('campus_memberships')
      .select('campus_id, campuses(id, name)')
      .eq('user_id', user.id)
      .then(({ data }) => {
        const camps = ((data ?? []) as any[])
          .map(m => m.campuses)
          .filter(Boolean) as Campus[]
        setCommunities(camps)
        if (camps.length > 0) setActiveCampusId(camps[0].id)
        setLoading(false)
      })
  }, [user])

  if (loading) return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {[1, 2, 3].map(i => (
        <div key={i} className="shimmer" style={{ height: 100, borderRadius: 'var(--r-xl)' }} />
      ))}
    </div>
  )

  if (communities.length === 0) return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      style={{
        textAlign: 'center', padding: '3rem 2rem',
        background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
        border: '1px solid var(--sep-2)',
      }}
    >
      <div style={{ fontSize: '2.5rem', marginBottom: '0.875rem' }}>📡</div>
      <p style={{ fontWeight: '600', fontSize: '0.95rem', color: 'var(--text-1)', marginBottom: '0.4rem' }}>
        No campus connected yet
      </p>
      <p style={{ fontSize: '0.82rem', color: 'var(--text-3)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
        Pulse shows your campus feed. Join a circle first to tune in.
      </p>
      <button
        onClick={() => onNavigate('discovery')}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.625rem 1.25rem', borderRadius: 'var(--r-pill)',
          border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)',
          fontFamily: 'var(--font)', fontSize: '0.875rem', fontWeight: '600', cursor: 'pointer',
        }}
      >
        <Compass size={15} strokeWidth={2} /> Find Your Circle
      </button>
    </motion.div>
  )

  const activeCampus = communities.find(c => c.id === activeCampusId) ?? communities[0]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>

      {/* Multi-campus tab switcher */}
      {communities.length > 1 && (
        <div style={{
          display: 'flex', gap: '0.25rem', padding: '0.15rem',
          background: 'var(--bg-2)', borderRadius: 'var(--r-lg)',
          border: '1px solid var(--sep-2)', overflowX: 'auto',
        }}>
          {communities.map(c => (
            <button
              key={c.id}
              onClick={() => setActiveCampusId(c.id)}
              style={{
                flex: '0 0 auto',
                padding: '0.375rem 0.875rem', borderRadius: 'var(--r-md)',
                border: 'none', fontFamily: 'var(--font)',
                background: activeCampusId === c.id ? 'var(--bg)' : 'transparent',
                color: activeCampusId === c.id ? 'var(--text-1)' : 'var(--text-3)',
                fontWeight: activeCampusId === c.id ? '600' : '400',
                fontSize: '0.8rem', cursor: 'pointer', whiteSpace: 'nowrap',
                boxShadow: activeCampusId === c.id ? 'var(--shadow-sm)' : 'none',
                transition: 'all 0.15s',
              }}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {/* Single campus label */}
      {communities.length === 1 && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.45rem 0.75rem',
          background: 'rgba(99,102,241,0.06)', borderRadius: 'var(--r-lg)',
          border: '1px solid rgba(99,102,241,0.18)',
        }}>
          <Radio size={13} strokeWidth={2} color="#818cf8" />
          <p style={{ margin: 0, fontSize: '0.75rem', color: '#818cf8', fontWeight: '500' }}>
            {activeCampus.name} · campus pulse
          </p>
        </div>
      )}

      {/* Feed — keyed so it re-mounts when campus switches */}
      <AnimatePresence mode="wait">
        {activeCampusId && (
          <motion.div
            key={activeCampusId}
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
          >
            <PostDraft campusId={activeCampusId} onPostCreated={() => {}} />
            <PostList campusId={activeCampusId} onNavigate={onNavigate} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default PulseFeed
