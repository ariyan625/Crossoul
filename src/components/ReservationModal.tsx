import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Calendar, Clock, CheckCircle2, Ticket, ArrowRight, AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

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
    
    // 1. Create Reservation
    const { data: resData, error: resError } = await supabase
      .from('reservations')
      .insert({
        user_id: user.id,
        cafe_id: cafe.id,
        scheduled_at: scheduledAt.toISOString(),
        seats: seats
      })
      .select()
      .single()

    if (resError) {
      console.error('Reservation Error:', resError)
      setError(resError.message)
      setIsSubmitting(false)
      return
    }

    if (resData) {
      // 2. Generate Coupon Code
      const couponCode = `KINDRED-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
      const { error: coupError } = await supabase
        .from('coupons')
        .insert({
          user_id: user.id,
          cafe_id: cafe.id,
          reservation_id: resData.id,
          code: couponCode
        })

      if (coupError) {
        console.error('Coupon Error:', coupError)
        setError(coupError.message)
      } else {
        setStep(3)
        setTimeout(() => onSuccess(couponCode), 2000)
      }
    }
    setIsSubmitting(false)
  }

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
       right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.4)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '1rem'
    }}>
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        style={{
          background: 'white',
          width: '100%',
          maxWidth: '480px',
          borderRadius: '32px',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)'
        }}
      >
        <div style={{ padding: '2rem' }}>
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <div>
              <h3 style={{ fontSize: '1.5rem', fontWeight: '900', letterSpacing: '-1px' }}>Circle Reservation</h3>
              <p style={{ color: '#878a8c', fontSize: '0.9rem', fontWeight: '600' }}>{cafe.name}</p>
            </div>
            <button onClick={onClose} style={{ background: '#f6f7f8', border: 'none', padding: '0.5rem', borderRadius: '50%', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          </header>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '800', textTransform: 'uppercase', color: '#878a8c', marginBottom: '0.8rem' }}>Select Date</label>
                      <div style={{ position: 'relative' }}>
                        <Calendar size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--kindred-purple)' }} />
                        <input 
                          type="date" 
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          style={{ width: '100%', padding: '1rem 1rem 1rem 3rem', borderRadius: '16px', border: '1px solid #edeff1', fontSize: '1rem', outline: 'none' }} 
                        />
                      </div>
                    </div>
                    
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '800', textTransform: 'uppercase', color: '#878a8c', marginBottom: '0.8rem' }}>Pick Time</label>
                      <div style={{ position: 'relative' }}>
                        <Clock size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--kindred-purple)' }} />
                        <input 
                          type="time" 
                          value={time}
                          onChange={(e) => setTime(e.target.value)}
                          style={{ width: '100%', padding: '1rem 1rem 1rem 3rem', borderRadius: '16px', border: '1px solid #edeff1', fontSize: '1rem', outline: 'none' }} 
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '800', textTransform: 'uppercase', color: '#878a8c', marginBottom: '0.8rem' }}>How many seats?</label>
                    <div style={{ display: 'flex', gap: '0.8rem' }}>
                      {[1, 2, 3, 4].map(num => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setSeats(num)}
                          style={{
                            flex: 1,
                            padding: '1rem',
                            borderRadius: '12px',
                            border: seats === num ? '2px solid var(--kindred-purple)' : '1px solid #edeff1',
                            background: seats === num ? 'rgba(123, 45, 142, 0.05)' : '#f6f7f8',
                            color: seats === num ? 'var(--kindred-purple)' : '#1c1c1c',
                            fontWeight: '800',
                            cursor: 'pointer',
                            transition: 'all 0.2s'
                          }}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button 
                    disabled={!date || !time}
                    onClick={() => setStep(2)}
                    style={{ 
                      marginTop: '1rem', 
                      padding: '1.2rem', 
                      background: 'black', 
                      color: 'white', 
                      border: 'none', 
                      borderRadius: '16px', 
                      fontWeight: '800', 
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.8rem',
                      opacity: (!date || !time) ? 0.5 : 1
                    }}
                  >
                    Next Step <ArrowRight size={20} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                  <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(123, 45, 142, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: 'var(--kindred-purple)' }}>
                    <Ticket size={32} />
                  </div>
                  <h4 style={{ fontSize: '1.2rem', fontWeight: '800', marginBottom: '0.5rem' }}>Claim Kindred Discount</h4>
                  <p style={{ color: '#878a8c', fontSize: '0.9rem', marginBottom: '2rem' }}>
                    By reserving **{seats} seat{seats > 1 ? 's' : ''}**, you'll unlock a digital coupon for **{cafe.discount_percent}% off** your order.
                  </p>
                  
                  {error && (
                    <div style={{ color: '#ef4444', fontSize: '0.85rem', fontWeight: '600', textAlign: 'center', background: '#fef2f2', padding: '0.8rem', borderRadius: '12px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                      <AlertCircle size={16} />
                      {error}
                    </div>
                  )}

                  <button 
                    disabled={isSubmitting}
                    onClick={handleConfirm}
                    style={{ 
                      width: '100%', 
                      padding: '1.2rem', 
                      background: 'var(--kindred-gradient)', 
                      color: 'white', 
                      border: 'none', 
                      borderRadius: '16px', 
                      fontWeight: '800', 
                      cursor: 'pointer',
                      boxShadow: '0 10px 20px rgba(123, 45, 142, 0.2)',
                      opacity: isSubmitting ? 0.7 : 1
                    }}
                  >
                    {isSubmitting ? 'Securing Spot...' : 'Confirm & Claim Coupon'}
                  </button>
                  
                  <button onClick={() => setStep(1)} style={{ marginTop: '1rem', background: 'none', border: 'none', color: '#878a8c', fontWeight: '700', cursor: 'pointer' }}>
                    Go Back
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                style={{ textAlign: 'center', padding: '2rem 0' }}
              >
                <div style={{ color: '#22c55e', marginBottom: '1.5rem' }}>
                  <CheckCircle2 size={64} style={{ margin: '0 auto' }} />
                </div>
                <h4 style={{ fontSize: '1.5rem', fontWeight: '900', marginBottom: '0.5rem' }}>Reservation Secured!</h4>
                <p style={{ color: '#878a8c', fontWeight: '600' }}>Your digital bridge card is now active.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  )
}

export default ReservationModal
