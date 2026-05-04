import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Search, Feather, Coffee, CheckCircle2, Circle } from 'lucide-react'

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

  const isComplete = hasJoinedCampus && hasPosted
  if (isComplete) return null

  const activeIndex = !hasJoinedCampus ? 0 : !hasPosted ? 1 : 2
  const step = STEPS[activeIndex]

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
        className="cx-focus-card"
        style={{ padding: '1rem 1.25rem', marginBottom: '1rem' }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.875rem' }}>
          <div>
            <p style={{ margin: 0, fontWeight: '700', fontSize: '0.92rem', color: 'var(--text-1)', marginBottom: '0.2rem' }}>
              Build your first bridge
            </p>
            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-3)', lineHeight: 1.5 }}>
              Complete the student loop: circle, thought, then a real-world place.
            </p>
          </div>
          <button onClick={handleDismiss} aria-label="Dismiss onboarding" style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--text-4)', display: 'flex', padding: '0.25rem',
            flexShrink: 0,
          }}>
            <X size={14} strokeWidth={2} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {STEPS.map((item, index) => {
            const done = index === 0 ? hasJoinedCampus : index === 1 ? hasPosted : false
            const active = index === activeIndex
            return (
              <div key={item.title} className="mission-step" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', opacity: active || done ? 1 : 0.55 }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 'var(--r-lg)',
                  background: done ? 'rgba(22,163,74,0.14)' : active ? 'var(--accent-2)' : 'var(--bg-3)',
                  border: done ? '1px solid rgba(22,163,74,0.35)' : '1px solid var(--sep-2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: done ? 'var(--accent-bridge)' : active ? 'var(--text-1)' : 'var(--text-3)',
                  flexShrink: 0,
                }}>
                  {done ? <CheckCircle2 size={18} strokeWidth={2} /> : active ? item.icon : <Circle size={16} strokeWidth={2} />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: '650', fontSize: '0.84rem', color: 'var(--text-1)' }}>{item.title}</p>
                  <p style={{ margin: '0.1rem 0 0', fontSize: '0.76rem', color: 'var(--text-3)', lineHeight: 1.45 }}>{item.desc}</p>
                </div>
                {active && (
                  <button
                    onClick={() => onNavigate(item.action)}
                    style={{
                      padding: '0.45rem 0.875rem', borderRadius: 'var(--r-pill)',
                      background: 'var(--accent)', color: 'var(--accent-fg)',
                      border: 'none', cursor: 'pointer', fontFamily: 'var(--font)',
                      fontSize: '0.76rem', fontWeight: '700', letterSpacing: 'var(--tracking)',
                      whiteSpace: 'nowrap', flexShrink: 0,
                    }}
                  >
                    {item.cta}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

export default OnboardingBanner
