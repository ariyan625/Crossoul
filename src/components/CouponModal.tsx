import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { motion } from 'framer-motion'
import { X, Zap, Sparkles, AlertCircle } from 'lucide-react'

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

    const { error: updateError } = await supabase
      .from('cafes')
      .update({ discount_percent: discount })
      .eq('id', cafeId)

    if (!updateError) {
      onSuccess(discount)
    } else {
      console.error('Error pulsing reward:', updateError)
      setError(updateError.message)
    }
    setIsSaving(false)
  }

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '1rem'
    }}>
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        style={{ background: 'white', width: '100%', maxWidth: '420px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
      >
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '900', letterSpacing: '-0.5px' }}>Pulse New Coupon</h3>
            <p style={{ color: '#878a8c', fontSize: '0.9rem', fontWeight: '600' }}>Update the Kindred reward.</p>
          </div>
          <button onClick={onClose} style={{ background: '#f6f7f8', border: 'none', padding: '0.6rem', borderRadius: '50%', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </header>

        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{ fontSize: '4rem', fontWeight: '900', color: 'var(--kindred-purple)', marginBottom: '1rem' }}>{discount}%</div>
          <input 
            type="range"
            min="5"
            max="50"
            step="5"
            value={discount}
            onChange={(e) => setDiscount(parseInt(e.target.value))}
            style={{ width: '100%', cursor: 'pointer', accentColor: 'var(--kindred-purple)' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: '800', color: '#878a8c', marginTop: '0.5rem' }}>
            <span>MIN (5%)</span>
            <span>MAX (50%)</span>
          </div>
        </div>

        {error && (
          <div style={{ color: '#ef4444', fontSize: '0.85rem', fontWeight: '600', textAlign: 'center', background: '#fef2f2', padding: '0.8rem', borderRadius: '12px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <div style={{ background: '#f8fafc', padding: '1.2rem', borderRadius: '16px', marginBottom: '2rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#22c55e' }}>
            <Zap size={20} />
          </div>
          <p style={{ fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>This will instantly update for all students in the Discovery view.</p>
        </div>

        <button 
          onClick={handlePulse}
          disabled={isSaving}
          style={{ 
            width: '100%', padding: '1.2rem', background: 'var(--kindred-gradient)', color: 'white', 
            border: 'none', borderRadius: '16px', fontWeight: '900', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.8rem',
            opacity: isSaving ? 0.6 : 1,
            boxShadow: '0 10px 20px rgba(123, 45, 142, 0.2)'
          }}
        >
          {isSaving ? 'Pulsing...' : 'Pulse Reward Update'}
          <Sparkles size={20} />
        </button>
      </motion.div>
    </div>
  )
}

export default CouponModal
