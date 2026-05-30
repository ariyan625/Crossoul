import React, { useRef, useState } from 'react'
import { Camera, ImagePlus, Trash2, Loader2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'
import { compressImage } from '../../lib/imageCompression'

export interface OwnedCafe { id: string; cover_url?: string | null; photos?: string[] | null; name?: string }

const PhotosTab: React.FC<{ cafe: OwnedCafe; onChange: (patch: Partial<OwnedCafe>) => void }> = ({ cafe, onChange }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const coverRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const [busyCover, setBusyCover] = useState(false)
  const [busyGallery, setBusyGallery] = useState(false)

  const upload = async (file: File): Promise<string | null> => {
    if (!user) return null
    const compressed = await compressImage(file).catch(() => file)
    const ext = (compressed.name || file.name).split('.').pop() || 'jpg'
    const name = `${user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const { error } = await supabase.storage.from('cafe-media').upload(name, compressed)
    if (error) { showToast('Upload failed', 'error'); return null }
    return supabase.storage.from('cafe-media').getPublicUrl(name).data.publicUrl
  }

  const onCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return
    setBusyCover(true)
    const url = await upload(f)
    if (url) { await supabase.from('cafes').update({ cover_url: url }).eq('id', cafe.id); onChange({ cover_url: url }); showToast('Cover updated', 'success') }
    setBusyCover(false)
  }
  const onGallery = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files; if (!files?.length) return
    setBusyGallery(true)
    const urls: string[] = []
    for (let i = 0; i < files.length; i++) { const u = await upload(files[i]); if (u) urls.push(u) }
    const next = [...(cafe.photos ?? []), ...urls]
    await supabase.from('cafes').update({ photos: next }).eq('id', cafe.id)
    onChange({ photos: next }); setBusyGallery(false)
  }
  const removePhoto = async (i: number) => {
    const next = (cafe.photos ?? []).filter((_, idx) => idx !== i)
    await supabase.from('cafes').update({ photos: next }).eq('id', cafe.id)
    onChange({ photos: next })
  }

  return (
    <div className="cx-cafe-pad" style={{ paddingBottom: '6rem' }}>
      <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-1)', letterSpacing: '-0.02em' }}>Photos</h2>

      {/* Cover */}
      <p style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-3)', margin: '0 0 0.5rem 0.25rem' }}>Cover</p>
      <input ref={coverRef} type="file" accept="image/*" hidden onChange={onCover} />
      <button onClick={() => !busyCover && coverRef.current?.click()} className="cx-card"
        style={{ position: 'relative', width: '100%', height: 180, borderRadius: 'var(--r-xl)', overflow: 'hidden', border: '1px solid var(--sep-2)', cursor: 'pointer', padding: 0, background: cafe.cover_url ? `center/cover no-repeat url(${cafe.cover_url})` : 'var(--bg-3)' }}>
        <span style={{ position: 'absolute', right: 12, bottom: 12, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, background: 'rgba(0,0,0,0.55)', color: '#fff', fontSize: '0.74rem', fontWeight: 700 }}>
          {busyCover ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />} {cafe.cover_url ? 'Change' : 'Add cover'}
        </span>
      </button>

      {/* Gallery */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '1.25rem 0 0.5rem' }}>
        <p style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-3)', margin: '0 0 0 0.25rem' }}>Gallery</p>
        <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={onGallery} />
        <button onClick={() => !busyGallery && galleryRef.current?.click()} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '0 0.8rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'var(--bg-2)', color: 'var(--text-1)', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}>
          {busyGallery ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />} Add
        </button>
      </div>
      {(cafe.photos ?? []).length === 0 ? (
        <div className="cx-card" style={{ padding: '1.5rem', borderRadius: 'var(--r-xl)', textAlign: 'center', color: 'var(--text-3)', fontSize: '0.84rem' }}>No gallery photos yet.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {(cafe.photos ?? []).map((url, i) => (
            <div key={i} style={{ position: 'relative', aspectRatio: '1', borderRadius: 'var(--r-lg)', overflow: 'hidden', border: '1px solid var(--sep-2)' }}>
              <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              <button onClick={() => removePhoto(i)} style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,0.6)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default PhotosTab
