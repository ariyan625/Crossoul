import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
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
      Monday: "09:00 AM — 09:00 PM",
      Tuesday: "09:00 AM — 09:00 PM",
      Wednesday: "09:00 AM — 09:00 PM",
      Thursday: "09:00 AM — 09:00 PM",
      Friday: "09:00 AM — 09:00 PM",
      Saturday: "09:00 AM — 09:00 PM",
      Sunday: "09:00 AM — 09:00 PM"
    }
    // Only use initialHours if it has keys, otherwise use defaults
    return (initialHours && Object.keys(initialHours).length > 0) ? initialHours : defaults
  })
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async () => {
    setIsSaving(true)
    setError(null)
    
    const { error: updateError } = await supabase
      .from('cafes')
      .update({ operating_hours: hours })
      .eq('id', cafeId)

    if (!updateError) {
      onSuccess(hours)
    } else {
      console.error('Error saving timing:', updateError)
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
        style={{ background: 'white', width: '100%', maxWidth: '480px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
      >
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '900', letterSpacing: '-0.5px' }}>Edit Operating Hours</h3>
            <p style={{ color: '#878a8c', fontSize: '0.9rem', fontWeight: '600' }}>Define when your gateway is open.</p>
          </div>
          <button onClick={onClose} style={{ background: '#f6f7f8', border: 'none', padding: '0.6rem', borderRadius: '50%', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
          {Object.keys(hours).map(day => (
            <div key={day} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: '700', fontSize: '0.9rem', width: '100px' }}>{day}</span>
              <input 
                value={hours[day]}
                onChange={(e) => setHours({ ...hours, [day]: e.target.value })}
                style={{ flex: 1, padding: '0.8rem', borderRadius: '12px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '0.9rem', outline: 'none' }}
              />
            </div>
          ))}
        </div>

        {error && (
          <div style={{ color: '#ef4444', fontSize: '0.85rem', fontWeight: '600', textAlign: 'center', background: '#fef2f2', padding: '0.8rem', borderRadius: '12px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <button 
          onClick={handleSave}
          disabled={isSaving}
          style={{ 
            width: '100%', padding: '1.2rem', background: 'black', color: 'white', 
            border: 'none', borderRadius: '16px', fontWeight: '900', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.8rem',
            opacity: isSaving ? 0.6 : 1
          }}
        >
          {isSaving ? 'Saving Resonance...' : 'Save Timing'}
          <Save size={20} />
        </button>
      </motion.div>
    </div>
  )
}

export default TimingModal
