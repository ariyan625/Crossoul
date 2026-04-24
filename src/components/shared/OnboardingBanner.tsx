import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Search, Feather, Coffee } from 'lucide-react'

type Step = { icon: React.ReactNode; title: string; desc: string; cta: string; action: string }

const STEPS: Step[] = [
  {
    icon: <Search size={20} strokeWidth={2} />,
    title: 'Find your circle',
    desc: 'Search for your university or create a new one.',
    cta: 'Find Community',
    action: 'discovery',
  },
  {
    icon: <Feather size={20} strokeWidth={2} />,
    title: 'Share a thought',
    desc: 'Post publicly or anonymously to your circle.',
    cta: 'Start posting',
    action: 'global',
  },
  {
    icon: <Coffee size={20} strokeWidth={2} />,
    title: 'Bridge the digital gap',
    desc: 'Find cafes and spaces where your circle meets IRL.',
    cta: 'Explore places',
    action: 'cafes',
  },
]

const DISMISS_KEY = 'cx:onboarding-dismissed'

interface Props {
  currentView: string
  onNavigate: (view: string) => void
  hasJoinedCampus: boolean
  hasPosted: boolean
}

const OnboardingBanner: React.FC<Props> = ({ currentView, onNavigate, hasJoinedCampus, hasPosted }) => {
  const [dismissed, setDismissed] = useState(() => !!localStorage.getItem(DISMISS_KEY))

  if (dismissed) return null

  const step = !hasJoinedCampus ? STEPS[0] : !hasPosted ? STEPS[1] : STEPS[2]

  const isComplete = hasJoinedCampus && hasPosted
  if (isComplete) return null

  if (currentView === step.action) return null

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1')
    setDismissed(true)
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
        style={{
          background: 'var(--bg-2)',
          border: '1px solid var(--sep-2)',
          borderRadius: 'var(--r-lg)',
          padding: '1rem 1.25rem',
          marginBottom: '1rem',
          display: 'flex', alignItems: 'center', gap: '0.875rem',
        }}
      >
        <div style={{
          width: 40, height: 40, borderRadius: 'var(--r-lg)',
          background: 'var(--bg-3)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          color: 'var(--text-2)', flexShrink: 0,
        }}>
          {step.icon}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontWeight: '600', fontSize: '0.875rem', color: 'var(--text-1)', marginBottom: '0.15rem' }}>
            {step.title}
          </p>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-3)' }}>
            {step.desc}
          </p>
        </div>

        <button
          onClick={() => onNavigate(step.action)}
          style={{
            padding: '0.45rem 0.875rem', borderRadius: 'var(--r-pill)',
            background: 'var(--accent)', color: 'var(--accent-fg)',
            border: 'none', cursor: 'pointer', fontFamily: 'var(--font)',
            fontSize: '0.78rem', fontWeight: '600', letterSpacing: 'var(--tracking)',
            whiteSpace: 'nowrap', flexShrink: 0,
          }}
        >
          {step.cta}
        </button>

        <button onClick={handleDismiss} style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--text-4)', display: 'flex', padding: '0.25rem',
          flexShrink: 0,
        }}>
          <X size={14} strokeWidth={2} />
        </button>
      </motion.div>
    </AnimatePresence>
  )
}

export default OnboardingBanner
