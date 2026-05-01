import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Check, Zap } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'

const EMOJI_PRESETS = ['🎓', '📚', '☕', '🔥', '🎵', '😴', '🌿', '💡', '🎯', '✨', '🧘', '🏃']
const STATUS_PRESETS = [
  { emoji: '🎓', text: 'Studying' },
  { emoji: '☕', text: 'At a cafe' },
  { emoji: '🔥', text: 'In the zone' },
  { emoji: '🌿', text: 'Open to vibes' },
  { emoji: '😴', text: 'Taking a break' },
  { emoji: '🎵', text: 'Vibing to music' },
  { emoji: '💡', text: 'Brainstorming' },
  { emoji: '🧘', text: 'Meditating' },
]

interface StatusPickerProps {
  onClose: () => void
  currentStatus?: string | null
  currentEmoji?: string | null
  onSaved?: () => void
}

const StatusPicker: React.FC<StatusPickerProps> = ({ onClose, currentStatus, currentEmoji, onSaved }) => {
  const { user, refreshProfile } = useAuth()
  const { showToast } = useToast()
  const [emoji, setEmoji] = useState(currentEmoji ?? '')
  const [text, setText] = useState(currentStatus ?? '')
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    if (!user) return
    setSaving(true)
    const { error } = await supabase.from('users').update({
      status: text.trim() || null,
      status_emoji: emoji || null,
      status_updated_at: new Date().toISOString(),
    }).eq('id', user.id)
    if (error) {
      showToast('Failed to save status')
    } else {
      await refreshProfile()
      showToast('Status updated')
      onSaved?.()
      onClose()
    }
    setSaving(false)
  }

  const handleClear = async () => {
    if (!user) return
    setSaving(true)
    await supabase.from('users').update({ status: null, status_emoji: null, status_updated_at: null }).eq('id', user.id)
    await refreshProfile()
    showToast('Status cleared')
    onSaved?.()
    onClose()
    setSaving(false)
  }

  const applyPreset = (p: { emoji: string; text: string }) => {
    setEmoji(p.emoji)
    setText(p.text)
  }

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: '0 0 env(safe-area-inset-bottom,0)', background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 480,
          background: 'var(--glass-modal)', backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)',
          border: '1px solid var(--sep-2)',
          borderRadius: 'var(--r-xl) var(--r-xl) 0 0',
          padding: '1.25rem 1.25rem 1.5rem',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Handle */}
        <div style={{ width: 36, height: 4, background: 'var(--sep)', borderRadius: 99, margin: '0 auto 1.25rem' }} />

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Zap size={16} strokeWidth={2} color="var(--text-2)" />
            <span style={{ fontWeight: '700', fontSize: '0.9rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>Set Your Vibe</span>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: '0.25rem', borderRadius: 'var(--r-sm)', display: 'flex' }}>
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        {/* Input row */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
          <div style={{
            width: 48, height: 48, borderRadius: 'var(--r-lg)',
            background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.4rem', flexShrink: 0, cursor: 'default',
          }}>
            {emoji || '😶'}
          </div>
          <input
            value={text}
            onChange={e => setText(e.target.value.slice(0, 80))}
            placeholder="What's your vibe right now?"
            maxLength={80}
            style={{
              flex: 1, padding: '0 1rem', height: 48,
              borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
              background: 'var(--bg-3)', color: 'var(--text-1)',
              fontFamily: 'var(--font)', fontSize: '0.875rem', fontWeight: '400',
              outline: 'none',
            }}
          />
        </div>

        {/* Quick presets */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
          {STATUS_PRESETS.map(p => (
            <button
              key={p.text}
              onClick={() => applyPreset(p)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.35rem',
                padding: '0.4rem 0.75rem', borderRadius: 'var(--r-pill)',
                border: text === p.text ? '1px solid var(--accent)' : '1px solid var(--sep-2)',
                background: text === p.text ? 'var(--accent-3)' : 'var(--bg-3)',
                color: 'var(--text-1)', fontFamily: 'var(--font)',
                fontSize: '0.8rem', fontWeight: '500', cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              {p.emoji} {p.text}
            </button>
          ))}
        </div>

        {/* Emoji row */}
        <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
          {EMOJI_PRESETS.map(e => (
            <button
              key={e}
              onClick={() => setEmoji(emoji === e ? '' : e)}
              style={{
                width: 40, height: 40, fontSize: '1.3rem',
                borderRadius: 'var(--r-lg)',
                border: emoji === e ? '1.5px solid var(--accent)' : '1px solid var(--sep-2)',
                background: emoji === e ? 'var(--accent-3)' : 'var(--bg-3)',
                cursor: 'pointer', transition: 'all 0.15s',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              {e}
            </button>
          ))}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '0.625rem' }}>
          {(currentStatus || currentEmoji) && (
            <button
              onClick={handleClear}
              disabled={saving}
              style={{
                flex: 1, padding: '0.75rem', borderRadius: 'var(--r-lg)',
                border: '1px solid var(--sep-2)', background: 'transparent',
                color: 'var(--text-2)', fontWeight: '500', cursor: 'pointer',
                fontFamily: 'var(--font)', fontSize: '0.875rem',
              }}
            >
              Clear status
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving || (!text.trim() && !emoji)}
            style={{
              flex: 2, padding: '0.75rem', borderRadius: 'var(--r-lg)',
              border: 'none', background: 'var(--accent)',
              color: 'var(--accent-fg)', fontWeight: '600', cursor: 'pointer',
              fontFamily: 'var(--font)', fontSize: '0.875rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
              opacity: (saving || (!text.trim() && !emoji)) ? 0.5 : 1,
              transition: 'opacity 0.15s',
            }}
          >
            <Check size={15} strokeWidth={2.5} /> Set vibe
          </button>
        </div>
      </motion.div>
    </div>
  )
}

export default StatusPicker
