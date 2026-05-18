import React, { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Upload, Loader2, ImageIcon, Sparkles } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'
import ChatStampCard from './ChatStampCard'
import StampImageCropper from './StampImageCropper'
import type { SoulStamp } from '../../lib/soulStamps'

interface Props {
  onClose: () => void
  onPublished: (id: string) => void
}

const CATEGORIES: { id: SoulStamp['category']; label: string }[] = [
  { id: 'mood', label: 'Mood' }, { id: 'energy', label: 'Energy' },
  { id: 'study', label: 'Study' }, { id: 'campus', label: 'Campus' },
  { id: 'social', label: 'Social' }, { id: 'love', label: 'Love' },
  { id: 'drama', label: 'Drama' }, { id: 'wins', label: 'Wins' },
  { id: 'broke', label: 'Money' }, { id: 'food', label: 'Food' },
]

// Curated gradient palette — reads well over any meme
const PALETTES: { start: string; end: string; accent: string }[] = [
  { start: '#7C3AED', end: '#EC4899', accent: '#F472B6' },
  { start: '#06B6D4', end: '#3B82F6', accent: '#A78BFA' },
  { start: '#10B981', end: '#059669', accent: '#6EE7B7' },
  { start: '#F59E0B', end: '#EA580C', accent: '#FCD34D' },
  { start: '#DC2626', end: '#7F1D1D', accent: '#FCA5A5' },
  { start: '#475569', end: '#0F172A', accent: '#94A3B8' },
  { start: '#FB7185', end: '#BE123C', accent: '#FECDD3' },
  { start: '#0F172A', end: '#3B82F6', accent: '#60A5FA' },
  { start: '#EAB308', end: '#854D0E', accent: '#FDE047' },
  { start: '#A855F7', end: '#581C87', accent: '#C084FC' },
]

const QUICK_EMOJIS = ['✨','🌀','🎧','🥲','💥','😎','📚','🎓','💸','💘','💔','🔥','👑','🐐','💀','🎉','☕','🌙','💯','🤡','🧠','😱','💅','🥹','🫶','🚀','🍜','📈','🪐','🦋']

const StampBuilder: React.FC<Props> = ({ onClose, onPublished }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [memeUrl, setMemeUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [label, setLabel] = useState('')
  const [tagline, setTagline] = useState('')
  const [emoji, setEmoji] = useState('✨')
  const [category, setCategory] = useState<SoulStamp['category']>('mood')
  const [paletteIdx, setPaletteIdx] = useState(0)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const palette = PALETTES[paletteIdx]

  const previewStamp: SoulStamp = {
    id: 'preview',
    emoji,
    label: label.trim() || 'YOUR LABEL',
    tagline: tagline.trim() || 'your tagline',
    memeUrl: memeUrl || 'https://i.imgflip.com/30b1gx.jpg', // Drake fallback
    gradient: [palette.start, palette.end],
    accent: palette.accent,
    tilt: -2,
    category,
  }

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    // Open cropper — actual upload happens after user confirms crop
    setCropFile(file)
    // Reset input so picking the same file again still fires onChange
    if (fileRef.current) fileRef.current.value = ''
  }

  const handleCropped = async (blob: Blob) => {
    if (!user) return
    setCropFile(null)
    setUploading(true); setError(null)
    const path = `${user.id}/${Date.now()}.jpg`
    const { error: upErr } = await supabase.storage
      .from('meme-templates')
      .upload(path, blob, { contentType: 'image/jpeg' })
    if (upErr) {
      setError(upErr.message)
      showToast('Upload failed. Try again.', 'error')
      setUploading(false)
      return
    }
    const { data } = supabase.storage.from('meme-templates').getPublicUrl(path)
    setMemeUrl(data.publicUrl)
    setUploading(false)
    showToast('Image cropped', 'success')
  }

  const publish = async () => {
    if (!user || publishing) return
    if (!label.trim()) {
      setError('Headline is required.')
      showToast('Add a headline first', 'error')
      return
    }
    if (!memeUrl.trim()) {
      setError('Upload an image or paste a URL.')
      showToast('Add a background image', 'error')
      return
    }
    setPublishing(true); setError(null)
    const { data, error: insErr } = await supabase.from('community_stamps').insert({
      creator_id: user.id,
      label: label.trim().slice(0, 32),
      tagline: tagline.trim().slice(0, 48) || null,
      emoji,
      meme_url: memeUrl.trim(),
      gradient_start: palette.start,
      gradient_end: palette.end,
      accent: palette.accent,
      category,
      is_public: true,
    }).select('id').single()
    setPublishing(false)
    if (insErr) {
      setError(insErr.message)
      showToast('Publish failed: ' + insErr.message, 'error')
      return
    }
    showToast('Stamp published', 'success')
    onPublished(data.id)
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
          transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
          style={{
            background: 'var(--bg-1)', borderRadius: 'var(--r-xl)',
            width: '100%', maxWidth: 460, maxHeight: '94vh',
            display: 'flex', flexDirection: 'column',
            border: '1px solid var(--sep-2)', boxShadow: 'var(--shadow-lg)',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.125rem', borderBottom: '1px solid var(--sep-2)', flexShrink: 0 }}>
            <div>
              <p style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.08em', margin: 0 }}>NEW COMMUNITY STAMP</p>
              <p style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-1)', margin: '0.15rem 0 0' }}>Build from scratch</p>
            </div>
            <button onClick={onClose} style={iconBtn}><X size={18} strokeWidth={2.2} /></button>
          </div>

          <div style={{ overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
            {/* Live preview */}
            <div style={{
              padding: '1.25rem 1rem', display: 'flex', justifyContent: 'center',
              background: 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.05), transparent 70%)',
            }}>
              <ChatStampCard stamp={previewStamp} size="md" />
            </div>

            <div style={{ padding: '0 1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              {/* Image */}
              <div>
                <Lbl>Background meme</Lbl>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => fileRef.current?.click()} disabled={uploading} style={{
                    flex: 1, padding: '0.65rem 0.75rem', borderRadius: 'var(--r-lg)',
                    border: '1px dashed var(--sep)', background: 'var(--bg-2)',
                    color: 'var(--text-2)', fontWeight: 700, fontSize: '0.82rem',
                    fontFamily: 'var(--font)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  }}>
                    {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    {uploading ? 'Uploading…' : memeUrl ? 'Replace image' : 'Upload image'}
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
                </div>
                <input
                  value={memeUrl}
                  onChange={e => setMemeUrl(e.target.value)}
                  placeholder="…or paste an image URL"
                  style={{ ...textInput, marginTop: 5 }}
                />
              </div>

              {/* Emoji */}
              <div>
                <Lbl>Emoji</Lbl>
                <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 2, WebkitOverflowScrolling: 'touch' }}>
                  {QUICK_EMOJIS.map(e => (
                    <button
                      key={e}
                      onClick={() => setEmoji(e)}
                      style={{
                        flexShrink: 0, width: 36, height: 36, borderRadius: 10,
                        border: emoji === e ? '2px solid var(--text-1)' : '1px solid var(--sep-2)',
                        background: emoji === e ? 'var(--bg-3)' : 'var(--bg-2)',
                        cursor: 'pointer', fontSize: '1.2rem', padding: 0,
                      }}
                    >{e}</button>
                  ))}
                </div>
              </div>

              <Field label="Headline"  value={label}   onChange={setLabel}   placeholder="e.g. CHAOTIC GOOD" max={32} />
              <Field label="Tagline"   value={tagline} onChange={setTagline} placeholder="optional" max={48} />

              {/* Category */}
              <div>
                <Lbl>Category</Lbl>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {CATEGORIES.map(c => (
                    <button
                      key={c.id}
                      onClick={() => setCategory(c.id)}
                      style={{
                        padding: '0.36rem 0.85rem', borderRadius: 999, border: 'none',
                        background: category === c.id ? 'var(--text-1)' : 'var(--bg-2)',
                        color: category === c.id ? 'var(--bg-1)' : 'var(--text-2)',
                        fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer',
                        fontFamily: 'var(--font)',
                      }}
                    >{c.label}</button>
                  ))}
                </div>
              </div>

              {/* Palette */}
              <div>
                <Lbl>Color palette</Lbl>
                <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
                  {PALETTES.map((p, i) => (
                    <button
                      key={i}
                      onClick={() => setPaletteIdx(i)}
                      style={{
                        flexShrink: 0, width: 42, height: 42, borderRadius: '50%',
                        border: paletteIdx === i ? '3px solid var(--text-1)' : '2px solid var(--sep-2)',
                        background: `linear-gradient(135deg, ${p.start}, ${p.end})`,
                        cursor: 'pointer',
                      }}
                      aria-label={`Palette ${i + 1}`}
                    />
                  ))}
                </div>
              </div>

              {error && <p style={{ fontSize: '0.8rem', color: 'var(--red)', margin: 0 }}>{error}</p>}
              <p style={{ fontSize: '0.7rem', color: 'var(--text-4)', margin: 0 }}>
                Published stamps are visible to everyone. You can delete yours anytime.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '0.55rem', padding: '0.875rem 1rem 1rem', borderTop: '1px solid var(--sep-2)', flexShrink: 0 }}>
            <button onClick={onClose} style={{
              flex: 1, padding: '0.7rem', borderRadius: 'var(--r-lg)',
              border: '1px solid var(--sep-2)', background: 'transparent',
              color: 'var(--text-2)', fontWeight: 700, fontSize: '0.85rem',
              cursor: 'pointer', fontFamily: 'var(--font)',
            }}>Cancel</button>
            <button
              onClick={publish}
              disabled={publishing || !label.trim() || !memeUrl.trim()}
              style={{
                flex: 1.8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                padding: '0.7rem', borderRadius: 'var(--r-lg)', border: 'none',
                background: (publishing || !label.trim() || !memeUrl.trim()) ? 'var(--bg-3)' : 'var(--accent)',
                color: (publishing || !label.trim() || !memeUrl.trim()) ? 'var(--text-3)' : 'var(--accent-fg)',
                fontWeight: 800, fontSize: '0.92rem', cursor: (publishing || !label.trim() || !memeUrl.trim()) ? 'default' : 'pointer',
                fontFamily: 'var(--font)',
              }}
            >
              {publishing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} strokeWidth={2.2} />}
              {publishing ? 'Publishing…' : 'Publish stamp'}
            </button>
          </div>
        </motion.div>
      </motion.div>

      {cropFile && (
        <StampImageCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onCropped={handleCropped}
        />
      )}
    </AnimatePresence>
  )
}

const Lbl: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <label style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.08em', textTransform: 'uppercase', display: 'block', marginBottom: 4 }}>
    {children}
  </label>
)
const Field: React.FC<{ label: string; value: string; onChange: (v: string) => void; placeholder: string; max: number }> = ({ label, value, onChange, placeholder, max }) => (
  <div>
    <Lbl>{label}</Lbl>
    <input value={value} onChange={e => onChange(e.target.value.slice(0, max))} placeholder={placeholder} maxLength={max} style={textInput} />
  </div>
)
const textInput: React.CSSProperties = {
  width: '100%', padding: '0.65rem 0.85rem',
  borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
  background: 'var(--bg-2)', color: 'var(--text-1)',
  fontFamily: 'var(--font)', fontSize: '0.92rem', outline: 'none',
  boxSizing: 'border-box',
}
const iconBtn: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 8, border: 'none', cursor: 'pointer',
  background: 'var(--bg-2)', color: 'var(--text-2)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
}

export default StampBuilder

// Suppress unused-import warning when ImageIcon not referenced elsewhere
void ImageIcon
