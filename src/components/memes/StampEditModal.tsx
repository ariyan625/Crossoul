import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Send, RotateCcw } from 'lucide-react'
import type { SoulStamp, StampFontKey } from '../../lib/soulStamps'
import { stampMessageBody, STAMP_FONTS } from '../../lib/soulStamps'
import ChatStampCard from './ChatStampCard'

interface Props {
  stamp: SoulStamp
  onClose: () => void
  onSend: (payload: string) => void
}

const StampEditModal: React.FC<Props> = ({ stamp, onClose, onSend }) => {
  const [label, setLabel]       = useState(stamp.label)
  const [tagline, setTagline]   = useState(stamp.tagline)
  const [topText, setTopText]   = useState('')
  const [bottomText, setBottom] = useState('')
  const [fontKey, setFontKey]   = useState<StampFontKey>('classic')

  const reset = () => {
    setLabel(stamp.label); setTagline(stamp.tagline)
    setTopText(''); setBottom(''); setFontKey('classic')
  }

  const send = () => {
    const isDefault =
      label.trim() === stamp.label &&
      tagline.trim() === stamp.tagline &&
      !topText.trim() && !bottomText.trim()
    const payload = isDefault
      ? stampMessageBody(stamp)
      : stampMessageBody(stamp, {
          label, tagline,
          topText: topText.trim() || undefined,
          bottomText: bottomText.trim() || undefined,
          fontKey: (topText || bottomText) ? fontKey : undefined,
        })
    onSend(payload)
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 1300,
          background: 'rgba(0,0,0,0.82)',
          backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
        }}
      >
        <motion.div
          onClick={e => e.stopPropagation()}
          initial={{ scale: 0.92, y: 14 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 14 }}
          transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
          style={{
            background: 'var(--bg-1)', borderRadius: 'var(--r-xl)',
            width: '100%', maxWidth: 440, maxHeight: '94vh',
            display: 'flex', flexDirection: 'column',
            border: '1px solid var(--sep-2)', boxShadow: 'var(--shadow-lg)',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.125rem', borderBottom: '1px solid var(--sep-2)', flexShrink: 0 }}>
            <div>
              <p style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.08em', margin: 0 }}>CUSTOMIZE STAMP</p>
              <p style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-1)', margin: '0.15rem 0 0' }}>Make it yours</p>
            </div>
            <button onClick={onClose} style={iconBtn}><X size={18} strokeWidth={2.2} /></button>
          </div>

          {/* Scroll body */}
          <div style={{ overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
            {/* Live preview */}
            <div style={{
              padding: '1.25rem 1rem',
              display: 'flex', justifyContent: 'center',
              background: 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.05), transparent 70%)',
            }}>
              <ChatStampCard
                stamp={stamp}
                size="md"
                labelOverride={label}
                taglineOverride={tagline}
                topText={topText || undefined}
                bottomText={bottomText || undefined}
                fontKey={fontKey}
              />
            </div>

            {/* Inputs */}
            <div style={{ padding: '0 1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              <Field label="Top text"  value={topText}  onChange={setTopText}    placeholder="optional — meme style"  max={50} />
              <Field label="Headline"  value={label}    onChange={setLabel}      placeholder={stamp.label}             max={28} />
              <Field label="Tagline"   value={tagline}  onChange={setTagline}    placeholder={stamp.tagline}           max={40} />
              <Field label="Bottom text" value={bottomText} onChange={setBottom} placeholder="optional — punchline"   max={50} />

              {/* Font picker */}
              <div>
                <label style={fieldLabel}>Font (top + bottom)</label>
                <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 2 }}>
                  {STAMP_FONTS.map(f => (
                    <button
                      key={f.id}
                      onClick={() => setFontKey(f.id)}
                      style={{
                        flexShrink: 0, padding: '0.42rem 0.85rem', borderRadius: 999,
                        border: '1px solid',
                        borderColor: fontKey === f.id ? 'var(--text-1)' : 'var(--sep-2)',
                        background: fontKey === f.id ? 'var(--text-1)' : 'var(--bg-2)',
                        color: fontKey === f.id ? 'var(--bg-1)' : 'var(--text-2)',
                        fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer',
                        fontFamily: 'var(--font)',
                      }}
                    >{f.label}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '0.55rem', padding: '0.875rem 1rem 1rem', borderTop: '1px solid var(--sep-2)', flexShrink: 0 }}>
            <button onClick={reset} style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
              padding: '0.7rem', borderRadius: 'var(--r-lg)',
              border: '1px solid var(--sep-2)', background: 'transparent',
              color: 'var(--text-2)', fontWeight: 700, fontSize: '0.85rem',
              cursor: 'pointer', fontFamily: 'var(--font)',
            }}>
              <RotateCcw size={14} strokeWidth={2.2} /> Reset
            </button>
            <button onClick={send} style={{
              flex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              padding: '0.7rem', borderRadius: 'var(--r-lg)',
              border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)',
              fontWeight: 800, fontSize: '0.92rem', cursor: 'pointer', fontFamily: 'var(--font)',
            }}>
              <Send size={14} strokeWidth={2.2} /> Send stamp
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

const fieldLabel: React.CSSProperties = {
  fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-3)',
  letterSpacing: '0.08em', textTransform: 'uppercase',
  display: 'block', marginBottom: 4,
}

const Field: React.FC<{ label: string; value: string; onChange: (v: string) => void; placeholder: string; max: number }> =
  ({ label, value, onChange, placeholder, max }) => (
  <div>
    <label style={fieldLabel}>{label}</label>
    <input
      value={value}
      onChange={e => onChange(e.target.value.slice(0, max))}
      placeholder={placeholder}
      maxLength={max}
      style={{
        width: '100%', padding: '0.65rem 0.85rem',
        borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
        background: 'var(--bg-2)', color: 'var(--text-1)',
        fontFamily: 'var(--font)', fontSize: '0.92rem', outline: 'none',
        boxSizing: 'border-box',
      }}
    />
  </div>
)

const iconBtn: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 8, border: 'none', cursor: 'pointer',
  background: 'var(--bg-2)', color: 'var(--text-2)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
}

export default StampEditModal
