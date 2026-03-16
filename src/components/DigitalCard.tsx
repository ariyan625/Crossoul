import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { motion } from 'framer-motion'
import { Ticket, Clock, MapPin, Coffee, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface Coupon {
  code: string
  is_redeemed: boolean
  created_at: string
  reservations: {
    scheduled_at: string
    cafes: {
      name: string
      location: string
      discount_percent: number
    }
  }
}

const DigitalCard: React.FC = () => {
  const { user } = useAuth()
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user) fetchCoupons()
  }, [user])

  const fetchCoupons = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('coupons')
      .select(`
        code,
        is_redeemed,
        created_at,
        reservations (
          scheduled_at,
          cafes (
            name,
            location,
            discount_percent
          )
        )
      `)
      .eq('user_id', user?.id)
      .order('created_at', { ascending: false })

    if (!error && data) {
      setCoupons(data as any[])
    }
    setLoading(false)
  }

  if (loading) return <div style={{ textAlign: 'center', padding: '2rem', color: '#878a8c' }}>Syncing digital artifacts...</div>

  return (
    <div style={{ padding: '1rem 0' }}>
      <h3 style={{ fontSize: '1.25rem', fontWeight: '900', letterSpacing: '-0.5px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Ticket size={24} color="var(--kindred-purple)" />
        Digital Bridge Cards
      </h3>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {coupons.map((coupon, index) => (
          <motion.div
            key={coupon.code}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            style={{
              background: 'rgba(255, 255, 255, 0.7)',
              backdropFilter: 'blur(20px)',
              borderRadius: '24px',
              border: '1px solid rgba(123, 45, 142, 0.1)',
              padding: '1.5rem',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 15px 35px rgba(123, 45, 142, 0.05)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            {/* Holographic accent */}
            <div style={{ 
              position: 'absolute', 
              top: '-20%', 
              right: '-10%', 
              width: '100px', 
              height: '100px', 
              background: 'var(--kindred-gradient)', 
              borderRadius: '50%', 
              filter: 'blur(40px)', 
              opacity: 0.15 
            }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative', zIndex: 1 }}>
              <div>
                <span style={{ 
                  fontSize: '0.7rem', 
                  fontWeight: '800', 
                  color: 'var(--kindred-purple)', 
                  textTransform: 'uppercase', 
                  letterSpacing: '1px',
                  background: 'rgba(123, 45, 142, 0.05)',
                  padding: '0.2rem 0.5rem',
                  borderRadius: '4px'
                }}>
                  {coupon.reservations.cafes.discount_percent}% KINDRED DISCOUNT
                </span>
                <h4 style={{ fontSize: '1.2rem', fontWeight: '800', marginTop: '0.5rem' }}>{coupon.reservations.cafes.name}</h4>
              </div>
              <div style={{ 
                width: '40px', 
                height: '40px', 
                background: 'white', 
                borderRadius: '12px', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                boxShadow: '0 4px 10px rgba(0,0,0,0.05)'
              }}>
                <Coffee size={20} color="var(--kindred-purple)" />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1.5rem', color: '#666', fontSize: '0.85rem', fontWeight: '600' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Clock size={14} />
                {new Date(coupon.reservations.scheduled_at).toLocaleDateString()}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <MapPin size={14} />
                {coupon.reservations.cafes.location}
              </div>
            </div>

            <div style={{ 
              marginTop: '0.5rem', 
              padding: '1rem', 
              background: 'white', 
              borderRadius: '16px', 
              border: '1px dashed #edeff1',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <p style={{ fontSize: '0.7rem', color: '#878a8c', fontWeight: '800', marginBottom: '0.2rem' }}>UTILITY CODE</p>
                <p style={{ fontSize: '1.1rem', fontWeight: '900', letterSpacing: '1px', color: '#1c1c1c' }}>{coupon.code}</p>
              </div>
              {coupon.is_redeemed ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#22c55e', fontSize: '0.8rem', fontWeight: '700' }}>
                  <CheckCircle2 size={16} /> Redeemed
                </div>
              ) : (
                <div style={{ color: '#878a8c', fontSize: '0.75rem', fontWeight: '700' }}>Ready for Pulse</div>
              )}
            </div>
          </motion.div>
        ))}

        {coupons.length === 0 && (
          <div style={{ textAlign: 'center', padding: '3rem', background: '#f6f7f8', borderRadius: '24px', color: '#878a8c' }}>
            <p style={{ fontSize: '0.9rem', fontWeight: '600' }}>No active digital cards. <br/> Visit the Physical Bridge to claim your first pulse.</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default DigitalCard
