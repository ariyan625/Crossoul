import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Plus, Globe, GraduationCap, AlertCircle, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'

interface Campus { id: string; name: string; domain: string }
interface CommunityDiscoveryProps { onSelect: (id: string, isNew?: boolean) => void; onSkipToGlobal: () => void }

const CommunityDiscovery: React.FC<CommunityDiscoveryProps> = ({ onSelect, onSkipToGlobal }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [search, setSearch] = useState('')
  const [campuses, setCampuses] = useState<Campus[]>([])
  const [loading, setLoading] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [newCommunityName, setNewCommunityName] = useState('')
  const [joinedIds, setJoinedIds] = useState<Set<string>>(new Set())
  const [joiningId, setJoiningId] = useState<string | null>(null)

  useEffect(() => {
    if (search.trim().length > 1) {
      const t = setTimeout(() => searchCampuses(), 300)
      return () => clearTimeout(t)
    } else {
      setCampuses([])
    }
  }, [search])

  useEffect(() => {
    if (!user) return
    supabase.from('campus_memberships').select('campus_id').eq('user_id', user.id)
      .then(({ data }) => {
        if (data) setJoinedIds(new Set(data.map((m: any) => m.campus_id)))
      })
  }, [user])

  const handleJoin = async (campus: Campus) => {
    if (!user || joiningId) return
    setJoiningId(campus.id)
    const { error } = await supabase.from('campus_memberships').insert({ user_id: user.id, campus_id: campus.id, role: 'member' })
    if (!error) setJoinedIds(prev => new Set([...prev, campus.id]))
    setJoiningId(null)
  }

  const searchCampuses = async () => {
    setLoading(true)
    const { data, error } = await supabase.from('campuses').select('*').ilike('name', `%${search}%`).limit(5)
    if (!error && data) setCampuses(data)
    setLoading(false)
  }

  const handleCreateCommunity = async () => {
    if (!newCommunityName.trim()) return
    setLoading(true)
    const { data: campus, error } = await supabase
      .from('campuses')
      .insert({ name: newCommunityName.trim(), domain: newCommunityName.trim().toLowerCase().replace(/\s+/g, '-'), created_by: user?.id })
      .select().single()
    if (!error && campus) {
      const { error: memberError } = await supabase.from('campus_memberships').insert({ user_id: user?.id, campus_id: campus.id, role: 'pioneer' })
      if (!memberError) { onSelect(campus.id, true) } else { showToast('Community created, but joining failed. Try selecting it from the list.') }
    } else {
      showToast(`Failed to create community: ${error?.message}`)
    }
    setLoading(false)
    setIsCreating(false)
  }

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '2rem 1rem' }}>
      <motion.header
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
        style={{ textAlign: 'center', marginBottom: '2.5rem' }}
      >
        <h2 style={{ fontSize: '2rem', fontWeight: '700', marginBottom: '0.5rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking-tight)' }}>
          Find your circle.
        </h2>
        <p style={{ color: 'var(--text-2)', fontWeight: '400', fontSize: '0.95rem' }}>
          Search for your university or pioneer a new community.
        </p>
      </motion.header>

      {/* Search */}
      <div style={{ position: 'relative', marginBottom: '1.5rem' }}>
        <div style={{
          background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
          padding: '0.875rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem',
          border: '1px solid var(--sep-2)', transition: 'border-color var(--t-fast)',
        }}
          onFocusCapture={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--sep)'}
          onBlurCapture={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--sep-2)'}
        >
          <Search size={18} strokeWidth={2} color="var(--text-3)" style={{ flexShrink: 0 }} />
          <input
            placeholder="Harvard, IIT, Stanford…"
            value={search} onChange={e => setSearch(e.target.value)}
            style={{
              flex: 1, border: 'none', outline: 'none',
              fontSize: '0.95rem', fontWeight: '400', color: 'var(--text-1)',
              background: 'transparent', fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
            }}
          />
          {loading && <div className="loading-spinner" style={{ width: 16, height: 16, flexShrink: 0 }} />}
        </div>

        {/* Dropdown */}
        <AnimatePresence>
          {(campuses.length > 0 || (search.length > 2 && !loading)) && (
            <motion.div
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.15 }}
              style={{
                position: 'absolute', top: 'calc(100% + 8px)', left: 0, right: 0,
                background: 'var(--glass-modal)',
                backdropFilter: 'blur(20px) saturate(180%)',
                WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                borderRadius: 'var(--r-xl)', border: '1px solid var(--glass-border)',
                zIndex: 10, overflow: 'hidden', padding: '0.5rem',
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              {campuses.map(campus => {
                const isMember = joinedIds.has(campus.id)
                const isJoining = joiningId === campus.id
                return (
                  <div key={campus.id}
                    style={{
                      padding: '0.75rem 1rem',
                      display: 'flex', alignItems: 'center', gap: '0.875rem',
                      borderRadius: 'var(--r-lg)',
                      transition: 'background var(--t-fast)',
                    }}
                    onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-3)'}
                    onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.background = 'transparent'}
                  >
                    <div style={{ width: 36, height: 36, background: 'var(--bg-3)', borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <GraduationCap size={18} strokeWidth={2} color="var(--text-2)" />
                    </div>
                    <button onClick={() => onSelect(campus.id)} style={{ flex: 1, minWidth: 0, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}>
                      <p style={{ margin: 0, fontWeight: '600', fontSize: '0.9rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>{campus.name}</p>
                      <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-3)' }}>{campus.domain}</p>
                    </button>
                    {isMember ? (
                      <span style={{ fontSize: '0.72rem', fontWeight: '600', color: 'var(--green)', flexShrink: 0 }}>Joined</span>
                    ) : (
                      <button
                        onClick={e => { e.stopPropagation(); handleJoin(campus) }}
                        disabled={!!isJoining}
                        style={{
                          padding: '0.3rem 0.75rem', borderRadius: 'var(--r-pill)',
                          background: 'var(--accent)', color: 'var(--accent-fg)',
                          border: 'none', cursor: isJoining ? 'default' : 'pointer',
                          fontSize: '0.75rem', fontWeight: '600',
                          fontFamily: 'var(--font)', flexShrink: 0,
                          opacity: isJoining ? 0.6 : 1,
                          transition: 'opacity var(--t-fast)',
                        }}
                      >
                        {isJoining ? '…' : 'Join'}
                      </button>
                    )}
                  </div>
                )
              })}

              {campuses.length === 0 && !loading && (
                <div style={{ padding: '1.5rem', textAlign: 'center' }}>
                  <AlertCircle size={24} color="var(--text-3)" strokeWidth={1.5} style={{ marginBottom: '0.625rem' }} />
                  <p style={{ fontSize: '0.9rem', fontWeight: '600', color: 'var(--text-1)', marginBottom: '0.35rem', letterSpacing: 'var(--tracking)' }}>
                    No results for "{search}"
                  </p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', marginBottom: '1.25rem' }}>Pioneer this community.</p>
                  <button
                    onClick={() => { setIsCreating(true); setNewCommunityName(search) }}
                    style={{
                      background: 'var(--accent)', color: 'var(--accent-fg)',
                      border: 'none', padding: '0.65rem 1.5rem',
                      borderRadius: 'var(--r-pill)', fontWeight: '600', cursor: 'pointer',
                      fontSize: '0.875rem', fontFamily: 'var(--font)',
                      display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                    }}
                  >
                    <Plus size={14} strokeWidth={2} /> Create "{search}"
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Global Feed CTA */}
      <p style={{ textAlign: 'center', fontSize: '0.72rem', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.875rem' }}>Or</p>
      <button
        onClick={onSkipToGlobal}
        style={{
          width: '100%', padding: '1rem 1.25rem',
          background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
          border: '1px solid var(--sep-2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem',
          cursor: 'pointer', color: 'var(--text-1)', fontWeight: '500', fontSize: '0.9rem',
          fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
          transition: 'border-color var(--t-fast), background var(--t-fast)',
        }}
        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--sep)'; e.currentTarget.style.background = 'var(--bg-3)' }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--sep-2)'; e.currentTarget.style.background = 'var(--bg-2)' }}
      >
        <Globe size={16} strokeWidth={2} color="var(--text-2)" /> Enter the Global Feed
      </button>

      {/* Create Modal */}
      <AnimatePresence>
        {isCreating && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
              style={{
                background: 'var(--glass-modal)',
                backdropFilter: 'blur(30px) saturate(180%)',
                WebkitBackdropFilter: 'blur(30px) saturate(180%)',
                border: '1px solid var(--glass-border)',
                padding: '2rem', borderRadius: 'var(--r-xl)',
                width: '100%', maxWidth: 420, textAlign: 'center',
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              <button onClick={() => setIsCreating(false)} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'var(--bg-3)', border: 'none', borderRadius: 'var(--r-sm)', width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-2)' }}>
                <X size={14} strokeWidth={2} />
              </button>
              <div style={{ width: 52, height: 52, background: 'var(--bg-3)', borderRadius: 'var(--r-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
                <Plus size={24} strokeWidth={2} color="var(--text-1)" />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '0.625rem', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)' }}>
                Pioneer this Circle?
              </h3>
              <p style={{ color: 'var(--text-2)', fontSize: '0.875rem', marginBottom: '1.75rem', lineHeight: '1.6' }}>
                You're creating the first digital space for <strong style={{ color: 'var(--text-1)' }}>{newCommunityName}</strong>.
              </p>
              <div style={{ display: 'flex', gap: '0.625rem' }}>
                <button onClick={() => setIsCreating(false)} style={{ flex: 1, padding: '0.875rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--text-1)', fontWeight: '500', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.9rem', transition: 'background var(--t-fast)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >Cancel</button>
                <button onClick={handleCreateCommunity} disabled={loading} style={{ flex: 1, padding: '0.875rem', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: '600', cursor: loading ? 'default' : 'pointer', fontFamily: 'var(--font)', fontSize: '0.9rem', opacity: loading ? 0.6 : 1 }}>
                  {loading ? 'Creating…' : 'Launch'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default CommunityDiscovery
