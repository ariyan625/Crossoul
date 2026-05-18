import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Star, X, Coffee } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'

interface Props {
  cafe: { id: string; name: string; cover_url?: string | null; image_url?: string | null }
  onClose: () => void
}

const RatingPromptModal: React.FC<Props> = ({ cafe, onClose }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [stars, setStars] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!user || stars < 1) return
    setSaving(true)
    const { error } = await supabase
      .from('cafe_ratings')
      .upsert(
        { cafe_id: cafe.id, user_id: user.id, stars, comment: comment.trim() || null },
        { onConflict: 'cafe_id,user_id' },
      )
    setSaving(false)
    if (error) { showToast('Could not save rating', 'error'); return }
    showToast('Thanks for the rating', 'success')
    onClose()
  }

  const skip = () => onClose()
  const hero = cafe.cover_url || cafe.image_url

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 1100,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
        }}
      >
        <motion.div
          onClick={e => e.stopPropagation()}
          initial={{ scale: 0.94, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0, y: 12 }}
          transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
          style={{
            background: 'var(--bg-1)', borderRadius: 'var(--r-xl)',
            width: '100%', maxWidth: 380, overflow: 'hidden',
            border: '1px solid var(--sep-2)', boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div style={{
            position: 'relative', height: 120, background: 'var(--bg-3)',
          }}>
            {hero
              ? <img src={hero} alt={cafe.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Coffee size={28} color="var(--text-4)" /></div>}
            <button onClick={onClose} style={{
              position: 'absolute', top: 10, right: 10,
              width: 30, height: 30, borderRadius: '50%',
              background: 'rgba(0,0,0,0.55)', border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
            }}><X size={15} strokeWidth={2.4} /></button>
          </div>

          <div style={{ padding: '1.25rem' }}>
            <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.05em', margin: 0 }}>
              YOUR VISIT
            </p>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-1)', margin: '0.2rem 0 0.2rem' }}>
              How was {cafe.name}?
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-3)', margin: '0 0 1.1rem' }}>
              Helps other students decide where to study.
            </p>

            {/* Star row */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: '1rem' }}>
              {[1, 2, 3, 4, 5].map(n => {
                const lit = n <= (hover || stars)
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setStars(n)}
                    onMouseEnter={() => setHover(n)}
                    onMouseLeave={() => setHover(0)}
                    aria-label={`${n} star${n > 1 ? 's' : ''}`}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      padding: '0.35rem', transition: 'transform 0.12s',
                      transform: lit ? 'scale(1.05)' : 'scale(1)',
                    }}
                  >
                    <Star
                      size={36}
                      strokeWidth={1.8}
                      color={lit ? '#F59E0B' : 'var(--text-4)'}
                      fill={lit ? '#F59E0B' : 'none'}
                    />
                  </button>
                )
              })}
            </div>

            <textarea
              value={comment}
              onChange={e => setComment(e.target.value.slice(0, 500))}
              placeholder={stars >= 4 ? "Anything you loved? (optional)" : stars > 0 ? "What could be better? (optional)" : "Tap a star to rate"}
              disabled={stars < 1}
              style={{
                width: '100%', minHeight: 64, padding: '0.7rem 0.85rem',
                borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
                background: stars < 1 ? 'var(--bg-3)' : 'var(--bg-2)',
                color: 'var(--text-1)', fontFamily: 'var(--font)',
                fontSize: '0.88rem', resize: 'none', outline: 'none',
                boxSizing: 'border-box', opacity: stars < 1 ? 0.6 : 1,
              }}
            />

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.875rem' }}>
              <button
                onClick={skip}
                style={{
                  flex: 1, padding: '0.7rem',
                  background: 'transparent', border: '1px solid var(--sep-2)',
                  borderRadius: 'var(--r-lg)', color: 'var(--text-2)',
                  fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.88rem',
                }}
              >Skip</button>
              <button
                onClick={submit}
                disabled={stars < 1 || saving}
                style={{
                  flex: 1.4, padding: '0.7rem',
                  background: stars >= 1 ? 'var(--text-1)' : 'var(--bg-3)',
                  color: stars >= 1 ? 'var(--bg-1)' : 'var(--text-3)',
                  border: 'none', borderRadius: 'var(--r-lg)',
                  fontWeight: 800, cursor: stars >= 1 && !saving ? 'pointer' : 'default',
                  fontFamily: 'var(--font)', fontSize: '0.88rem',
                  opacity: saving ? 0.7 : 1,
                }}
              >{saving ? 'Saving…' : 'Submit'}</button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

export default RatingPromptModal
