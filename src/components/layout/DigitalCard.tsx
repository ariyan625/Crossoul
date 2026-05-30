import React, { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { motion } from 'framer-motion'
import { Ticket, Clock, MapPin, Coffee, CheckCircle2, Percent } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

interface Coupon {
  code: string
  is_redeemed: boolean
  created_at: string
  expires_at: string | null
  item_name: string | null
  discount_percent: number | null
  cafe: { name: string | null; location: string | null; discount_percent: number | null } | null
}

const DigitalCard: React.FC = () => {
  const { user } = useAuth()
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { if (user) fetchCoupons() }, [user])

  const fetchCoupons = async () => {
    setLoading(true)
    // Full shape needs migration 037/038 (item_name, discount_percent, expires_at).
    // If those columns aren't there yet, the whole select 400s — so fall back to a
    // base shape that always exists, otherwise we'd silently hide ALL coupons.
    const FULL = `code, is_redeemed, created_at, expires_at, item_name, discount_percent,
        cafe:cafes!cafe_id ( name, location, discount_percent )`
    const BASE = `code, is_redeemed, created_at,
        cafe:cafes!cafe_id ( name, location, discount_percent )`
    const q = (cols: string) => supabase.from('coupons').select(cols).eq('user_id', user?.id).order('created_at', { ascending: false })
    let { data, error } = await q(FULL)
    if (error) { ({ data, error } = await q(BASE)) }
    if (!error && data) setCoupons(data as any[])
    setLoading(false)
  }

  const now = Date.now()
  const view = coupons.map(c => {
    const expired = !!c.expires_at && new Date(c.expires_at).getTime() < now
    const active = !c.is_redeemed && !expired
    const pct = (c.discount_percent && c.discount_percent > 0) ? c.discount_percent : (c.cafe?.discount_percent ?? 0)
    const hoursLeft = c.expires_at ? Math.max(0, Math.round((new Date(c.expires_at).getTime() - now) / 3600000)) : null
    const isItem = !!c.item_name
    return { c, expired, active, pct, hoursLeft, isItem, title: c.item_name || c.cafe?.name || 'Cafe deal', sub: isItem ? (c.cafe?.name ?? '') : (c.cafe?.location ?? '') }
  }).sort((a, b) => Number(b.active) - Number(a.active))

  if (loading) return (
    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-3)' }}>
      <div className="loading-spinner" style={{ margin: '0 auto 1rem' }} />
      <p style={{ fontSize: '0.85rem', fontWeight: '500' }}>Loading deals…</p>
    </div>
  )

  return (
    <div style={{ padding: '0.25rem 0' }}>
      <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-1)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Ticket size={18} strokeWidth={2} /> My Deals
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {view.map(({ c, expired, active, pct, hoursLeft, isItem, title, sub }, index) => (
          <motion.div
            key={c.code}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.06, duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            style={{ background: 'var(--bg-3)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', overflow: 'hidden', opacity: active ? 1 : 0.6 }}
          >
            <div style={{ padding: '1.25rem 1.25rem 0.875rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: '0.35rem' }}>
                  <span style={{ fontSize: '0.56rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: isItem ? '#16a34a' : 'var(--text-2)', background: isItem ? 'rgba(34,197,94,0.12)' : 'var(--bg-2)', border: `1px solid ${isItem ? 'rgba(34,197,94,0.3)' : 'var(--sep-2)'}`, padding: '2px 6px', borderRadius: 5 }}>{isItem ? 'Item deal' : 'Booking'}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#16a34a' }}>
                    <Percent size={10} strokeWidth={2.6} /> {pct}% off{isItem ? '' : ' bill'}
                  </span>
                </div>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-1)', margin: 0 }}>{title}</h4>
                {sub && <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', margin: '0.15rem 0 0', display: 'inline-flex', alignItems: 'center', gap: 4 }}><MapPin size={11} /> {sub}</p>}
              </div>
              <div style={{ width: 36, height: 36, background: 'var(--bg-4)', borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)', flexShrink: 0 }}>
                <Coffee size={18} strokeWidth={2} />
              </div>
            </div>

            <div style={{ margin: '0 1.25rem 1.25rem', padding: '0.875rem 1rem', background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px dashed var(--sep)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-3)', marginBottom: '0.2rem' }}>Code</p>
                <p style={{ fontSize: '1rem', fontWeight: 700, letterSpacing: '0.06em', color: 'var(--text-1)', fontFamily: 'monospace', margin: 0 }}>{c.code}</p>
                {active && <p style={{ fontSize: '0.65rem', color: 'var(--text-3)', marginTop: '0.35rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={11} /> {hoursLeft != null ? `${hoursLeft}h left · show QR at counter` : 'Show QR at counter'}</p>}
                {c.is_redeemed && <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--text-3)', fontSize: '0.78rem', fontWeight: 600, marginTop: '0.35rem' }}><CheckCircle2 size={14} /> Redeemed</div>}
                {!c.is_redeemed && expired && <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-4)', marginTop: '0.35rem' }}>Expired</div>}
              </div>
              {active && (
                <div style={{ background: '#fff', padding: 6, borderRadius: 8, flexShrink: 0 }}>
                  <img src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&margin=0&data=${encodeURIComponent(c.code)}`} alt="QR" width={84} height={84} style={{ display: 'block' }} />
                </div>
              )}
            </div>
          </motion.div>
        ))}

        {view.length === 0 && (
          <div style={{ textAlign: 'center', padding: '3.5rem 2rem', background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)' }}>
            <Ticket size={28} strokeWidth={1} color="var(--text-4)" style={{ marginBottom: '0.875rem' }} />
            <h4 style={{ color: 'var(--text-1)', fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.35rem' }}>No deals yet</h4>
            <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', lineHeight: 1.6 }}>
              Claim a discounted item from a cafe's menu<br />to see your deal here.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default DigitalCard
