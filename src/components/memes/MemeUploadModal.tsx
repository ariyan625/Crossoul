import React, { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Upload, Loader2, ImageIcon } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'

interface Props {
  campusId: string | null
  onClose: () => void
  onUploaded: () => void
}

const MemeUploadModal: React.FC<Props> = ({ campusId, onClose, onUploaded }) => {
  const [campuses, setCampuses] = useState<{ id: string; name: string }[]>([])
  const [chosenCampusId, setChosenCampusId] = useState<string | null>(campusId)
  useEffect(() => {
    if (campusId) { setChosenCampusId(campusId); return }
    supabase.from('campuses').select('id, name').order('name').then(({ data }) => {
      if (data) {
        setCampuses(data)
        if (!chosenCampusId && data[0]) setChosenCampusId(data[0].id)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campusId])
  const { user } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
    setError(null)
  }

  const submit = async () => {
    if (!user || !file || !name.trim() || submitting) return
    if (!chosenCampusId) { setError('Pick a campus first.'); return }
    setSubmitting(true); setError(null)
    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
    const path = `${user.id}/${Date.now()}.${ext}`
    const { error: upErr } = await supabase.storage
      .from('meme-templates')
      .upload(path, file, { contentType: file.type })
    if (upErr) { setError(upErr.message); setSubmitting(false); return }
    const { data: { publicUrl } } = supabase.storage.from('meme-templates').getPublicUrl(path)
    const { error: insErr } = await supabase.from('meme_templates').insert({
      name: name.trim().slice(0, 60),
      image_url: publicUrl,
      scope: 'campus',
      campus_id: chosenCampusId,
      uploader_id: user.id,
      approved: true, // auto-approve for now; flip later if mod queue added
    })
    setSubmitting(false)
    if (insErr) { setError(insErr.message); return }
    onUploaded()
    onClose()
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 1200,
          background: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
        }}
      >
        <motion.div
          onClick={e => e.stopPropagation()}
          initial={{ scale: 0.92, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 12 }}
          transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
          style={{
            background: 'var(--bg-1)', borderRadius: 'var(--r-xl)',
            width: '100%', maxWidth: 420,
            border: '1px solid var(--sep-2)', boxShadow: 'var(--shadow-lg)', overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.125rem', borderBottom: '1px solid var(--sep-2)' }}>
            <div>
              <p style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.06em', margin: 0 }}>SUBMIT TO CAMPUS</p>
              <p style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-1)', margin: '0.15rem 0 0' }}>Add a meme template</p>
            </div>
            <button onClick={onClose} style={iconBtn}><X size={18} strokeWidth={2.2} /></button>
          </div>

          <div style={{ padding: '1rem 1.125rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-3)', margin: 0, lineHeight: 1.5 }}>
              Upload a base image. Others in your campus can turn it into a meme by adding their own text.
            </p>

            <button onClick={() => fileRef.current?.click()} style={{
              width: '100%', minHeight: preview ? 'auto' : 140,
              border: '2px dashed var(--sep-2)', borderRadius: 'var(--r-lg)',
              background: 'var(--bg-2)', cursor: 'pointer', padding: preview ? 0 : '1rem',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              overflow: 'hidden',
            }}>
              {preview
                ? <img src={preview} alt="" style={{ width: '100%', maxHeight: 220, objectFit: 'cover', display: 'block' }} />
                : <>
                    <ImageIcon size={26} strokeWidth={1.5} color="var(--text-3)" />
                    <p style={{ fontSize: '0.88rem', color: 'var(--text-2)', fontWeight: 700, margin: '0.5rem 0 0.15rem' }}>Pick an image</p>
                    <p style={{ fontSize: '0.74rem', color: 'var(--text-4)', margin: 0 }}>JPG / PNG / WEBP · max 10 MB</p>
                  </>}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPick} style={{ display: 'none' }} />
            </button>

            <input
              value={name}
              onChange={e => setName(e.target.value.slice(0, 60))}
              placeholder="Template name (e.g. The Canteen Guy)"
              maxLength={60}
              style={inputStyle}
            />

            {campuses.length > 0 && !campusId && (
              <select
                value={chosenCampusId ?? ''}
                onChange={e => setChosenCampusId(e.target.value || null)}
                style={{ ...inputStyle, appearance: 'none' }}
              >
                {campuses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}

            {error && <p style={{ fontSize: '0.8rem', color: 'var(--red)', margin: 0 }}>{error}</p>}
            <p style={{ fontSize: '0.7rem', color: 'var(--text-4)', margin: 0 }}>
              By submitting you confirm you have rights to share this image.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', padding: '0.75rem 1rem 1rem', borderTop: '1px solid var(--sep-2)' }}>
            <button onClick={onClose} style={{ ...secondaryBtn, flex: 1 }}>Cancel</button>
            <button
              onClick={submit}
              disabled={!file || !name.trim() || submitting}
              style={{
                flex: 1.6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                padding: '0.7rem', borderRadius: 'var(--r-lg)',
                border: 'none',
                background: (!file || !name.trim() || submitting) ? 'var(--bg-3)' : 'var(--accent)',
                color: (!file || !name.trim() || submitting) ? 'var(--text-3)' : 'var(--accent-fg)',
                fontWeight: 800, fontSize: '0.9rem',
                cursor: (!file || !name.trim() || submitting) ? 'default' : 'pointer',
                fontFamily: 'var(--font)',
              }}
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} strokeWidth={2.2} />}
              {submitting ? 'Submitting…' : 'Submit template'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

const iconBtn: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 8, border: 'none', cursor: 'pointer',
  background: 'var(--bg-2)', color: 'var(--text-2)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
}
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '0.65rem 0.85rem',
  borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
  background: 'var(--bg-2)', color: 'var(--text-1)',
  fontFamily: 'var(--font)', fontSize: '0.92rem', outline: 'none',
  boxSizing: 'border-box',
}
const secondaryBtn: React.CSSProperties = {
  padding: '0.7rem', borderRadius: 'var(--r-lg)',
  border: '1px solid var(--sep-2)', background: 'transparent',
  color: 'var(--text-2)', fontWeight: 700, fontSize: '0.88rem',
  cursor: 'pointer', fontFamily: 'var(--font)',
}

export default MemeUploadModal
