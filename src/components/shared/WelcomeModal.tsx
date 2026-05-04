import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, Search, Feather, Coffee } from 'lucide-react'

const SEEN_KEY = 'cx:welcome-seen'

const STEPS = [
  { icon: <Search size={16} strokeWidth={2} />, label: 'Find your circle', desc: 'Search for your campus or uni community.' },
  { icon: <Feather size={16} strokeWidth={2} />, label: 'Share a thought', desc: 'Post publicly or anonymously — your call.' },
  { icon: <Coffee size={16} strokeWidth={2} />, label: 'Meet somewhere real', desc: 'Bridge the chat into a cafe or campus spot.' },
]

interface Props {
  onFindCircle: () => void
}

const WelcomeModal: React.FC<Props> = ({ onFindCircle }) => {
  const [visible, setVisible] = useState(() => !localStorage.getItem(SEEN_KEY))

  const dismiss = () => {
    localStorage.setItem(SEEN_KEY, '1')
    setVisible(false)
  }

  const handleCTA = () => {
    dismiss()
    onFindCircle()
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={dismiss}
          style={{
            position: 'fixed', inset: 0, zIndex: 500,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '1.5rem',
            background: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ duration: 0.26, ease: [0.4, 0, 0.2, 1] }}
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%', maxWidth: 380,
              background: 'var(--glass-modal)',
              backdropFilter: 'blur(40px)',
              WebkitBackdropFilter: 'blur(40px)',
              border: '1px solid var(--sep-2)',
              borderRadius: 'var(--r-xl)',
              padding: '2rem 1.75rem',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.6rem' }}>
                Welcome
              </p>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: 'var(--tracking-tighter)', color: 'var(--text-1)', marginBottom: '0.5rem' }}>
                CROSSOUL
              </h2>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-3)', lineHeight: 1.55 }}>
                Your campus-to-cafe social network. Three steps to get started.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.75rem' }}>
              {STEPS.map((step, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.875rem' }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 'var(--r-lg)',
                    background: 'var(--accent-2)', border: '1px solid var(--sep-2)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--accent)', flexShrink: 0,
                  }}>
                    {step.icon}
                  </div>
                  <div style={{ paddingTop: '0.1rem' }}>
                    <p style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-1)', marginBottom: '0.1rem' }}>{step.label}</p>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', lineHeight: 1.45 }}>{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={handleCTA}
              style={{
                width: '100%', padding: '0.875rem',
                borderRadius: 'var(--r-lg)', border: 'none',
                background: 'var(--accent)', color: 'var(--accent-fg)',
                fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer',
                fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
              }}
            >
              Find My Campus Circle <ArrowRight size={17} strokeWidth={2.5} />
            </button>

            <button
              onClick={dismiss}
              style={{
                width: '100%', marginTop: '0.625rem', padding: '0.6rem',
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--text-3)', fontSize: '0.8rem',
                fontFamily: 'var(--font)',
              }}
            >
              Skip for now
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default WelcomeModal
