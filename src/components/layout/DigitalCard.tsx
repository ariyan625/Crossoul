import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { motion } from 'framer-motion'
import { Ticket, Clock, MapPin, Coffee, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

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

    if (!error && data) setCoupons(data as any[])
    setLoading(false)
  }

  if (loading) return (
    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-3)' }}>
      <div className="loading-spinner" style={{ margin: '0 auto 1rem' }} />
      <p style={{ fontSize: '0.85rem', fontWeight: '500' }}>Syncing cards…</p>
    </div>
  )

  return (
    <div style={{ padding: '0.25rem 0' }}>
      <h3 style={{ fontSize: '1.1rem', fontWeight: '700', letterSpacing: 'var(--tracking)', color: 'var(--text-1)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Ticket size={18} strokeWidth={2} />
        Bridge Cards
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {coupons.map((coupon, index) => (
          <motion.div
            key={coupon.code}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.07, duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            style={{
              background: 'var(--bg-3)',
              borderRadius: 'var(--r-xl)',
              border: '1px solid var(--sep-2)',
              overflow: 'hidden',
            }}
          >
            {/* Card header */}
            <div style={{ padding: '1.25rem 1.25rem 0.875rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <span style={{
                  fontSize: '0.62rem', fontWeight: '700', textTransform: 'uppercase',
                  letterSpacing: '0.06em', color: 'var(--text-3)',
                  display: 'block', marginBottom: '0.35rem',
                }}>
                  {coupon.reservations.cafes.discount_percent}% Discount
                </span>
                <h4 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-1)', letterSpacing: 'var(--tracking)', margin: 0 }}>
                  {coupon.reservations.cafes.name}
                </h4>
              </div>
              <div style={{
                width: 36, height: 36, background: 'var(--bg-4)',
                borderRadius: 'var(--r-sm)', display: 'flex',
                alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)', flexShrink: 0,
              }}>
                <Coffee size={18} strokeWidth={2} />
              </div>
            </div>

            {/* Meta */}
            <div style={{ padding: '0 1.25rem 0.875rem', display: 'flex', gap: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-3)', fontSize: '0.78rem', fontWeight: '500' }}>
                <Clock size={12} strokeWidth={2} />
                {new Date(coupon.reservations.scheduled_at).toLocaleDateString()}
              </div>
              {coupon.reservations.cafes.location && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-3)', fontSize: '0.78rem', fontWeight: '500' }}>
                  <MapPin size={12} strokeWidth={2} />
                  {coupon.reservations.cafes.location}
                </div>
              )}
            </div>

            {/* QR + Code strip */}
            <div style={{
              margin: '0 1.25rem 1.25rem',
              padding: '0.875rem 1rem',
              background: 'var(--bg-2)',
              borderRadius: 'var(--r-lg)',
              border: '1px dashed var(--sep)',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem',
            }}>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: '0.62rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-3)', marginBottom: '0.2rem' }}>Code</p>
                <p style={{ fontSize: '1rem', fontWeight: '700', letterSpacing: '0.06em', color: 'var(--text-1)', fontFamily: 'monospace' }}>{coupon.code}</p>
                {!coupon.is_redeemed && (
                  <p style={{ fontSize: '0.65rem', color: 'var(--text-3)', marginTop: '0.35rem', fontWeight: 500 }}>Show this QR to the cafe</p>
                )}
                {coupon.is_redeemed && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--text-3)', fontSize: '0.78rem', fontWeight: '600', marginTop: '0.35rem' }}>
                    <CheckCircle2 size={14} strokeWidth={2} /> Redeemed
                  </div>
                )}
              </div>
              {!coupon.is_redeemed && (
                <div style={{ background: '#fff', padding: 6, borderRadius: 8, flexShrink: 0 }}>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&margin=0&data=${encodeURIComponent(coupon.code)}`}
                    alt="QR"
                    width={84} height={84}
                    style={{ display: 'block' }}
                  />
                </div>
              )}
            </div>
          </motion.div>
        ))}

        {coupons.length === 0 && (
          <div style={{
            textAlign: 'center', padding: '3.5rem 2rem',
            background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
            border: '1px solid var(--sep-2)',
          }}>
            <Ticket size={28} strokeWidth={1} color="var(--text-4)" style={{ marginBottom: '0.875rem' }} />
            <h4 style={{ color: 'var(--text-1)', fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.35rem', letterSpacing: 'var(--tracking)' }}>No bridge cards yet</h4>
            <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', lineHeight: '1.6' }}>
              Reserve a spot at a partner cafe<br />to claim your first digital card.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default DigitalCard
