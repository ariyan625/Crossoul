import React, { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { motion } from 'framer-motion'
import { X, Save, AlertCircle } from 'lucide-react'

interface TimingModalProps {
  cafeId: string
  initialHours: any
  onClose: () => void
  onSuccess: (updatedHours: any) => void
}

const TimingModal: React.FC<TimingModalProps> = ({ cafeId, initialHours, onClose, onSuccess }) => {
  const [hours, setHours] = useState(() => {
    const defaults = {
      Monday: '09:00 AM — 09:00 PM',
      Tuesday: '09:00 AM — 09:00 PM',
      Wednesday: '09:00 AM — 09:00 PM',
      Thursday: '09:00 AM — 09:00 PM',
      Friday: '09:00 AM — 09:00 PM',
      Saturday: '09:00 AM — 09:00 PM',
      Sunday: '09:00 AM — 09:00 PM',
    }
    return (initialHours && Object.keys(initialHours).length > 0) ? initialHours : defaults
  })
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async () => {
    setIsSaving(true)
    setError(null)
    const { error: updateError } = await supabase.from('cafes').update({ operating_hours: hours }).eq('id', cafeId)
    if (!updateError) { onSuccess(hours) }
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
          width: '100%', maxWidth: 480,
          borderRadius: 'var(--r-xl)', padding: '2rem',
          boxShadow: 'var(--shadow-lg)',
          maxHeight: '90vh', overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)', marginBottom: '0.2rem' }}>
              Operating Hours
            </h3>
            <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', fontWeight: '500' }}>Set when your space is open.</p>
          </div>
          <button onClick={onClose} style={{
            background: 'var(--bg-3)', border: 'none', borderRadius: 'var(--r-sm)',
            width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: 'var(--text-2)', flexShrink: 0,
          }}>
            <X size={14} strokeWidth={2} />
          </button>
        </div>

        {/* Hours rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.5rem' }}>
          {Object.keys(hours).map(day => (
            <div key={day} style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
              <span style={{
                fontWeight: '600', fontSize: '0.78rem', color: 'var(--text-3)',
                width: 76, flexShrink: 0, textTransform: 'uppercase', letterSpacing: '0.04em',
              }}>{day.slice(0, 3)}</span>
              <input
                value={hours[day]}
                onChange={e => setHours({ ...hours, [day]: e.target.value })}
                style={{
                  flex: 1, padding: '0.6rem 0.75rem',
                  borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
                  background: 'var(--bg-3)', color: 'var(--text-1)',
                  fontSize: '0.85rem', outline: 'none',
                  fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
                  transition: 'border-color var(--t-fast)',
                }}
                onFocus={e => e.target.style.borderColor = 'var(--sep)'}
                onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
              />
            </div>
          ))}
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
          onClick={handleSave} disabled={isSaving}
          style={{
            width: '100%', padding: '0.875rem',
            background: isSaving ? 'var(--bg-4)' : 'var(--accent)',
            color: isSaving ? 'var(--text-3)' : 'var(--accent-fg)',
            border: 'none', borderRadius: 'var(--r-lg)',
            fontWeight: '600', cursor: isSaving ? 'default' : 'pointer',
            fontFamily: 'var(--font)', fontSize: '0.875rem', letterSpacing: 'var(--tracking)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
            opacity: isSaving ? 0.6 : 1, transition: 'background var(--t)',
          }}
        >
          <Save size={15} strokeWidth={2} />
          {isSaving ? 'Saving…' : 'Save Hours'}
        </button>
      </motion.div>
    </div>
  )
}

export default TimingModal
