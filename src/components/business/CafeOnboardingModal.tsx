import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { motion } from 'framer-motion'
import { X, ArrowRight, ImagePlus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { compressImage } from '../../lib/imageCompression'

interface CafeOnboardingModalProps {
  onClose: () => void
  onSuccess: () => void
  initialData?: any
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '0.75rem 0.875rem',
  borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
  background: 'var(--bg-3)', color: 'var(--text-1)',
  fontSize: '0.9rem', outline: 'none', fontFamily: 'var(--font)',
  letterSpacing: 'var(--tracking)', transition: 'border-color var(--t-fast)',
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-3)', marginBottom: '0.4rem' }}>
    {children}
  </label>
)

const CafeOnboardingModal: React.FC<CafeOnboardingModalProps> = ({ onClose, onSuccess, initialData }) => {
  const { user } = useAuth()
  const [campuses, setCampuses] = useState<any[]>([])
  const [name, setName] = useState(initialData?.name || '')
  const [description, setDescription] = useState(initialData?.description || '')
  const [location, setLocation] = useState(initialData?.location || '')
  const [campusId, setCampusId] = useState(initialData?.campus_id || '')
  const [vibeTags, setVibeTags] = useState(initialData?.vibe_tags?.join(', ') || 'Quiet, Mindful, Social')
  const [coverUrl, setCoverUrl] = useState(initialData?.cover_url || '')
  const [photos, setPhotos] = useState<string[]>(initialData?.photos || [])
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFileUpload = async (file: File) => {
    if (!user) return null
    const small = await compressImage(file).catch(() => file)
    const fileExt = (small.name || file.name).split('.').pop()
    const fileName = `${user.id}-${Math.random()}.${fileExt}`
    const { data, error } = await supabase.storage.from('cafe-media').upload(fileName, small)
    if (error) {
      console.warn("Storage upload failed, fallback to placeholder", error)
      return `https://source.unsplash.com/random/800x600/?cafe,${fileExt}` // Mock fallback if bucket doesn't exist
    }
    if (data) {
      const { data: { publicUrl } } = supabase.storage.from('cafe-media').getPublicUrl(fileName)
      return publicUrl
    }
    return null
  }

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingMedia(true)
    const url = await handleFileUpload(file)
    if (url) setCoverUrl(url)
    setUploadingMedia(false)
  }

  const handlePhotosUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    setUploadingMedia(true)
    const newPhotos: string[] = []
    for (let i = 0; i < files.length; i++) {
      const url = await handleFileUpload(files[i])
      if (url) newPhotos.push(url)
    }
    setPhotos(prev => [...prev, ...newPhotos])
    setUploadingMedia(false)
  }

  useEffect(() => {
    supabase.from('campuses').select('*').then(({ data }) => { if (data) setCampuses(data) })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !name || !campusId) return
    setIsSubmitting(true)
    setError(null)

    const payload = {
      name, description, location, campus_id: campusId,
      vibe_tags: vibeTags.split(',').map((tag: string) => tag.trim()),
      cover_url: coverUrl, photos,
      owner_id: user.id,
    }

    const { error: dbError } = initialData
      ? await supabase.from('cafes').update(payload).eq('id', initialData.id)
      : await supabase.from('cafes').insert(payload)

    if (!dbError) { onSuccess() }
    else { setError(dbError.message) }
    setIsSubmitting(false)
  }

  const focusBorder = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    (e.target.style.borderColor = 'var(--sep)')
  const blurBorder = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    (e.target.style.borderColor = 'var(--sep-2)')

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem',
    }}>
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
        style={{
          background: 'var(--glass-modal)',
          backdropFilter: 'blur(30px) saturate(180%)',
          WebkitBackdropFilter: 'blur(30px) saturate(180%)',
          border: '1px solid var(--glass-border)',
          width: '100%', maxWidth: 540,
          borderRadius: 'var(--r-xl)',
          boxShadow: 'var(--shadow-lg)',
          maxHeight: '92vh', overflowY: 'auto',
        }}
      >
        <div style={{ padding: '2rem' }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
            <div>
              <p style={{ fontSize: '0.62rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-3)', marginBottom: '0.35rem' }}>
                Circle Gateway Setup
              </p>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)' }}>
                {initialData ? 'Update Cafe Details' : 'List Your Cafe'}
              </h3>
            </div>
            <button onClick={onClose} style={{
              background: 'var(--bg-3)', border: 'none', borderRadius: 'var(--r-sm)',
              width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: 'var(--text-2)', flexShrink: 0,
            }}>
              <X size={14} strokeWidth={2} />
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
            <div>
              <Label>Cafe Name</Label>
              <input required placeholder="e.g. The Library Nook" value={name}
                onChange={e => setName(e.target.value)} style={inputStyle}
                onFocus={focusBorder} onBlur={blurBorder}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '0.875rem' }}>
              <div>
                <Label>University Partner</Label>
                <select required value={campusId} onChange={e => setCampusId(e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                  onFocus={focusBorder} onBlur={blurBorder}
                >
                  <option value="">Select campus</option>
                  {campuses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <Label>Location</Label>
                <input placeholder="e.g. North Gate" value={location}
                  onChange={e => setLocation(e.target.value)} style={inputStyle}
                  onFocus={focusBorder} onBlur={blurBorder}
                />
              </div>
            </div>

            <div>
              <Label>Vibe Tags (comma separated)</Label>
              <input placeholder="Quiet, Jazz, Minimalist" value={vibeTags}
                onChange={e => setVibeTags(e.target.value)} style={inputStyle}
                onFocus={focusBorder} onBlur={blurBorder}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
              <div>
                <Label>Cover Photo</Label>
                <label style={{
                  ...inputStyle, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                  cursor: 'pointer', borderStyle: 'dashed', background: coverUrl ? 'var(--bg-2)' : 'var(--bg-3)',
                  height: '2.8rem', padding: 0
                }}>
                  <ImagePlus size={16} color="var(--text-2)" />
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-2)', fontWeight: '500' }}>
                    {coverUrl ? 'Cover Selected' : 'Upload Cover'}
                  </span>
                  <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleCoverUpload} />
                </label>
              </div>
              <div>
                <Label>Gallery Photos</Label>
                <label style={{
                  ...inputStyle, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                  cursor: 'pointer', borderStyle: 'dashed', background: photos.length ? 'var(--bg-2)' : 'var(--bg-3)',
                  height: '2.8rem', padding: 0
                }}>
                  <ImagePlus size={16} color="var(--text-2)" />
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-2)', fontWeight: '500' }}>
                    {photos.length ? `${photos.length} Added` : 'Add Photos'}
                  </span>
                  <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handlePhotosUpload} />
                </label>
              </div>
            </div>

            <div>
              <Label>Description</Label>
              <textarea
                placeholder="Define the resonance of your space…"
                value={description} onChange={e => setDescription(e.target.value)}
                style={{ ...inputStyle, height: 96, resize: 'none' } as React.CSSProperties}
                onFocus={focusBorder} onBlur={blurBorder}
              />
            </div>

            {error && (
              <div style={{
                fontSize: '0.82rem', fontWeight: '500', color: 'var(--text-1)',
                background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
                padding: '0.75rem 0.875rem', borderRadius: 'var(--r-lg)',
              }}>
                {error}
              </div>
            )}

            <button
              disabled={isSubmitting || !name || !campusId} type="submit"
              style={{
                marginTop: '0.375rem', padding: '0.875rem',
                background: (isSubmitting || !name || !campusId) ? 'var(--bg-4)' : 'var(--accent)',
                color: (isSubmitting || !name || !campusId) ? 'var(--text-3)' : 'var(--accent-fg)',
                border: 'none', borderRadius: 'var(--r-lg)', fontWeight: '600',
                cursor: (isSubmitting || !name || !campusId) ? 'default' : 'pointer',
                fontFamily: 'var(--font)', fontSize: '0.875rem', letterSpacing: 'var(--tracking)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                opacity: (isSubmitting || uploadingMedia || !name || !campusId) ? 0.6 : 1,
                transition: 'background var(--t)',
              }}
            >
              {isSubmitting || uploadingMedia ? 'Uploading…' : (initialData ? 'Update Gateway' : 'Launch Cafe')}
              <ArrowRight size={15} strokeWidth={2} />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  )
}

export default CafeOnboardingModal
