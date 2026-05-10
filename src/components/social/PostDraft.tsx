import React, { useState, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'
import { appEvents } from '../../events'
import { hapticLight, hapticSuccess, hapticError } from '../../hooks/useHaptics'
import { track } from '../../lib/analytics'
import { motion, AnimatePresence } from 'framer-motion'
import { User, ShieldCheck, Image, X, Loader2, Send, BarChart2, Clock, FlameKindling, Plus, Trash2 } from 'lucide-react'
import { compressImage } from '../../lib/imageCompression'

function checkVideoDuration(file: File, maxSeconds: number): Promise<boolean> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    // Fail-open: if metadata can't be read within 5s, let the upload attempt
    const cleanup = (result: boolean) => { URL.revokeObjectURL(url); resolve(result) }
    const timer = setTimeout(() => cleanup(true), 5000)
    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      clearTimeout(timer)
      const dur = video.duration
      // Fail-open if duration is Infinity/NaN (some formats report this before fully buffered)
      cleanup(!isFinite(dur) || dur <= maxSeconds)
    }
    video.onerror = () => { clearTimeout(timer); cleanup(true) }
    video.src = url
  })
}

interface PostDraftProps {
  campusId: string
  onPostCreated: () => void
  initialExpanded?: boolean
  circleId?: string
}

type DraftMode = 'post' | 'poll' | 'capsule' | 'confession'

const PostDraft: React.FC<PostDraftProps> = ({ campusId, onPostCreated, initialExpanded = false, circleId }) => {
  const { user, profile } = useAuth()
  const { showToast } = useToast()
  const isMobile = window.innerWidth < 768
  const [isExpanded, setIsExpanded] = useState(initialExpanded)
  const [mode, setMode] = useState<DraftMode>('post')
  const [content, setContent] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [loading, setLoading] = useState(false)
  const [media, setMedia] = useState<{ url: string; type: 'image' | 'video' } | null>(null)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [pollOptions, setPollOptions] = useState(['', ''])
  const [pollEndsAt, setPollEndsAt] = useState('')
  const [publishAt, setPublishAt] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const pickingFileRef = useRef(false)

  const reset = () => {
    setContent(''); setMedia(null); setMode('post')
    setPollOptions(['', '']); setPollEndsAt(''); setPublishAt('')
    setIsAnonymous(false); setIsExpanded(false)
  }

  const canSubmit = () => {
    if (loading || uploadingMedia) return false
    if (mode === 'poll') return content.trim().length > 0 && pollOptions.filter(o => o.trim()).length >= 2
    return !!content.trim() || !!media
  }

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault()
    if (!user || !canSubmit()) return
    hapticLight()
    setLoading(true)

    const campusId_ = (campusId === 'home' || campusId === 'global') ? null : campusId
    const postType = mode === 'confession' ? 'confession' : mode === 'poll' ? 'poll' : 'post'
    const isAnon = mode === 'confession' ? true : isAnonymous
    const capsuleDate = mode === 'capsule' && publishAt ? new Date(publishAt).toISOString() : null

    appEvents.emit('post:optimistic', {
      id: `temp-${Date.now()}`,
      user_id: user.id, campus_id: campusId_,
      content: content.trim(), is_anonymous: isAnon,
      alias_name: isAnon ? (profile?.alias_name ?? 'Anonymous') : null,
      media_url: media?.url ?? null, media_type: media?.type ?? null,
      created_at: new Date().toISOString(),
      users: { username: profile?.username ?? 'You' },
      post_type: postType, publish_at: capsuleDate,
      _optimistic: true,
    })

    reset()
    onPostCreated()

    const { data: post, error } = await supabase.from('posts').insert({
      user_id: user.id, campus_id: campusId_,
      circle_id: circleId || null,
      content: content.trim() || null,
      is_anonymous: isAnon,
      alias_name: isAnon ? profile?.alias_name : null,
      media_url: media?.url ?? null, media_type: media?.type ?? null,
      post_type: postType,
      publish_at: capsuleDate,
    }).select('id').single()

    if (error) {
      hapticError()
      showToast('Failed to post.', 'error')
      appEvents.emit('post:failed')
    } else if (post && mode === 'poll') {
      const validOptions = pollOptions.filter(o => o.trim()).map(text => ({ text: text.trim(), votes: 0 }))
      await supabase.from('post_polls').insert({
        post_id: post.id,
        options: validOptions,
        ends_at: pollEndsAt ? new Date(pollEndsAt).toISOString() : null,
      })
      appEvents.emit('post:confirmed', post.id)
      hapticSuccess()
      showToast('Poll posted!', 'success')
      track('post_created', { type: 'poll', anonymous: isAnon })
    } else if (post) {
      appEvents.emit('post:confirmed', post.id)
      hapticSuccess()
      showToast(mode === 'capsule' ? 'Time capsule sealed.' : 'Posted.', 'success')
      track('post_created', { type: mode, anonymous: isAnon, has_media: !!media })
    }
    setLoading(false)
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    // Block backdrop from resetting the form while file is being processed
    pickingFileRef.current = true
    setUploadingMedia(true)

    if (fileInputRef.current) fileInputRef.current.value = ''

    const ext = (file.name.split('.').pop() ?? '').toLowerCase()
    const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'avi', '3gp', 'm4v', 'mkv']
    // Detect by MIME type first, fall back to extension (Android often sends empty type)
    const isVideo = file.type.startsWith('video/') || VIDEO_EXTS.includes(ext)
    const isGif   = file.type === 'image/gif'     || ext === 'gif'
    // Derive a reliable MIME type for the upload
    const mimeType = file.type || (isVideo ? 'video/mp4' : isGif ? 'image/gif' : 'image/jpeg')

    if (isVideo) {
      const ok = await checkVideoDuration(file, 30)
      if (!ok) { showToast('Video must be 30 seconds or less.', 'error'); pickingFileRef.current = false; setUploadingMedia(false); return }
    }

    try {
      const toUpload = (isGif || isVideo) ? file : await compressImage(file)
      const filePath = `${user.id}/${Date.now()}.${ext || 'bin'}`
      const { error } = await supabase.storage.from('post-media').upload(filePath, toUpload, {
        contentType: mimeType,
      })
      if (error) {
        console.error('[upload]', error.message, error)
        showToast(`Upload failed: ${error.message}`, 'error')
      } else {
        const { data: { publicUrl } } = supabase.storage.from('post-media').getPublicUrl(filePath)
        setMedia({ url: publicUrl, type: isVideo ? 'video' : 'image' })
      }
    } catch (err: any) {
      console.error('[upload caught]', err)
      showToast('Upload failed. Try again.', 'error')
    } finally {
      setUploadingMedia(false)
      pickingFileRef.current = false
    }
  }

  // Collapsed → floating action button (Twitter/Reddit style)
  if (!isExpanded) {
    return (
      <button
        type="button"
        onClick={() => { setIsExpanded(true); hapticLight() }}
        aria-label="New post"
        style={{
          position: 'fixed',
          right: 'max(1rem, env(safe-area-inset-right))',
          bottom: `calc(${isMobile ? '92px' : '24px'} + env(safe-area-inset-bottom, 0px))`,
          width: 56, height: 56, borderRadius: '50%',
          background: 'linear-gradient(135deg, #7C3AED, #EC4899)',
          color: '#fff', border: 'none', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 8px 24px rgba(124,58,237,0.45), 0 2px 6px rgba(0,0,0,0.18)',
          zIndex: 320,
          transition: 'transform 0.15s ease, box-shadow 0.15s ease',
        }}
        onMouseDown={e => (e.currentTarget as HTMLButtonElement).style.transform = 'scale(0.92)'}
        onMouseUp={e => (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)'}
        onMouseLeave={e => (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)'}
      >
        <Plus size={26} strokeWidth={2.5} />
      </button>
    )
  }

  const modeColor: Record<DraftMode, string> = {
    post: 'var(--accent)',
    poll: '#7C3AED',
    capsule: '#F59E0B',
    confession: '#EF4444',
  }
  const modeLabel: Record<DraftMode, string> = {
    post: 'New post',
    poll: 'Poll',
    capsule: 'Time Capsule',
    confession: 'Confession',
  }
  const modeHelper: Record<DraftMode, string> = {
    post: 'Start with a thought, question, or campus observation.',
    poll: 'Ask the circle to choose. Great for plans, debates, and quick reads.',
    capsule: 'Write something that unlocks later for your future self or circle.',
    confession: 'Anonymous by default. Use it for honest, sensitive thoughts.',
  }

  const formInner = (
    <>
      {/* Drag handle (mobile only) */}
      {isMobile && (
        <div style={{ width: 36, height: 4, background: 'var(--sep)', borderRadius: 99, margin: '-0.25rem auto 1rem' }} />
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem' }}>
        <div>
          <span style={{ fontSize: '0.88rem', fontWeight: '700', color: modeColor[mode], letterSpacing: 'var(--tracking)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            {mode === 'post' && <Send size={13} strokeWidth={2} />}
            {mode === 'poll' && <BarChart2 size={13} strokeWidth={2} />}
            {mode === 'capsule' && <Clock size={13} strokeWidth={2} />}
            {mode === 'confession' && <FlameKindling size={13} strokeWidth={2} />}
            {modeLabel[mode]}
          </span>
          <p style={{ margin: '0.25rem 0 0', color: 'var(--text-3)', fontSize: '0.74rem', lineHeight: 1.45 }}>
            {modeHelper[mode]}
          </p>
        </div>
        <button onClick={reset} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', padding: '0.25rem' }}>
          <X size={16} strokeWidth={2} />
        </button>
      </div>

      {/* Prompt chips */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem', marginBottom: '0.875rem' }}>
        {['Study bridge?', 'Hot campus take', 'Cafe plan?'].map(prompt => (
          <button
            key={prompt}
            type="button"
            onClick={() => setContent(prev => prev || prompt)}
            style={{
              minHeight: 36,
              border: '1px solid var(--sep-2)',
              background: 'var(--bg-3)',
              color: 'var(--text-2)',
              borderRadius: 'var(--r-lg)',
              cursor: 'pointer',
              fontSize: '0.72rem',
              fontWeight: '600',
              fontFamily: 'var(--font)',
              padding: '0.35rem 0.45rem',
            }}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Mode tabs */}
      <div style={{ display: 'flex', gap: '0.375rem', marginBottom: '0.875rem', flexWrap: 'wrap' }}>
        {(['post', 'poll', 'capsule'] as DraftMode[]).map(m => (
          <button key={m} onClick={() => setMode(m)} style={{
            padding: '0.3rem 0.65rem', borderRadius: 'var(--r-pill)',
            border: `1px solid ${mode === m ? modeColor[m] : 'var(--sep-2)'}`,
            background: mode === m ? modeColor[m] + '18' : 'transparent',
            color: mode === m ? modeColor[m] : 'var(--text-3)',
            fontSize: '0.75rem', fontWeight: '600', cursor: 'pointer',
            fontFamily: 'var(--font)', display: 'flex', alignItems: 'center', gap: '0.3rem',
            transition: 'all 0.15s',
          }}>
            {m === 'post' && <Send size={11} strokeWidth={2} />}
            {m === 'poll' && <BarChart2 size={11} strokeWidth={2} />}
            {m === 'capsule' && <Clock size={11} strokeWidth={2} />}
            {m === 'post' ? 'Post' : m === 'poll' ? 'Poll' : 'Capsule'}
          </button>
        ))}
        <button onClick={() => setMode(mode === 'confession' ? 'post' : 'confession')} style={{
          padding: '0.3rem 0.65rem', borderRadius: 'var(--r-pill)',
          border: `1px solid ${mode === 'confession' ? modeColor.confession : 'var(--sep-2)'}`,
          background: mode === 'confession' ? 'rgba(239,68,68,0.12)' : 'transparent',
          color: mode === 'confession' ? modeColor.confession : 'var(--text-3)',
          fontSize: '0.75rem', fontWeight: '600', cursor: 'pointer',
          fontFamily: 'var(--font)', display: 'flex', alignItems: 'center', gap: '0.3rem',
          transition: 'all 0.15s',
        }}>
          <FlameKindling size={11} strokeWidth={2} /> Confess
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <textarea
          placeholder={
            mode === 'poll' ? 'What are you polling about?' :
            mode === 'capsule' ? 'Write a message to your future self or circle…' :
            mode === 'confession' ? 'This is anonymous. Say it.' :
            'Share a thought…'
          }
          value={content}
          onChange={e => setContent(e.target.value)}
          autoFocus
          style={{
            width: '100%', height: media ? 60 : mode === 'poll' ? 72 : 110,
            border: 'none', outline: 'none',
            fontSize: '0.95rem', resize: 'none', fontFamily: 'var(--font)',
            color: 'var(--text-1)', background: 'var(--bg-3)',
            padding: '0.875rem 1rem', borderRadius: 'var(--r-lg)',
            lineHeight: '1.6', letterSpacing: 'var(--tracking)',
            boxSizing: 'border-box',
          }}
        />

        <AnimatePresence>
          {mode === 'poll' && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
              <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {pollOptions.map((opt, i) => (
                  <div key={i} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <div style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid var(--sep)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: '0.65rem', fontWeight: '700', color: 'var(--text-3)' }}>
                      {String.fromCharCode(65 + i)}
                    </div>
                    <input
                      placeholder={`Option ${String.fromCharCode(65 + i)}`}
                      value={opt}
                      onChange={e => setPollOptions(prev => prev.map((o, j) => j === i ? e.target.value : o))}
                      style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'var(--bg-3)', color: 'var(--text-1)', fontSize: '0.875rem', outline: 'none', fontFamily: 'var(--font)' }}
                    />
                    {pollOptions.length > 2 && (
                      <button type="button" onClick={() => setPollOptions(prev => prev.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: '0.25rem', display: 'flex' }}>
                        <Trash2 size={13} strokeWidth={2} />
                      </button>
                    )}
                  </div>
                ))}
                {pollOptions.length < 4 && (
                  <button type="button" onClick={() => setPollOptions(prev => [...prev, ''])} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.625rem', background: 'none', border: '1px dashed var(--sep-2)', borderRadius: 'var(--r-lg)', color: 'var(--text-3)', cursor: 'pointer', fontSize: '0.8rem', fontFamily: 'var(--font)', width: 'fit-content' }}>
                    <Plus size={12} strokeWidth={2} /> Add option
                  </button>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
                  <Clock size={12} strokeWidth={2} color="var(--text-3)" />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>Ends:</span>
                  <input type="datetime-local" value={pollEndsAt} onChange={e => setPollEndsAt(e.target.value)}
                    style={{ fontSize: '0.75rem', background: 'var(--bg-3)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-sm)', padding: '0.25rem 0.5rem', color: 'var(--text-2)', outline: 'none', fontFamily: 'var(--font)' }}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {mode === 'capsule' && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
              <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.625rem 0.875rem', background: 'rgba(245,158,11,0.08)', borderRadius: 'var(--r-lg)', border: '1px solid rgba(245,158,11,0.25)' }}>
                <Clock size={14} strokeWidth={2} color="#F59E0B" />
                <span style={{ fontSize: '0.8rem', color: '#F59E0B', fontWeight: '500', flexShrink: 0 }}>Unlocks on:</span>
                <input
                  type="datetime-local"
                  value={publishAt}
                  min={new Date(Date.now() + 60000).toISOString().slice(0, 16)}
                  onChange={e => setPublishAt(e.target.value)}
                  required={mode === 'capsule'}
                  style={{ flex: 1, fontSize: '0.8rem', background: 'transparent', border: 'none', color: 'var(--text-1)', outline: 'none', fontFamily: 'var(--font)' }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {mode === 'confession' && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
              <div style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', background: 'rgba(239,68,68,0.08)', borderRadius: 'var(--r-lg)', fontSize: '0.75rem', color: 'var(--red)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <ShieldCheck size={12} strokeWidth={2} />
                Posted completely anonymously — no alias, no trace.
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {media && (
          <div style={{ position: 'relative', marginTop: '0.75rem', borderRadius: 'var(--r-lg)', overflow: 'hidden', border: '1px solid var(--sep-2)' }}>
            <button type="button" onClick={() => setMedia(null)} style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', background: 'rgba(0,0,0,0.6)', color: 'white', border: 'none', borderRadius: 'var(--r-pill)', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10 }}>
              <X size={12} strokeWidth={2} />
            </button>
            {media.type === 'image'
              ? <img src={media.url} style={{ width: '100%', display: 'block' }} alt="" />
              : <video src={media.url} controls style={{ width: '100%', display: 'block' }} />}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.875rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            {mode !== 'poll' && mode !== 'confession' && (
              <>
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,video/*" style={{ display: 'none' }} />
                <button type="button" disabled={uploadingMedia} onClick={() => fileInputRef.current?.click()} style={{ padding: '0.5rem', background: 'var(--bg-3)', border: 'none', borderRadius: 'var(--r-sm)', color: 'var(--text-2)', cursor: 'pointer', display: 'flex', alignItems: 'center', transition: 'background var(--t-fast)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-4)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-3)'}>
                  <Image size={16} strokeWidth={2} />
                </button>
                <div style={{ width: 1, height: 16, background: 'var(--sep-2)' }} />
              </>
            )}
            {mode !== 'confession' && (
              <button type="button" onClick={() => setIsAnonymous(v => !v)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem', borderRadius: 'var(--r-pill)', border: '1px solid var(--sep-2)', background: isAnonymous ? 'var(--bg-3)' : 'transparent', color: isAnonymous ? 'var(--text-1)' : 'var(--text-3)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '500', fontFamily: 'var(--font)', transition: 'all var(--t-fast)' }}>
                {isAnonymous ? <ShieldCheck size={14} strokeWidth={2} /> : <User size={14} strokeWidth={2} />}
                {isAnonymous ? profile?.alias_name ?? 'Anonymous' : 'Public'}
              </button>
            )}
          </div>

          <button type="submit" disabled={!canSubmit()} style={{
            background: canSubmit() ? modeColor[mode] : 'var(--bg-4)',
            color: canSubmit() ? '#fff' : 'var(--text-3)',
            border: 'none', padding: '0.6rem 1.4rem',
            borderRadius: 'var(--r-pill)', fontWeight: '600',
            cursor: canSubmit() ? 'pointer' : 'default',
            display: 'flex', alignItems: 'center', gap: '0.4rem',
            fontSize: '0.875rem', fontFamily: 'var(--font)',
            transition: 'background 0.2s', letterSpacing: 'var(--tracking)',
          }}>
            {loading ? <Loader2 size={14} strokeWidth={2} className="animate-spin" /> : <Send size={14} strokeWidth={2} />}
            {loading ? 'Posting…' : mode === 'poll' ? 'Launch Poll' : mode === 'capsule' ? 'Seal Capsule' : mode === 'confession' ? 'Confess' : 'Post'}
          </button>
        </div>
      </form>
    </>
  )

  // Mobile: render as bottom sheet overlay so form is always above the nav bar
  if (isMobile) {
    return (
      <>
        {/* Backdrop */}
        <div
          onClick={() => { if (!pickingFileRef.current) reset() }}
          style={{
            position: 'fixed', inset: 0, zIndex: 350,
            background: 'rgba(0,0,0,0.5)',
            backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
          }}
        />
        {/* Sheet */}
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
          onClick={e => e.stopPropagation()}
          style={{
            position: 'fixed',
            left: 0, right: 0, bottom: 0,
            zIndex: 351,
            maxHeight: `calc(100svh - 52px - env(safe-area-inset-top, 0px))`,
            overflowY: 'auto',
            background: 'var(--bg-2)',
            borderRadius: 'var(--r-xl) var(--r-xl) 0 0',
            border: `1px solid ${mode !== 'post' ? modeColor[mode] + '60' : 'var(--sep)'}`,
            borderBottom: 'none',
            padding: `1.25rem 1.25rem calc(80px + env(safe-area-inset-bottom, 0px))`,
          }}
        >
          {formInner}
        </motion.div>
      </>
    )
  }

  // Desktop: inline card
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
      style={{
        background: 'var(--bg-2)', padding: '1.25rem',
        borderRadius: 'var(--r-lg)',
        border: `1px solid ${mode !== 'post' ? modeColor[mode] + '60' : 'var(--sep)'}`,
        marginBottom: '0.75rem',
        transition: 'border-color 0.2s',
      }}
    >
      {formInner}
    </motion.div>
  )
}

export default PostDraft
