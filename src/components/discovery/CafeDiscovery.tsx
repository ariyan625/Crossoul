import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { motion } from 'framer-motion'
import { MapPin, Coffee, ArrowRight } from 'lucide-react'

interface Cafe { id: string; name: string; description: string; location: string; image_url: string | null; cover_url?: string; photos?: string[]; vibe_tags: string[]; discount_percent: number; campus_id: string }

const CafeDiscovery: React.FC<{ campusId?: string | null; onReserve: (cafe: Cafe) => void }> = ({ campusId, onReserve }) => {
  const [cafes, setCafes] = useState<Cafe[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchCafes() }, [campusId])

  const fetchCafes = async () => {
    setLoading(true)
    let query = supabase.from('cafes').select('*')
    if (campusId) query = query.eq('campus_id', campusId)
    const { data, error } = await query
    if (!error && data) setCafes(data)
    setLoading(false)
  }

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
          Partner spaces where digital resonance becomes physical connection.
        </p>
      </header>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem' }}>
          <div className="loading-spinner" style={{ margin: '0 auto' }} />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
          {cafes.map((cafe, i) => (
            <motion.div
              key={cafe.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
              onClick={() => onReserve(cafe)}
              style={{
                background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
                border: '1px solid var(--sep-2)', overflow: 'hidden',
                cursor: 'pointer', transition: 'border-color var(--t-fast)',
              }}
              onHoverStart={e => (e.target as HTMLDivElement).style?.setProperty('border-color', 'var(--sep)')}
              onHoverEnd={e => (e.target as HTMLDivElement).style?.setProperty('border-color', 'var(--sep-2)')}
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
                {cafe.photos && cafe.photos.length > 0 && (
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
              </div>

              <div style={{ padding: '1.25rem' }}>
                {/* Tags */}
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

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--sep-2)', paddingTop: '0.875rem' }}>
                  {cafe.location && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-3)', fontSize: '0.8rem' }}>
                      <MapPin size={13} strokeWidth={2} /> {cafe.location}
                    </div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--text-1)', fontSize: '0.85rem', fontWeight: '600' }}>
                    Reserve <ArrowRight size={14} strokeWidth={2} />
                  </div>
                </div>
              </div>
            </motion.div>
          ))}

          {cafes.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '4rem 2rem', background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)' }}>
              <Coffee size={32} strokeWidth={1} color="var(--text-4)" style={{ marginBottom: '0.875rem' }} />
              <h4 style={{ color: 'var(--text-1)', fontSize: '1rem', fontWeight: '600', marginBottom: '0.4rem', letterSpacing: 'var(--tracking)' }}>No cafes yet</h4>
              <p style={{ color: 'var(--text-3)', fontSize: '0.85rem' }}>Partner cafes are being bridged to this community.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default CafeDiscovery
