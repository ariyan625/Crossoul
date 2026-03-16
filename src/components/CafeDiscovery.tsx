import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { motion } from 'framer-motion'
import { MapPin, Sparkles, Coffee, ArrowRight, Shield } from 'lucide-react'

interface Cafe {
  id: string
  name: string
  description: string
  location: string
  image_url: string | null
  vibe_tags: string[]
  discount_percent: number
  campus_id: string
}

interface CafeDiscoveryProps {
  campusId?: string | null
  onReserve: (cafe: Cafe) => void
}

const CafeDiscovery: React.FC<CafeDiscoveryProps> = ({ campusId, onReserve }) => {
  const [cafes, setCafes] = useState<Cafe[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchCafes()
  }, [campusId])

  const fetchCafes = async () => {
    setLoading(true)
    let query = supabase.from('cafes').select('*')
    
    if (campusId) {
      query = query.eq('campus_id', campusId)
    }

    const { data, error } = await query
    if (!error && data) {
      setCafes(data)
    }
    setLoading(false)
  }

  return (
    <div style={{ padding: '1rem 0' }}>
      <header style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 0.8rem', background: 'rgba(123, 45, 142, 0.05)', borderRadius: '20px', color: 'var(--kindred-purple)', fontWeight: '700', fontSize: '0.8rem', marginBottom: '1rem' }}>
          <Sparkles size={14} />
          <span>PHYSICAL LIQUIDITY GATEWAYS</span>
        </div>
        <h2 style={{ fontSize: '2.25rem', fontWeight: '900', letterSpacing: '-1.5px', color: '#1c1c1c', marginBottom: '0.5rem' }}>
          Kindred Cafe Circles
        </h2>
        <p style={{ color: '#878a8c', fontWeight: '600', maxWidth: '600px' }}>
          Official partner spaces where digital resonance becomes physical meetups. Reserve your spot at a kindred roastery.
        </p>
      </header>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem' }}>
          <div className="loading-spinner" style={{ margin: '0 auto' }}></div>
          <p style={{ marginTop: '1rem', color: '#878a8c', fontWeight: '600' }}>Fetching the roasts...</p>
        </div>
      ) : (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', 
          gap: '2rem' 
        }}>
          {cafes.map((cafe, index) => (
            <motion.div
              key={cafe.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ y: -8 }}
              style={{
                background: 'white',
                borderRadius: '24px',
                border: '1px solid #edeff1',
                overflow: 'hidden',
                boxShadow: '0 10px 30px rgba(0,0,0,0.02)',
                cursor: 'pointer'
              }}
              onClick={() => onReserve(cafe)}
            >
              {/* Cafe Image Placeholder */}
              <div style={{ 
                height: '200px', 
                background: 'var(--kindred-gradient)', 
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white'
              }}>
                <Coffee size={48} opacity={0.3} strokeWidth={1} />
                <div style={{ 
                  position: 'absolute', 
                  bottom: '1rem', 
                  right: '1rem', 
                  background: 'white', 
                  color: 'var(--kindred-purple)', 
                  padding: '0.4rem 0.8rem', 
                  borderRadius: '12px', 
                  fontWeight: '800', 
                  fontSize: '0.85rem',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}>
                  {cafe.discount_percent}% OFF
                </div>
              </div>

              <div style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.8rem' }}>
                  {cafe.vibe_tags?.map(tag => (
                    <span key={tag} style={{ 
                      fontSize: '0.7rem', 
                      fontWeight: '800', 
                      textTransform: 'uppercase', 
                      letterSpacing: '0.5px', 
                      padding: '0.3rem 0.6rem', 
                      background: '#f6f7f8', 
                      color: '#878a8c', 
                      borderRadius: '6px' 
                    }}>
                      {tag}
                    </span>
                  ))}
                </div>

                <h3 style={{ fontSize: '1.4rem', fontWeight: '800', marginBottom: '0.4rem', color: '#1c1c1c' }}>{cafe.name}</h3>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: '1.5', marginBottom: '1.2rem' }}>
                  {cafe.description}
                </p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f6f7f8', paddingTop: '1.2rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#878a8c', fontSize: '0.8rem', fontWeight: '600' }}>
                    <MapPin size={14} />
                    {cafe.location}
                  </div>
                  <div 
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '0.4rem', 
                      color: 'var(--kindred-purple)', 
                      fontSize: '0.9rem', 
                      fontWeight: '800' 
                    }}
                  >
                    Reserve <ArrowRight size={16} />
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
          
          {cafes.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '4rem', background: '#f6f7f8', borderRadius: '24px', border: '2px dashed #edeff1' }}>
              <Shield size={48} color="#878a8c" style={{ marginBottom: '1rem', opacity: 0.5 }} />
              <h4 style={{ color: '#1c1c1c', fontSize: '1.1rem', marginBottom: '0.5rem' }}>No Gateways in this Circle yet.</h4>
              <p style={{ color: '#878a8c', maxWidth: '300px', margin: '0 auto', fontSize: '0.9rem' }}>
                We're currently bridging partner cafes to this university. Check back soon for physical resonance.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default CafeDiscovery
