import React, { useRef, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Lock, Info, X } from 'lucide-react'
import { useDial } from '../../context/DialContext'
import { DIAL_MODES, FREQUENCY_ORDER } from './dialModes'

const INFO_SEEN_KEY = 'cx:dial-info-seen'

// Long-press duration to toggle "frequency lock"
const LOCK_HOLD_MS = 1400

export const FrequencyDial: React.FC = () => {
  const { frequency, mode, setFrequency, locked, toggleLock } = useDial()
  const activeIndex = FREQUENCY_ORDER.indexOf(frequency)
  const [hovered, setHovered] = useState<number | null>(null)
  const [showInfo, setShowInfo] = useState(() => !localStorage.getItem(INFO_SEEN_KEY))
  const holdRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => { if (holdRef.current) clearTimeout(holdRef.current) }, [])

  const startHold = () => {
    if (holdRef.current) clearTimeout(holdRef.current)
    holdRef.current = setTimeout(() => { toggleLock(); holdRef.current = null }, LOCK_HOLD_MS)
  }
  const cancelHold = () => {
    if (holdRef.current) { clearTimeout(holdRef.current); holdRef.current = null }
  }

  // Slot width as percentage so the indicator pill positions perfectly regardless of container width
  const slotW = 100 / FREQUENCY_ORDER.length

  return (
    <div className="freq-dial-wrap" style={{
      padding: '0.5rem 0.625rem 0.4rem',
      background: 'var(--glass-nav)',
      backdropFilter: 'saturate(180%) blur(20px)',
      WebkitBackdropFilter: 'saturate(180%) blur(20px)',
      borderRadius: 'var(--r-xl)',
      border: '1px solid var(--glass-border)',
      marginBottom: '0.625rem',
      contain: 'layout paint',
    }}>
      <div
        onPointerDown={startHold}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        style={{
          position: 'relative',
          display: 'flex',
          background: 'var(--bg-2)',
          border: '1px solid var(--sep-2)',
          borderRadius: 'var(--r-pill)',
          padding: '4px',
          overflow: 'hidden',
          opacity: locked ? 0.92 : 1,
          willChange: 'transform',
        }}
      >
        {/* Sliding indicator */}
        <motion.div
          aria-hidden
          animate={{ left: `calc(4px + ${activeIndex * slotW}%)` }}
          transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.6 }}
          style={{
            position: 'absolute',
            top: 4, bottom: 4,
            width: `calc(${slotW}% - 0px)`,
            background: `linear-gradient(135deg, ${mode.accent}, color-mix(in srgb, ${mode.accent} 65%, white 35%))`,
            borderRadius: 'var(--r-pill)',
            boxShadow: `0 0 28px ${mode.glow}, 0 2px 6px rgba(0,0,0,0.18)`,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />

        {FREQUENCY_ORDER.map((id, i) => {
          const isActive = id === frequency
          return (
            <button
              key={id}
              onClick={() => setFrequency(id)}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              aria-label={DIAL_MODES[id].label}
              aria-pressed={isActive}
              style={{
                flex: 1, position: 'relative', zIndex: 1,
                padding: '0.55rem 0.25rem',
                background: 'none', border: 'none',
                color: isActive ? '#fff' : (hovered === i ? 'var(--text-1)' : 'var(--text-2)'),
                fontSize: '0.78rem',
                fontWeight: isActive ? 700 : 500,
                letterSpacing: '0.012em',
                fontFamily: 'var(--font)',
                cursor: locked && !isActive ? 'default' : 'pointer',
                textShadow: isActive ? '0 1px 4px rgba(0,0,0,0.22)' : 'none',
                transition: 'color 200ms var(--ease-out)',
                minHeight: 36,
              }}
            >
              {DIAL_MODES[id].label}
            </button>
          )
        })}
      </div>

      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '0.4rem', marginTop: '0.3rem',
        fontSize: '0.68rem',
        color: 'var(--text-3)',
        letterSpacing: '0.015em',
        fontWeight: 500,
        minHeight: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flex: 1, justifyContent: 'center' }}>
          {locked && <Lock size={10} strokeWidth={2.5} style={{ color: mode.accent }} />}
          <span style={{ transition: 'opacity 180ms var(--ease-out)' }}>
            {locked ? `Locked to ${mode.label} · hold to unlock` : mode.description}
          </span>
        </div>
        <button
          onClick={() => { setShowInfo(v => !v); localStorage.setItem(INFO_SEEN_KEY, '1') }}
          aria-label="Explain frequency modes"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-4)', padding: '0 0.15rem', display: 'flex', lineHeight: 1, flexShrink: 0 }}
        >
          {showInfo ? <X size={11} strokeWidth={2} /> : <Info size={11} strokeWidth={2} />}
        </button>
      </div>

      <AnimatePresence>
        {showInfo && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ paddingTop: '0.625rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              {FREQUENCY_ORDER.map(id => {
                const m = DIAL_MODES[id]
                return (
                  <div key={id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.3rem 0.25rem' }}>
                    <span style={{ width: 52, fontSize: '0.7rem', fontWeight: 700, color: m.accent, letterSpacing: '0.02em', flexShrink: 0 }}>{m.label}</span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-3)', lineHeight: 1.4 }}>{m.description}</span>
                  </div>
                )
              })}
              <p style={{ fontSize: '0.64rem', color: 'var(--text-4)', marginTop: '0.25rem', paddingLeft: '0.25rem' }}>
                Hold the dial to lock your frequency.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
