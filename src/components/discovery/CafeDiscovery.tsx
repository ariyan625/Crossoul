import React, { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { MapPin, Coffee, ArrowRight, Trash2, Users, LogIn, LogOut } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'

interface Cafe { id: string; name: string; description: string; location: string; image_url: string | null; cover_url?: string; photos?: string[]; vibe_tags: string[]; discount_percent: number; campus_id: string; owner_id: string }

const CafeDiscovery: React.FC<{ campusId?: string | null; onReserve: (cafe: Cafe) => void }> = ({ campusId, onReserve }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [cafes, setCafes] = useState<Cafe[]>([])
  const [loading, setLoading] = useState(true)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  // checkin state: cafeId → { count, myCheckinId }
  const [checkins, setCheckins] = useState<Record<string, { count: number; myCheckinId: string | null }>>({})
  const [checkingInId, setCheckingInId] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'live' | 'rewards'>('all')
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  useEffect(() => { fetchCafes() }, [campusId])

  const fetchCafes = async () => {
    setLoading(true)
    let query = supabase.from('cafes').select('*')
    if (campusId) query = query.eq('campus_id', campusId)
    const { data, error } = await query
    if (!error && data) {
      setCafes(data)
      fetchCheckins(data.map((c: Cafe) => c.id))
    }
    setLoading(false)
  }

  const fetchCheckins = async (cafeIds: string[]) => {
    if (!cafeIds.length) return
    const { data } = await supabase
      .from('cafe_checkins')
      .select('id, cafe_id, user_id')
      .in('cafe_id', cafeIds)
      .is('checked_out_at', null)
    if (!data) return
    const map: Record<string, { count: number; myCheckinId: string | null }> = {}
    cafeIds.forEach(id => { map[id] = { count: 0, myCheckinId: null } })
    data.forEach((c: any) => {
      if (!map[c.cafe_id]) map[c.cafe_id] = { count: 0, myCheckinId: null }
      map[c.cafe_id].count++
      if (c.user_id === user?.id) map[c.cafe_id].myCheckinId = c.id
    })
    setCheckins(map)
    subscribeToCheckins(cafeIds)
  }

  const subscribeToCheckins = (cafeIds: string[]) => {
    if (channelRef.current) supabase.removeChannel(channelRef.current)
    const ch = supabase
      .channel('cafe_checkins_live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cafe_checkins' }, () => {
        fetchCheckins(cafeIds)
      })
      .subscribe()
    channelRef.current = ch
  }

  useEffect(() => () => { if (channelRef.current) supabase.removeChannel(channelRef.current) }, [])

  const handleCheckin = async (cafeId: string) => {
    if (!user || checkingInId === cafeId) return
    const current = checkins[cafeId] ?? { count: 0, myCheckinId: null }
    setCheckingInId(cafeId)

    if (current.myCheckinId) {
      // Check out
      setCheckins(prev => ({ ...prev, [cafeId]: { count: Math.max(0, (prev[cafeId]?.count ?? 1) - 1), myCheckinId: null } }))
      await supabase.from('cafe_checkins').update({ checked_out_at: new Date().toISOString() }).eq('id', current.myCheckinId)
      showToast('Checked out')
    } else {
      // Check in
      setCheckins(prev => ({ ...prev, [cafeId]: { count: (prev[cafeId]?.count ?? 0) + 1, myCheckinId: 'pending' } }))
      const { data, error } = await supabase.from('cafe_checkins').insert({ user_id: user.id, cafe_id: cafeId }).select('id').single()
      if (error) {
        setCheckins(prev => ({ ...prev, [cafeId]: current }))
        showToast('Check-in failed')
      } else {
        setCheckins(prev => ({ ...prev, [cafeId]: { ...prev[cafeId], myCheckinId: data.id } }))
        showToast('Checked in!')
      }
    }
    setCheckingInId(null)
  }

  const handleDeleteCafe = async (cafeId: string) => {
    setDeleting(true)
    const { error } = await supabase.from('cafes').delete().eq('id', cafeId).eq('owner_id', user!.id)
    if (error) {
      showToast('Failed to delete cafe')
    } else {
      setCafes(prev => prev.filter(c => c.id !== cafeId))
      showToast('Cafe removed')
    }
    setDeleting(false)
    setConfirmDeleteId(null)
  }

  const filteredCafes = cafes.filter(cafe => {
    if (filter === 'live') return (checkins[cafe.id]?.count ?? 0) > 0
    if (filter === 'rewards') return cafe.discount_percent > 0
    return true
  })

  return (
    <div style={{ padding: '0.5rem 0' }}>
      <header style={{ marginBottom: '2rem' }}>
        <p style={{ fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '0.625rem' }}>
          Physical Bridge
        </p>
        <h2 style={{ fontSize: '1.75rem', fontWeight: '700', letterSpacing: 'var(--tracking-tighter)', color: 'var(--text-1)', marginBottom: '0.4rem' }}>
          Cafe Circles
        </h2>
        <p style={{ color: 'var(--text-2)', fontWeight: '400', fontSize: '0.9rem', maxWidth: 500 }}>
          Partner spaces where digital resonance becomes physical connection. Filter by live energy or active rewards before reserving.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
          {([
            ['all', 'All places'],
            ['live', 'People here'],
            ['rewards', 'Rewards active'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              style={{
                minHeight: 38,
                padding: '0 0.85rem',
                borderRadius: 'var(--r-pill)',
                border: filter === id ? '1px solid var(--accent-bridge)' : '1px solid var(--sep-2)',
                background: filter === id ? 'rgba(22,163,74,0.13)' : 'var(--bg-2)',
                color: filter === id ? 'var(--accent-bridge)' : 'var(--text-2)',
                cursor: 'pointer',
                fontFamily: 'var(--font)',
                fontSize: '0.8rem',
                fontWeight: '700',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem' }}>
          <div className="loading-spinner" style={{ margin: '0 auto' }} />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
          {filteredCafes.map((cafe, i) => {
            const ci = checkins[cafe.id] ?? { count: 0, myCheckinId: null }
            const isCheckedIn = !!ci.myCheckinId && ci.myCheckinId !== 'pending'
            const isLoading = checkingInId === cafe.id

            return (
              <motion.div
                key={cafe.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                style={{
                  background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
                  border: isCheckedIn ? '1px solid rgba(34,197,94,0.35)' : '1px solid var(--sep-2)',
                  overflow: 'hidden',
                  transition: 'border-color var(--t-fast)',
                }}
                onHoverStart={e => (e.target as HTMLDivElement).style?.setProperty('border-color', isCheckedIn ? 'rgba(34,197,94,0.5)' : 'var(--sep)')}
                onHoverEnd={e => (e.target as HTMLDivElement).style?.setProperty('border-color', isCheckedIn ? 'rgba(34,197,94,0.35)' : 'var(--sep-2)')}
              >
                <div style={{ height: 180, background: 'var(--bg-3)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {(cafe.cover_url || cafe.image_url)
                    ? <img src={cafe.cover_url || cafe.image_url!} alt={cafe.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    : <Coffee size={36} strokeWidth={1} color="var(--text-4)" />}
                  <div style={{
                    position: 'absolute', bottom: '0.75rem', right: '0.75rem',
                    background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
                    color: 'var(--text-1)', padding: '0.3rem 0.65rem',
                    borderRadius: 'var(--r-pill)', fontWeight: '600', fontSize: '0.78rem',
                    backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                  }}>
                    {cafe.discount_percent}% OFF
                  </div>
                  {/* Live count badge */}
                  {ci.count > 0 && (
                    <div style={{
                      position: 'absolute', bottom: '0.75rem', left: '0.75rem',
                      background: isCheckedIn ? 'rgba(34,197,94,0.9)' : 'var(--bg-2)',
                      border: '1px solid var(--sep-2)',
                      color: isCheckedIn ? '#fff' : 'var(--text-1)', padding: '0.3rem 0.65rem',
                      borderRadius: 'var(--r-pill)', fontWeight: '600', fontSize: '0.78rem',
                      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                      display: 'flex', alignItems: 'center', gap: '0.3rem',
                    }}>
                      <Users size={11} strokeWidth={2} /> {ci.count} here
                    </div>
                  )}
                  {cafe.photos && cafe.photos.length > 0 && ci.count === 0 && (
                    <div style={{
                      position: 'absolute', bottom: '0.75rem', left: '0.75rem',
                      background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
                      color: 'var(--text-1)', padding: '0.3rem 0.65rem',
                      borderRadius: 'var(--r-pill)', fontWeight: '600', fontSize: '0.78rem',
                      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                    }}>
                      {cafe.photos.length} Photos
                    </div>
                  )}
                  {cafe.owner_id === user?.id && (
                    <button
                      onClick={e => { e.stopPropagation(); setConfirmDeleteId(cafe.id) }}
                      style={{
                        position: 'absolute', top: '0.625rem', right: '0.625rem',
                        width: 32, height: 32, borderRadius: 'var(--r-sm)',
                        background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)',
                        border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#fff', transition: 'background 0.15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.85)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,0,0,0.55)'}
                    >
                      <Trash2 size={14} strokeWidth={2} />
                    </button>
                  )}
                </div>

                <div style={{ padding: '1.25rem' }}>
                  {cafe.vibe_tags?.length > 0 && (
                    <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                      {cafe.vibe_tags.map(tag => (
                        <span key={tag} style={{
                          fontSize: '0.68rem', fontWeight: '500', textTransform: 'uppercase',
                          letterSpacing: '0.04em', padding: '0.2rem 0.5rem',
                          background: 'var(--bg-3)', color: 'var(--text-3)', borderRadius: 'var(--r-xs)',
                        }}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <h3 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.35rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>
                    {cafe.name}
                  </h3>
                  {cafe.description && (
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-2)', lineHeight: '1.55', marginBottom: '1rem', fontWeight: '400' }}>
                      {cafe.description}
                    </p>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--sep-2)', paddingTop: '0.875rem', gap: '0.75rem' }}>
                    {cafe.location && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-3)', fontSize: '0.8rem' }}>
                        <MapPin size={13} strokeWidth={2} /> {cafe.location}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {/* Check-in button */}
                      <button
                        onClick={e => { e.stopPropagation(); handleCheckin(cafe.id) }}
                        disabled={isLoading}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.3rem',
                          padding: '0.4rem 0.75rem', borderRadius: 'var(--r-pill)',
                          border: isCheckedIn ? 'none' : '1px solid var(--sep-2)',
                          background: isCheckedIn ? 'rgba(34,197,94,0.15)' : 'transparent',
                          color: isCheckedIn ? 'rgb(34,197,94)' : 'var(--text-2)',
                          fontSize: '0.78rem', fontWeight: '600',
                          cursor: isLoading ? 'default' : 'pointer',
                          fontFamily: 'var(--font)', transition: 'all 0.15s',
                          opacity: isLoading ? 0.6 : 1,
                          minHeight: 36,
                        }}
                      >
                        {isCheckedIn
                          ? <><LogOut size={12} strokeWidth={2} /> Check out</>
                          : <><LogIn size={12} strokeWidth={2} /> Check in</>}
                      </button>
                      <button
                        onClick={() => onReserve(cafe)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.3rem',
                          color: 'var(--accent-fg)', background: 'var(--accent)',
                          border: 'none', borderRadius: 'var(--r-pill)',
                          padding: '0.45rem 0.8rem',
                          minHeight: 36,
                          fontSize: '0.8rem',
                          fontWeight: '700',
                          cursor: 'pointer',
                          fontFamily: 'var(--font)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Reserve <ArrowRight size={14} strokeWidth={2} />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )
          })}

          {filteredCafes.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '4rem 2rem', background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)' }}>
              <Coffee size={32} strokeWidth={1} color="var(--text-4)" style={{ marginBottom: '0.875rem' }} />
              <h4 style={{ color: 'var(--text-1)', fontSize: '1rem', fontWeight: '600', marginBottom: '0.4rem', letterSpacing: 'var(--tracking)' }}>{cafes.length === 0 ? 'No cafes yet' : 'No places match this filter'}</h4>
              <p style={{ color: 'var(--text-3)', fontSize: '0.85rem' }}>{cafes.length === 0 ? 'Partner cafes are being bridged to this community.' : 'Try all places, or check back when people start checking in.'}</p>
            </div>
          )}
        </div>
      )}

      {/* Confirm delete modal */}
      <AnimatePresence>
        {confirmDeleteId && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
              style={{ background: 'var(--glass-modal)', backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', padding: '1.75rem', width: '100%', maxWidth: 360, textAlign: 'center', boxShadow: 'var(--shadow-lg)' }}
            >
              <div style={{ width: 48, height: 48, borderRadius: 'var(--r-lg)', background: 'rgba(239,68,68,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                <Trash2 size={22} strokeWidth={2} color="var(--red)" />
              </div>
              <h3 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-1)', marginBottom: '0.4rem', letterSpacing: 'var(--tracking-tight)' }}>Delete this cafe?</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-3)', marginBottom: '1.5rem', lineHeight: '1.5' }}>
                This will remove the listing for all users. This cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: '0.625rem' }}>
                <button
                  onClick={() => setConfirmDeleteId(null)}
                  style={{ flex: 1, padding: '0.75rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--text-1)', fontWeight: '500', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.875rem' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >Cancel</button>
                <button
                  onClick={() => handleDeleteCafe(confirmDeleteId)}
                  disabled={deleting}
                  style={{ flex: 1, padding: '0.75rem', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--red)', color: '#fff', fontWeight: '600', cursor: deleting ? 'default' : 'pointer', fontFamily: 'var(--font)', fontSize: '0.875rem', opacity: deleting ? 0.6 : 1 }}
                >
                  {deleting ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default CafeDiscovery
