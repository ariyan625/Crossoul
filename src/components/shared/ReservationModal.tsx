import React, { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Calendar, Clock, CheckCircle2, Ticket, ArrowRight, AlertCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

interface Cafe {
  id: string
  name: string
  discount_percent: number
}

interface ReservationModalProps {
  cafe: Cafe
  onClose: () => void
  onSuccess: (code: string) => void
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '0.75rem 0.875rem 0.75rem 2.75rem',
  borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
  background: 'var(--bg-3)', color: 'var(--text-1)',
  fontSize: '0.9rem', outline: 'none', fontFamily: 'var(--font)',
  letterSpacing: 'var(--tracking)', colorScheme: 'dark',
  transition: 'border-color var(--t-fast)',
}

const ReservationModal: React.FC<ReservationModalProps> = ({ cafe, onClose, onSuccess }) => {
  const { user } = useAuth()
  const [step, setStep] = useState(1)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [seats, setSeats] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleConfirm = async () => {
    if (!user || !date || !time) return
    setIsSubmitting(true)
    setError(null)
    const scheduledAt = new Date(`${date}T${time}`)

    const { data: resData, error: resError } = await supabase
      .rpc('create_reservation_atomic', {
        p_user_id:      user.id,
        p_cafe_id:      cafe.id,
        p_scheduled_at: scheduledAt.toISOString(),
        p_seats:        seats,
      })

    if (resError) {
      setError(
        resError.message.startsWith('SLOT_FULL')
          ? 'That time slot is fully booked. Please pick another.'
          : resError.message
      )
      setIsSubmitting(false)
      return
    }

    if (resData) {
      const couponCode = `CROSSOUL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
      const { error: coupError } = await supabase.from('coupons').insert({
        user_id: user.id, cafe_id: cafe.id,
        reservation_id: resData.id, code: couponCode,
      })
      if (coupError) { setError(coupError.message) }
      else { setStep(3); setTimeout(() => onSuccess(couponCode), 2000) }
    }
    setIsSubmitting(false)
  }

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem',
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
          borderRadius: 'var(--r-xl)',
          overflow: 'hidden',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ padding: '2rem' }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
            <div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)', marginBottom: '0.2rem' }}>
                Reserve a Spot
              </h3>
              <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', fontWeight: '500' }}>{cafe.name}</p>
            </div>
            <button onClick={onClose} style={{
              background: 'var(--bg-3)', border: 'none', borderRadius: 'var(--r-sm)',
              width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: 'var(--text-2)', flexShrink: 0,
            }}>
              <X size={14} strokeWidth={2} />
            </button>
          </div>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="step1" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div style={{ display: 'flex', gap: '0.875rem' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-3)', marginBottom: '0.4rem' }}>Date</label>
                      <div style={{ position: 'relative' }}>
                        <Calendar size={15} strokeWidth={2} style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', pointerEvents: 'none' }} />
                        <input type="date" value={date} onChange={e => setDate(e.target.value)} style={inputStyle}
                          onFocus={e => e.target.style.borderColor = 'var(--sep)'}
                          onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
                        />
                      </div>
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-3)', marginBottom: '0.4rem' }}>Time</label>
                      <div style={{ position: 'relative' }}>
                        <Clock size={15} strokeWidth={2} style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', pointerEvents: 'none' }} />
                        <input type="time" value={time} onChange={e => setTime(e.target.value)} style={inputStyle}
                          onFocus={e => e.target.style.borderColor = 'var(--sep)'}
                          onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-3)', marginBottom: '0.4rem' }}>Seats</label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      {[1, 2, 3, 4].map(num => (
                        <button key={num} type="button" onClick={() => setSeats(num)} style={{
                          flex: 1, padding: '0.75rem',
                          borderRadius: 'var(--r-lg)',
                          border: seats === num ? '1px solid var(--sep)' : '1px solid var(--sep-2)',
                          background: seats === num ? 'var(--accent-2)' : 'var(--bg-3)',
                          color: seats === num ? 'var(--text-1)' : 'var(--text-3)',
                          fontWeight: seats === num ? '700' : '500',
                          cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.9rem',
                          transition: 'all var(--t-fast)',
                        }}>
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    disabled={!date || !time} onClick={() => setStep(2)}
                    style={{
                      marginTop: '0.5rem', padding: '0.875rem 1.25rem',
                      background: (!date || !time) ? 'var(--bg-4)' : 'var(--accent)',
                      color: (!date || !time) ? 'var(--text-3)' : 'var(--accent-fg)',
                      border: 'none', borderRadius: 'var(--r-lg)',
                      fontWeight: '600', cursor: (!date || !time) ? 'default' : 'pointer',
                      fontFamily: 'var(--font)', fontSize: '0.875rem', letterSpacing: 'var(--tracking)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                      opacity: (!date || !time) ? 0.5 : 1,
                      transition: 'background var(--t), color var(--t)',
                    }}
                  >
                    Continue <ArrowRight size={15} strokeWidth={2} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="step2" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }}>
                <div style={{ textAlign: 'center', padding: '0.5rem 0 1rem' }}>
                  <div style={{
                    width: 56, height: 56, borderRadius: 'var(--r-lg)',
                    background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    margin: '0 auto 1.25rem', color: 'var(--text-1)',
                  }}>
                    <Ticket size={26} strokeWidth={2} />
                  </div>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking-tight)' }}>
                    Claim {cafe.discount_percent}% Off
                  </h4>
                  <p style={{ color: 'var(--text-3)', fontSize: '0.85rem', marginBottom: '2rem', lineHeight: '1.6' }}>
                    Reserving {seats} seat{seats > 1 ? 's' : ''} unlocks a digital coupon for your visit.
                  </p>

                  {error && (
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                      color: 'var(--text-1)', fontSize: '0.82rem', fontWeight: '500',
                      background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
                      padding: '0.75rem', borderRadius: 'var(--r-lg)', marginBottom: '1.25rem',
                    }}>
                      <AlertCircle size={14} strokeWidth={2} />
                      {error}
                    </div>
                  )}

                  <button
                    disabled={isSubmitting} onClick={handleConfirm}
                    style={{
                      width: '100%', padding: '0.875rem',
                      background: isSubmitting ? 'var(--bg-4)' : 'var(--accent)',
                      color: isSubmitting ? 'var(--text-3)' : 'var(--accent-fg)',
                      border: 'none', borderRadius: 'var(--r-lg)',
                      fontWeight: '600', cursor: isSubmitting ? 'default' : 'pointer',
                      fontFamily: 'var(--font)', fontSize: '0.875rem', letterSpacing: 'var(--tracking)',
                      opacity: isSubmitting ? 0.7 : 1, transition: 'background var(--t)',
                    }}
                  >
                    {isSubmitting ? 'Securing…' : 'Confirm & Claim Card'}
                  </button>

                  <button onClick={() => setStep(1)} style={{
                    marginTop: '0.75rem', background: 'none', border: 'none',
                    color: 'var(--text-3)', fontWeight: '500', cursor: 'pointer',
                    fontFamily: 'var(--font)', fontSize: '0.82rem',
                  }}>
                    Go back
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="step3" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.22 }}
                style={{ textAlign: 'center', padding: '1.5rem 0 0.5rem' }}
              >
                <div style={{ color: 'var(--text-1)', marginBottom: '1.25rem' }}>
                  <CheckCircle2 size={56} strokeWidth={1.5} style={{ margin: '0 auto' }} />
                </div>
                <h4 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '0.4rem', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)' }}>
                  Reservation Confirmed
                </h4>
                <p style={{ color: 'var(--text-3)', fontSize: '0.85rem', fontWeight: '500' }}>Your bridge card is now active.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  )
}

export default ReservationModal
