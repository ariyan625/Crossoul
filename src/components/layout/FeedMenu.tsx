import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Globe, Compass, Coffee, MessageSquare, User, Briefcase, Lock, TrendingUp, Zap, Wind, Radio, BookOpen, ArrowLeft } from 'lucide-react'
import { useDial } from '../../context/DialContext'
import { DIAL_MODES, type FrequencyId } from '../dial/dialModes'
import { useAuth } from '../../context/AuthContext'

interface FeedMenuProps {
  onClose: () => void
  activeView: string
  onNavigate: (view: string) => void
}

const VISIBLE_FREQS: FrequencyId[] = ['whisper', 'pulse', 'storm']

const FREQ_LABEL_OVERRIDE: Partial<Record<FrequencyId, string>> = {
  storm: 'Global',
}
const FREQ_DESC_OVERRIDE: Partial<Record<FrequencyId, string>> = {
  storm: 'See everything — no filters, no circles.',
}

const FREQ_ICONS: Record<FrequencyId, React.ReactNode> = {
  whisper: <Lock size={15} strokeWidth={2} />,
  pulse:   <Radio size={15} strokeWidth={2} />,
  buzz:    <Zap size={15} strokeWidth={2} />,
  roar:    <TrendingUp size={15} strokeWidth={2} />,
  storm:   <Wind size={15} strokeWidth={2} />,
}

function LearningCurvePanel({ onBack, onClose }: { onBack: () => void; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
      style={{ padding: '0.75rem 1.125rem 2rem' }}
    >
      {/* Back */}
      <button
        onClick={onBack}
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--text-3)', display: 'flex', alignItems: 'center',
          gap: '0.35rem', fontSize: '0.8rem', fontFamily: 'var(--font)',
          padding: '0.25rem 0', marginBottom: '0.5rem',
        }}
      >
        <ArrowLeft size={14} strokeWidth={2} /> Back
      </button>

      {/* Visual */}
      <div style={{ textAlign: 'center', padding: '1.25rem 0 1rem' }}>
        <div style={{ fontSize: '3.5rem', lineHeight: 1, marginBottom: '0.75rem' }}>🏗️</div>
        {/* Construction tape */}
        <div style={{
          height: 10, borderRadius: 6, margin: '0 auto 1.25rem',
          maxWidth: 200,
          background: 'repeating-linear-gradient(45deg, #fbbf24 0, #fbbf24 10px, #1c1c1e 10px, #1c1c1e 20px)',
          border: '1px solid rgba(251,191,36,0.3)',
        }} />

        <h2 style={{
          fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-1)',
          letterSpacing: '-0.03em', marginBottom: '0.5rem',
        }}>
          Learning Curve
        </h2>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
          background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.28)',
          color: '#fbbf24', borderRadius: 'var(--r-pill)',
          fontSize: '0.68rem', fontWeight: '700', letterSpacing: '0.05em',
          textTransform: 'uppercase', padding: '0.2rem 0.6rem',
          marginBottom: '1.25rem',
        }}>
          Under Heavy Maintenance
        </div>

        <p style={{
          color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.65,
          maxWidth: 280, margin: '0 auto 0.5rem',
        }}>
          Our engineers are passionately disagreeing about the algorithm.
          One insists it needs a neural network. The other says a spreadsheet.
        </p>
        <p style={{ color: 'var(--text-3)', fontSize: '0.8rem', marginBottom: '1.5rem' }}>
          ETA: Undefined™ &nbsp;·&nbsp; Status: 🍵 Caffeinating
        </p>

        {/* Fun progress bar */}
        <div style={{
          background: 'var(--bg-3)', borderRadius: 99,
          height: 6, margin: '0 auto 0.5rem', maxWidth: 220, overflow: 'hidden',
        }}>
          <motion.div
            initial={{ width: '0%' }}
            animate={{ width: '23%' }}
            transition={{ duration: 1.2, delay: 0.3, ease: 'easeOut' }}
            style={{ height: '100%', background: '#fbbf24', borderRadius: 99 }}
          />
        </div>
        <p style={{ color: 'var(--text-3)', fontSize: '0.7rem', marginBottom: '1.75rem' }}>
          23% done... we think
        </p>

        <button
          onClick={onClose}
          style={{
            padding: '0.7rem 1.5rem', borderRadius: 'var(--r-pill)',
            background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
            color: 'var(--text-1)', cursor: 'pointer',
            fontFamily: 'var(--font)', fontWeight: '600', fontSize: '0.875rem',
            transition: 'all 0.15s',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-2)' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg-3)' }}
        >
          Got it, I'll survive 👍
        </button>
      </div>
    </motion.div>
  )
}

const FeedMenu: React.FC<FeedMenuProps> = ({ onClose, activeView, onNavigate }) => {
  const { frequency, setFrequency } = useDial()
  const { profile } = useAuth()
  const [showLearningCurve, setShowLearningCurve] = useState(false)

  const handleFreq = (id: FrequencyId) => {
    setFrequency(id)
    onNavigate('global')
    onClose()
  }

  const handleNav = (view: string) => {
    onNavigate(view)
    onClose()
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 300,
        background: 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'flex-end',
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 480, margin: '0 auto',
          background: 'var(--glass-modal)',
          backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)',
          borderRadius: 'var(--r-xl) var(--r-xl) 0 0',
          border: '1px solid var(--sep-2)',
          borderBottom: 'none',
          boxShadow: 'var(--shadow-lg)',
          paddingBottom: 'env(safe-area-inset-bottom)',
          overflow: 'hidden',
        }}
      >
        {/* Handle */}
        <div style={{ width: 36, height: 4, background: 'var(--sep)', borderRadius: 99, margin: '0.75rem auto 0' }} />

        <AnimatePresence mode="wait">
          {showLearningCurve ? (
            <LearningCurvePanel
              key="learning-curve"
              onBack={() => setShowLearningCurve(false)}
              onClose={onClose}
            />
          ) : (
            <motion.div
              key="main"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.18 }}
            >
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.125rem 0.5rem' }}>
                <span style={{ fontWeight: '700', fontSize: '0.95rem', color: 'var(--text-1)', letterSpacing: '-0.02em' }}>
                  Switch Feed
                </span>
                <button
                  onClick={onClose}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', padding: '0.25rem', borderRadius: 'var(--r-sm)' }}
                >
                  <X size={17} strokeWidth={2} />
                </button>
              </div>

              {/* ── Frequency section ── */}
              <div style={{ padding: '0.25rem 0.75rem 0.5rem' }}>
                <p style={{ fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-3)', letterSpacing: '0.06em', textTransform: 'uppercase', padding: '0 0.375rem', marginBottom: '0.375rem' }}>
                  Feed Mode
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  {VISIBLE_FREQS.map(id => {
                    const mode = DIAL_MODES[id]
                    const isActive = frequency === id
                    const label = FREQ_LABEL_OVERRIDE[id] ?? mode.label
                    const description = FREQ_DESC_OVERRIDE[id] ?? mode.description
                    return (
                      <button
                        key={id}
                        onClick={() => handleFreq(id)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.875rem',
                          padding: '0.7rem 0.875rem', borderRadius: 'var(--r-lg)',
                          border: isActive ? `1px solid ${mode.accent}44` : '1px solid transparent',
                          background: isActive ? `${mode.accent}14` : 'transparent',
                          cursor: 'pointer', textAlign: 'left', width: '100%',
                          transition: 'all 0.15s',
                        }}
                        onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--bg-3)' }}
                        onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent' }}
                      >
                        <div style={{
                          width: 34, height: 34, borderRadius: 'var(--r-sm)',
                          background: isActive ? `${mode.accent}22` : 'var(--bg-3)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: isActive ? mode.accent : 'var(--text-3)',
                          flexShrink: 0, transition: 'all 0.15s',
                        }}>
                          {FREQ_ICONS[id]}
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{
                              fontWeight: isActive ? '700' : '500',
                              fontSize: '0.875rem',
                              color: isActive ? mode.accent : 'var(--text-1)',
                              letterSpacing: '-0.01em',
                            }}>
                              {label}
                            </span>
                            {isActive && (
                              <span style={{
                                fontSize: '0.62rem', fontWeight: '600', color: mode.accent,
                                background: `${mode.accent}18`, borderRadius: 'var(--r-pill)',
                                padding: '0.1rem 0.45rem', letterSpacing: '0.04em',
                                textTransform: 'uppercase',
                              }}>
                                Active
                              </span>
                            )}
                          </div>
                          <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-3)', marginTop: '0.1rem' }}>
                            {description}
                          </p>
                        </div>
                      </button>
                    )
                  })}

                  {/* Learning Curve — coming soon */}
                  <button
                    onClick={() => setShowLearningCurve(true)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.875rem',
                      padding: '0.7rem 0.875rem', borderRadius: 'var(--r-lg)',
                      border: '1px solid transparent',
                      background: 'transparent',
                      cursor: 'pointer', textAlign: 'left', width: '100%',
                      transition: 'all 0.15s', opacity: 0.7,
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-3)'; e.currentTarget.style.opacity = '1' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.opacity = '0.7' }}
                  >
                    <div style={{
                      width: 34, height: 34, borderRadius: 'var(--r-sm)',
                      background: 'var(--bg-3)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: 'var(--text-3)', flexShrink: 0,
                    }}>
                      <BookOpen size={15} strokeWidth={2} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontWeight: '500', fontSize: '0.875rem', color: 'var(--text-1)', letterSpacing: '-0.01em' }}>
                          Learning Curve
                        </span>
                        <span style={{
                          fontSize: '0.6rem', fontWeight: '700', color: '#fbbf24',
                          background: 'rgba(251,191,36,0.12)', borderRadius: 'var(--r-pill)',
                          padding: '0.1rem 0.45rem', letterSpacing: '0.05em',
                          textTransform: 'uppercase', border: '1px solid rgba(251,191,36,0.2)',
                        }}>
                          Soon
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-3)', marginTop: '0.1rem' }}>
                        Study groups, shared notes, campus learning
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Divider */}
              <div style={{ height: 1, background: 'var(--sep-2)', margin: '0.25rem 1.125rem' }} />

              {/* ── Navigate section ── */}
              <div style={{ padding: '0.375rem 0.75rem 0.875rem' }}>
                <p style={{ fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-3)', letterSpacing: '0.06em', textTransform: 'uppercase', padding: '0 0.375rem', marginBottom: '0.375rem' }}>
                  Go To
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                  {[
                    { view: 'global',    icon: <Globe size={16} strokeWidth={2} />,        label: 'Global Feed' },
                    { view: 'discovery', icon: <Compass size={16} strokeWidth={2} />,      label: 'Campus Circles' },
                    { view: 'circles',   icon: <Lock size={16} strokeWidth={2} />,         label: 'My Circles' },
                    { view: 'cafes',     icon: <Coffee size={16} strokeWidth={2} />,       label: 'Places' },
                    { view: 'chats',     icon: <MessageSquare size={16} strokeWidth={2} />, label: 'Messages' },
                    { view: 'profile',   icon: <User size={16} strokeWidth={2} />,         label: 'My Profile' },
                    ...(profile?.role === 'partner' ? [{ view: 'business', icon: <Briefcase size={16} strokeWidth={2} />, label: 'Cafe Dashboard' }] : []),
                  ].map(item => {
                    const isCurrentView = activeView === item.view
                    return (
                      <button
                        key={item.view}
                        onClick={() => handleNav(item.view)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.625rem',
                          padding: '0.625rem 0.875rem', borderRadius: 'var(--r-lg)',
                          border: '1px solid var(--sep-2)',
                          background: isCurrentView ? 'var(--bg-3)' : 'transparent',
                          color: isCurrentView ? 'var(--text-1)' : 'var(--text-2)',
                          cursor: 'pointer', fontSize: '0.82rem', fontWeight: isCurrentView ? '600' : '400',
                          fontFamily: 'var(--font)', textAlign: 'left', width: '100%',
                          transition: 'all 0.15s',
                        }}
                        onMouseEnter={e => { if (!isCurrentView) e.currentTarget.style.background = 'var(--bg-3)' }}
                        onMouseLeave={e => { if (!isCurrentView) e.currentTarget.style.background = 'transparent' }}
                      >
                        {item.icon} {item.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}

export default FeedMenu
