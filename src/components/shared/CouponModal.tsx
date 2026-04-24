import React, { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { motion } from 'framer-motion'
import { X, Zap, AlertCircle } from 'lucide-react'

interface CouponModalProps {
  cafeId: string
  currentDiscount: number
  onClose: () => void
  onSuccess: (updatedDiscount: number) => void
}

const CouponModal: React.FC<CouponModalProps> = ({ cafeId, currentDiscount, onClose, onSuccess }) => {
  const [discount, setDiscount] = useState(currentDiscount)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handlePulse = async () => {
    setIsSaving(true)
    setError(null)
    const { error: updateError } = await supabase.from('cafes').update({ discount_percent: discount }).eq('id', cafeId)
    if (!updateError) { onSuccess(discount) }
    else { setError(updateError.message) }
    setIsSaving(false)
  }

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '1rem',
    }}>
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
        style={{
          background: 'var(--glass-modal)',
          backdropFilter: 'blur(30px) saturate(180%)',
          WebkitBackdropFilter: 'blur(30px) saturate(180%)',
          border: '1px solid var(--glass-border)',
          width: '100%', maxWidth: 420,
          borderRadius: 'var(--r-xl)', padding: '2rem',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)', marginBottom: '0.2rem' }}>
              Update Discount
            </h3>
            <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', fontWeight: '500' }}>Set the reward for student visits.</p>
          </div>
          <button onClick={onClose} style={{
            background: 'var(--bg-3)', border: 'none', borderRadius: 'var(--r-sm)',
            width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: 'var(--text-2)', flexShrink: 0,
          }}>
            <X size={14} strokeWidth={2} />
          </button>
        </div>

        {/* Discount display */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div style={{
            fontSize: '3.5rem', fontWeight: '700', letterSpacing: 'var(--tracking-tighter)',
            color: 'var(--text-1)', marginBottom: '1.25rem', fontFamily: 'var(--font)',
          }}>
            {discount}<span style={{ fontSize: '1.5rem', fontWeight: '500', color: 'var(--text-2)' }}>%</span>
          </div>
          <input
            type="range" min="5" max="50" step="5" value={discount}
            onChange={e => setDiscount(parseInt(e.target.value))}
            style={{ width: '100%', cursor: 'pointer', accentColor: 'var(--text-1)' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-3)', marginTop: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            <span>5%</span>
            <span>50%</span>
          </div>
        </div>

        {/* Info row */}
        <div style={{
          display: 'flex', gap: '0.875rem', alignItems: 'center',
          background: 'var(--bg-3)', padding: '0.875rem', borderRadius: 'var(--r-lg)',
          border: '1px solid var(--sep-2)', marginBottom: '1.5rem',
        }}>
          <div style={{
            width: 32, height: 32, borderRadius: 'var(--r-sm)', background: 'var(--bg-4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)', flexShrink: 0,
          }}>
            <Zap size={16} strokeWidth={2} />
          </div>
          <p style={{ fontSize: '0.82rem', fontWeight: '500', color: 'var(--text-2)', lineHeight: '1.5' }}>
            Updates instantly for all students in the discovery view.
          </p>
        </div>

        {error && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            color: 'var(--text-1)', fontSize: '0.82rem', fontWeight: '500',
            background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
            padding: '0.75rem', borderRadius: 'var(--r-lg)', marginBottom: '1rem',
          }}>
            <AlertCircle size={14} strokeWidth={2} /> {error}
          </div>
        )}

        <button
          onClick={handlePulse} disabled={isSaving}
          style={{
            width: '100%', padding: '0.875rem',
            background: isSaving ? 'var(--bg-4)' : 'var(--accent)',
            color: isSaving ? 'var(--text-3)' : 'var(--accent-fg)',
            border: 'none', borderRadius: 'var(--r-lg)',
            fontWeight: '600', cursor: isSaving ? 'default' : 'pointer',
            fontFamily: 'var(--font)', fontSize: '0.875rem', letterSpacing: 'var(--tracking)',
            opacity: isSaving ? 0.6 : 1, transition: 'background var(--t)',
          }}
        >
          {isSaving ? 'Updating…' : 'Apply Discount'}
        </button>
      </motion.div>
    </div>
  )
}

export default CouponModal
