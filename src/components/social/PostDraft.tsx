import React, { useState, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'
import { appEvents } from '../../events'
import { hapticLight, hapticSuccess, hapticError } from '../../hooks/useHaptics'
import { motion } from 'framer-motion'
import { User, ShieldCheck, Image, X, Loader2, Send } from 'lucide-react'
import { compressImage } from '../../lib/imageCompression'

interface PostDraftProps {
  campusId: string
  onPostCreated: () => void
  initialExpanded?: boolean
}

const PostDraft: React.FC<PostDraftProps> = ({ campusId, onPostCreated, initialExpanded = false }) => {
  const { user, profile } = useAuth()
  const { showToast } = useToast()
  const [isExpanded, setIsExpanded] = useState(initialExpanded)
  const [content, setContent] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [loading, setLoading] = useState(false)
  const [media, setMedia] = useState<{ url: string; type: 'image' | 'video' } | null>(null)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!user || (!content.trim() && !media)) return

    hapticLight()
    setLoading(true)

    const tempId = `temp-${Date.now()}`
    const campusId_ = (campusId === 'home' || campusId === 'global') ? null : campusId

    appEvents.emit('post:optimistic', {
      id: tempId,
      user_id: user.id,
      campus_id: campusId_,
      content: content.trim(),
      is_anonymous: isAnonymous,
      alias_name: isAnonymous ? (profile?.alias_name ?? 'Anonymous') : null,
      media_url: media?.url ?? null,
      media_type: media?.type ?? null,
      created_at: new Date().toISOString(),
      users: { username: profile?.username ?? 'You' },
      _optimistic: true,
    })

    setContent('')
    setMedia(null)
    setIsExpanded(false)
    onPostCreated()

    const { error } = await supabase.from('posts').insert({
      user_id: user.id,
      campus_id: campusId_,
      content: content.trim(),
      is_anonymous: isAnonymous,
      alias_name: isAnonymous ? profile?.alias_name : null,
      media_url: media?.url ?? null,
      media_type: media?.type ?? null,
    })

    if (error) {
      hapticError()
      showToast('Failed to post. Check your connection and try again.', 'error')
    } else {
      hapticSuccess()
      showToast('Posted.', 'success')
    }

    setLoading(false)
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setUploadingMedia(true)
    const compressed = await compressImage(file)
    const filePath = `${user.id}/${Math.random()}.${compressed.name.split('.').pop()}`
    const { error } = await supabase.storage.from('post-media').upload(filePath, compressed)
    if (!error) {
      const { data: { publicUrl } } = supabase.storage.from('post-media').getPublicUrl(filePath)
      setMedia({ url: publicUrl, type: file.type.startsWith('image/') ? 'image' : 'video' })
    }
    setUploadingMedia(false)
  }

  if (!isExpanded) {
    return (
      <div
        onClick={() => { setIsExpanded(true); hapticLight() }}
        style={{
          background: 'var(--bg-2)', padding: '0.75rem 1rem',
          borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
          display: 'flex', alignItems: 'center', gap: '0.75rem',
          cursor: 'text', marginBottom: '0.75rem',
          transition: 'border-color var(--t-fast)',
        }}
        onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--sep)'}
        onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--sep-2)'}
      >
        <div style={{ width: 32, height: 32, borderRadius: 'var(--r-pill)', background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-3)', flexShrink: 0 }}>
          <User size={16} strokeWidth={2} />
        </div>
        <span style={{ flex: 1, fontSize: '0.9rem', color: 'var(--text-3)' }}>Share a thought…</span>
        <Image size={16} strokeWidth={2} color="var(--text-4)" />
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
      style={{
        background: 'var(--bg-2)', padding: '1.25rem',
        borderRadius: 'var(--r-lg)', border: '1px solid var(--sep)',
        marginBottom: '0.75rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem' }}>
        <span style={{ fontSize: '0.88rem', fontWeight: '600', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>New post</span>
        <button onClick={() => setIsExpanded(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', padding: '0.25rem' }}>
          <X size={16} strokeWidth={2} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <textarea
          placeholder="Share a thought…"
          value={content}
          onChange={e => setContent(e.target.value)}
          autoFocus
          required={!media}
          style={{
            width: '100%', height: media ? 80 : 140, border: 'none', outline: 'none',
            fontSize: '0.95rem', resize: 'none', fontFamily: 'var(--font)',
            color: 'var(--text-1)', background: 'var(--bg-3)',
            padding: '0.875rem 1rem', borderRadius: 'var(--r-lg)',
            lineHeight: '1.6', letterSpacing: 'var(--tracking)',
          }}
        />

        {media && (
          <div style={{ position: 'relative', marginTop: '0.75rem', borderRadius: 'var(--r-lg)', overflow: 'hidden', border: '1px solid var(--sep-2)' }}>
            <button
              type="button" onClick={() => setMedia(null)}
              style={{
                position: 'absolute', top: '0.5rem', right: '0.5rem',
                background: 'rgba(0,0,0,0.6)', color: 'white',
                border: 'none', borderRadius: 'var(--r-pill)',
                width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', zIndex: 10,
              }}
            >
              <X size={12} strokeWidth={2} />
            </button>
            {media.type === 'image'
              ? <img src={media.url} style={{ width: '100%', display: 'block' }} alt="" />
              : <video src={media.url} controls style={{ width: '100%', display: 'block' }} />}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.875rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,video/*" style={{ display: 'none' }} />
            <button
              type="button" disabled={uploadingMedia} onClick={() => fileInputRef.current?.click()}
              style={{
                padding: '0.5rem', background: 'var(--bg-3)', border: 'none',
                borderRadius: 'var(--r-sm)', color: 'var(--text-2)', cursor: 'pointer',
                display: 'flex', alignItems: 'center', transition: 'background var(--t-fast)',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-4)'}
              onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-3)'}
            >
              <Image size={16} strokeWidth={2} />
            </button>
            <div style={{ width: 1, height: 16, background: 'var(--sep-2)' }} />
            <button
              type="button" onClick={() => setIsAnonymous(v => !v)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                padding: '0.4rem 0.8rem', borderRadius: 'var(--r-pill)',
                border: '1px solid var(--sep-2)',
                background: isAnonymous ? 'var(--bg-3)' : 'transparent',
                color: isAnonymous ? 'var(--text-1)' : 'var(--text-3)',
                cursor: 'pointer', fontSize: '0.8rem', fontWeight: '500',
                fontFamily: 'var(--font)', transition: 'all var(--t-fast)',
              }}
            >
              {isAnonymous ? <ShieldCheck size={14} strokeWidth={2} /> : <User size={14} strokeWidth={2} />}
              {isAnonymous ? profile?.alias_name ?? 'Anonymous' : 'Public'}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || uploadingMedia || (!content.trim() && !media)}
            style={{
              background: (loading || uploadingMedia || (!content.trim() && !media)) ? 'var(--bg-4)' : 'var(--accent)',
              color: (loading || uploadingMedia || (!content.trim() && !media)) ? 'var(--text-3)' : 'var(--accent-fg)',
              border: 'none', padding: '0.6rem 1.4rem',
              borderRadius: 'var(--r-pill)', fontWeight: '600',
              cursor: (loading || uploadingMedia || (!content.trim() && !media)) ? 'default' : 'pointer',
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              fontSize: '0.875rem', fontFamily: 'var(--font)',
              transition: 'background var(--t-fast)', letterSpacing: 'var(--tracking)',
            }}
          >
            {loading
              ? <Loader2 size={14} strokeWidth={2} className="animate-spin" />
              : <Send size={14} strokeWidth={2} />}
            {loading ? 'Posting…' : 'Post'}
          </button>
        </div>
      </form>
    </motion.div>
  )
}

export default PostDraft
