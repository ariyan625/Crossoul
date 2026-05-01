import React, { useRef, useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, Camera, Share2, Settings, Edit3, Check, X, Globe, Zap } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { compressImage } from '../lib/imageCompression'
import { useToast } from '../components/shared/Toast'
import DigitalCard from '../components/layout/DigitalCard'
import StatusPicker from '../components/social/StatusPicker'

interface ProfileViewProps {
  onNavigateToSettings?: () => void
}

const ProfileView: React.FC<ProfileViewProps> = ({ onNavigateToSettings }) => {
  const { profile, user, refreshProfile } = useAuth()
  const { showToast } = useToast()

  const avatarInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [hoverAvatar, setHoverAvatar] = useState(false)
  const [hoverCover, setHoverCover] = useState(false)
  const [editingBio, setEditingBio] = useState(false)
  const [bioDraft, setBioDraft] = useState('')
  const [savingBio, setSavingBio] = useState(false)
  const [showStatusPicker, setShowStatusPicker] = useState(false)

  useEffect(() => {
    setBioDraft(profile?.bio ?? '')
  }, [profile?.bio])

  const initials = profile?.username
    ? profile.username.slice(0, 2).toUpperCase()
    : user?.email?.[0]?.toUpperCase() ?? '?'

  // Profile completion ring
  const completionFields = [
    !!profile?.avatar_url,
    !!profile?.bio,
    !!profile?.full_name,
    !!profile?.alias_name,
    !!profile?.cover_url,
  ]
  const completion = Math.round(completionFields.filter(Boolean).length / completionFields.length * 100)
  const RING_R = 46
  const RING_CIRC = 2 * Math.PI * RING_R
  const ringFill = RING_CIRC * completion / 100

  async function uploadPhoto(
    file: File,
    bucket: string,
    field: 'avatar_url' | 'cover_url',
    setPreview: (url: string) => void,
    setUploading: (v: boolean) => void,
  ) {
    if (!user) return
    setUploading(true)
    setPreview(URL.createObjectURL(file))
    try {
      const compressed = await compressImage(file)
      const ext = compressed.name.split('.').pop() ?? 'jpg'
      const path = `${user.id}/${Date.now()}.${ext}`
      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(path, compressed, { upsert: true })
      if (uploadError) throw uploadError
      const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(path)
      const { error: updateError } = await supabase
        .from('users')
        .update({ [field]: publicUrl })
        .eq('id', user.id)
      if (updateError) throw updateError
      await refreshProfile()
      showToast('Photo updated', 'success')
    } catch (err: any) {
      showToast(err?.message ?? 'Upload failed', 'error')
      setPreview('')
    } finally {
      setUploading(false)
    }
  }

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    uploadPhoto(file, 'avatars', 'avatar_url', setAvatarPreview, setUploadingAvatar)
  }

  function handleCoverChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    uploadPhoto(file, 'covers', 'cover_url', setCoverPreview, setUploadingCover)
  }

  async function saveBio() {
    if (!user) return
    setSavingBio(true)
    try {
      const { error } = await supabase
        .from('users')
        .update({ bio: bioDraft.trim() })
        .eq('id', user.id)
      if (error) throw error
      await refreshProfile()
      showToast('Bio saved', 'success')
      setEditingBio(false)
    } catch (err: any) {
      showToast(err?.message ?? 'Failed to save', 'error')
    } finally {
      setSavingBio(false)
    }
  }

  function handleShare() {
    const handle = profile?.username ?? user?.id
    const url = `${window.location.origin}/u/${handle}`
    if (navigator.share) {
      navigator.share({ title: `${profile?.username} on CROSSOUL`, url }).catch(() => {})
    } else {
      navigator.clipboard?.writeText(url)
        .then(() => showToast('Profile link copied', 'success'))
        .catch(() => showToast(`crossoul.app/u/${handle}`, 'success'))
    }
  }

  const avatarSrc = avatarPreview || profile?.avatar_url
  const coverSrc = coverPreview || profile?.cover_url

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
      style={{ maxWidth: 620, margin: '0 auto', paddingBottom: '2rem' }}
    >
      {/* Hidden file inputs */}
      <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
      <input ref={coverInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleCoverChange} />

      {/* ── Hero Card ── */}
      <div style={{
        background: 'var(--bg-2)',
        borderRadius: 'var(--r-xl)',
        border: '1px solid var(--sep-2)',
        overflow: 'hidden',
        marginBottom: '1rem',
        boxShadow: 'var(--shadow-sm)',
      }}>

        {/* Cover — 160px tall */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Change cover photo"
          onClick={() => !uploadingCover && coverInputRef.current?.click()}
          onKeyDown={e => e.key === 'Enter' && !uploadingCover && coverInputRef.current?.click()}
          onMouseEnter={() => setHoverCover(true)}
          onMouseLeave={() => setHoverCover(false)}
          style={{
            height: 160,
            background: coverSrc
              ? `url(${coverSrc}) center/cover no-repeat`
              : 'linear-gradient(135deg, var(--bg-3) 0%, var(--bg-4) 50%, var(--bg-3) 100%)',
            position: 'relative',
            cursor: 'pointer',
          }}
        >
          {!coverSrc && (
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: 0.07,
            }}>
              <Sparkles size={80} color="var(--text-1)" />
            </div>
          )}
          <div style={{
            position: 'absolute', inset: 0,
            background: 'rgba(0,0,0,0.32)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            opacity: (hoverCover || uploadingCover) ? 1 : 0,
            transition: 'opacity 0.18s',
          }}>
            {uploadingCover
              ? <div style={{ width: 22, height: 22, border: '2.5px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
              : <Camera size={24} color="#fff" strokeWidth={1.75} />
            }
          </div>
        </div>

        <div style={{ padding: '0 1.25rem 1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          
          {/* Avatar with completion ring */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Change profile photo"
            onClick={() => !uploadingAvatar && avatarInputRef.current?.click()}
            onKeyDown={e => e.key === 'Enter' && !uploadingAvatar && avatarInputRef.current?.click()}
            onMouseEnter={() => setHoverAvatar(true)}
            onMouseLeave={() => setHoverAvatar(false)}
            style={{ position: 'relative', width: 96, height: 96, flexShrink: 0, cursor: 'pointer', marginTop: -48, marginBottom: '0.75rem' }}
          >
            {/* SVG completion ring */}
            <svg
              viewBox="0 0 104 104"
              style={{
                position: 'absolute',
                inset: -8,
                width: 'calc(100% + 16px)',
                height: 'calc(100% + 16px)',
                pointerEvents: 'none',
                overflow: 'visible',
              }}
            >
              <circle cx="52" cy="52" r={RING_R} fill="none" stroke="var(--sep-2)" strokeWidth="2.5" />
              {completion > 0 && (
                <circle
                  cx="52" cy="52" r={RING_R} fill="none"
                  stroke="var(--text-1)" strokeWidth="2.5"
                  strokeDasharray={`${ringFill} ${RING_CIRC - ringFill}`}
                  strokeDashoffset={RING_CIRC * 0.25}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dasharray 0.8s ease' }}
                />
              )}
            </svg>

            {/* Avatar circle */}
            <div style={{
              width: 96, height: 96, borderRadius: '50%',
              background: avatarSrc ? 'transparent' : 'var(--bg-4)',
              border: '4px solid var(--bg-2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.75rem', fontWeight: '700', color: 'var(--text-1)',
              boxShadow: 'var(--shadow)',
              position: 'relative', overflow: 'hidden',
            }}>
              {avatarSrc
                ? <img src={avatarSrc} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={() => setAvatarPreview('')} />
                : initials
              }
              <div style={{
                position: 'absolute', inset: 0,
                background: 'rgba(0,0,0,0.42)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                opacity: (hoverAvatar || uploadingAvatar) ? 1 : 0,
                transition: 'opacity 0.18s',
              }}>
                {uploadingAvatar
                  ? <div style={{ width: 18, height: 18, border: '2px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
                  : <Camera size={20} color="#fff" strokeWidth={1.75} />
                }
              </div>
            </div>

            {/* Completion badge */}
            {completion < 100 && (
              <div style={{
                position: 'absolute', bottom: -2, right: -2,
                background: 'var(--bg-3)',
                border: '2px solid var(--bg-2)',
                borderRadius: 99,
                padding: '2px 8px',
                fontSize: '0.65rem', fontWeight: 700,
                color: 'var(--text-3)',
                fontFamily: 'var(--font)',
                lineHeight: 1.4,
                whiteSpace: 'nowrap',
              }}>
                {completion}%
              </div>
            )}
          </div>

          {/* Name + meta */}
          <p style={{
            fontWeight: '700',
            fontSize: '1.35rem',
            letterSpacing: 'var(--tracking-tight)',
            color: 'var(--text-1)',
            marginBottom: '0.15rem',
            lineHeight: 1.2,
          }}>
            {profile?.full_name || profile?.username || 'Anonymous'}
          </p>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
            {profile?.username && (
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-3)', fontWeight: '500' }}>
                @{profile.username}
              </p>
            )}
            {profile?.alias_name && (
              <>
                <span style={{ color: 'var(--sep)' }}>•</span>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-3)', fontWeight: '500' }}>
                  ~{profile.alias_name}
                </p>
              </>
            )}
            {profile?.website && (
              <>
                <span style={{ color: 'var(--sep)' }}>•</span>
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontSize: '0.85rem',
                    color: 'var(--chat-out, #2563EB)',
                    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                    textDecoration: 'none', fontWeight: '500'
                  }}
                >
                  <Globe size={12} strokeWidth={2} />
                  {profile.website.replace(/^https?:\/\//, '')}
                </a>
              </>
            )}
          </div>

          {/* Bio — inline editable */}
          <div style={{ width: '100%', maxWidth: 400, marginTop: '0.5rem', marginBottom: '1.5rem' }}>
            <AnimatePresence mode="wait">
              {editingBio ? (
                <motion.div
                  key="editing"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.14 }}
                >
                  <textarea
                    value={bioDraft}
                    onChange={e => setBioDraft(e.target.value.slice(0, 160))}
                    maxLength={160}
                    placeholder="Add a short bio to express yourself…"
                    autoFocus
                    rows={3}
                    style={{
                      width: '100%',
                      background: 'var(--bg-3)',
                      border: '1px solid var(--sep)',
                      borderRadius: 'var(--r-sm)',
                      padding: '0.75rem 1rem',
                      resize: 'none',
                      outline: 'none',
                      fontSize: '0.9rem',
                      color: 'var(--text-1)',
                      fontFamily: 'var(--font)',
                      lineHeight: '1.6',
                      letterSpacing: 'var(--tracking)',
                      boxSizing: 'border-box',
                      textAlign: 'center',
                    }}
                  />
                  <div style={{
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'space-between', marginTop: '0.5rem',
                  }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontFamily: 'var(--font)' }}>
                      {bioDraft.length}/160
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        onClick={() => { setEditingBio(false); setBioDraft(profile?.bio ?? '') }}
                        style={{
                          minHeight: 36, padding: '0 0.875rem',
                          background: 'none',
                          border: '1px solid var(--sep-2)',
                          borderRadius: 'var(--r-sm)', cursor: 'pointer',
                          color: 'var(--text-3)', fontSize: '0.8rem',
                          fontFamily: 'var(--font)', fontWeight: '500',
                          display: 'flex', alignItems: 'center', gap: '0.25rem',
                        }}
                      >
                        <X size={12} /> Cancel
                      </button>
                      <button
                        onClick={saveBio}
                        disabled={savingBio}
                        style={{
                          minHeight: 36, padding: '0 0.875rem',
                          background: 'var(--text-1)',
                          border: 'none', borderRadius: 'var(--r-sm)',
                          cursor: savingBio ? 'default' : 'pointer',
                          color: 'var(--bg)', fontSize: '0.8rem',
                          fontFamily: 'var(--font)', fontWeight: '600',
                          display: 'flex', alignItems: 'center', gap: '0.25rem',
                          opacity: savingBio ? 0.6 : 1,
                          transition: 'opacity 0.15s',
                        }}
                      >
                        <Check size={12} /> Save
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="viewing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                >
                  {profile?.bio ? (
                    <p
                      onClick={() => setEditingBio(true)}
                      title="Tap to edit bio"
                      style={{
                        fontSize: '0.925rem',
                        color: 'var(--text-2)',
                        lineHeight: '1.6',
                        fontWeight: '400',
                        cursor: 'text',
                        margin: 0,
                        padding: '0.2rem 0',
                        transition: 'color 0.15s',
                      }}
                    >
                      {profile.bio}
                    </p>
                  ) : (
                    <button
                      onClick={() => setEditingBio(true)}
                      style={{
                        width: '100%',
                        background: 'var(--bg-3)',
                        border: '1px dashed var(--sep)',
                        borderRadius: 'var(--r-sm)',
                        minHeight: 44, padding: '0.5rem 1rem',
                        cursor: 'pointer',
                        color: 'var(--text-3)',
                        fontSize: '0.85rem',
                        fontFamily: 'var(--font)',
                        letterSpacing: 'var(--tracking)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        gap: '0.5rem',
                        transition: 'all var(--t-fast)',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--text-3)'; e.currentTarget.style.color = 'var(--text-2)' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--sep)'; e.currentTarget.style.color = 'var(--text-3)' }}
                    >
                      <Edit3 size={14} strokeWidth={1.75} />
                      Add a short bio to express yourself
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Status/vibe display */}
          {(profile?.status || profile?.status_emoji) && (
            <button
              onClick={() => setShowStatusPicker(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                padding: '0.4rem 0.875rem', borderRadius: 'var(--r-pill)',
                border: '1px solid var(--sep-2)', background: 'var(--bg-3)',
                color: 'var(--text-1)', cursor: 'pointer', marginBottom: '1rem',
                fontFamily: 'var(--font)', fontSize: '0.85rem', fontWeight: '500',
                transition: 'background var(--t-fast)',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-4)'}
              onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-3)'}
            >
              {profile.status_emoji && <span style={{ fontSize: '1rem' }}>{profile.status_emoji}</span>}
              {profile.status && <span>{profile.status}</span>}
            </button>
          )}

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: '0.5rem', width: '100%', justifyContent: 'center', flexWrap: 'wrap' }}>
            {onNavigateToSettings && (
              <button
                onClick={onNavigateToSettings}
                style={{
                  minHeight: 44, padding: '0 1.25rem', flex: 1, maxWidth: 140,
                  background: 'var(--bg-3)',
                  border: '1px solid var(--sep)',
                  borderRadius: 'var(--r-lg)',
                  cursor: 'pointer',
                  color: 'var(--text-1)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontFamily: 'var(--font)',
                  fontWeight: '600',
                  letterSpacing: 'var(--tracking)',
                  transition: 'background var(--t-fast)',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-4)'}
                onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-3)'}
              >
                <Settings size={14} strokeWidth={2} /> Edit Profile
              </button>
            )}

            <button
              onClick={handleShare}
              style={{
                minHeight: 44, padding: '0 1.25rem', flex: 1, maxWidth: 140,
                background: 'var(--bg-3)',
                border: '1px solid var(--sep-2)',
                borderRadius: 'var(--r-lg)',
                cursor: 'pointer',
                color: 'var(--text-1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                fontSize: '0.85rem',
                fontFamily: 'var(--font)',
                fontWeight: '600',
                letterSpacing: 'var(--tracking)',
                transition: 'background var(--t-fast)',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-4)'}
              onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-3)'}
            >
              <Share2 size={14} strokeWidth={2} /> Share
            </button>
            
            <button
              onClick={() => setShowStatusPicker(true)}
              style={{
                minHeight: 44, padding: '0 1.25rem', flex: 1, maxWidth: 140,
                background: 'var(--text-1)',
                border: '1px solid transparent',
                borderRadius: 'var(--r-lg)',
                cursor: 'pointer',
                color: 'var(--bg)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                fontSize: '0.85rem',
                fontFamily: 'var(--font)',
                fontWeight: '600',
                letterSpacing: 'var(--tracking)',
                transition: 'opacity var(--t-fast)',
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              <Zap size={14} strokeWidth={2} /> Set Vibe
            </button>
          </div>

          {/* Stats row */}
          <div style={{
            display: 'flex', gap: '1.75rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--sep-2)',
          }}>
            {([
              [profile?.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : 'Member', 'Role'],
              [profile?.created_at ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—', 'Joined'],
              [`${completion}%`, 'Profile'],
            ] as [string, string][]).map(([value, label]) => (
              <div key={label}>
                <p style={{
                  fontWeight: '700', fontSize: '0.95rem',
                  letterSpacing: 'var(--tracking)',
                  color: label === 'Profile' && completion < 100 ? 'var(--text-2)' : 'var(--text-1)',
                  marginBottom: '0.1rem',
                }}>
                  {value}
                </p>
                <p style={{
                  fontSize: '0.65rem', color: 'var(--text-3)',
                  textTransform: 'uppercase', letterSpacing: '0.06em',
                  fontWeight: '600',
                }}>
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Bridge Cards ── */}
      <div style={{
        background: 'var(--bg-2)',
        borderRadius: 'var(--r-xl)',
        border: '1px solid var(--sep-2)',
        padding: '1.25rem',
        boxShadow: 'var(--shadow-sm)',
      }}>
        <DigitalCard />
      </div>

      <AnimatePresence>
        {showStatusPicker && (
          <StatusPicker
            onClose={() => setShowStatusPicker(false)}
            currentStatus={profile?.status}
            currentEmoji={profile?.status_emoji}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default ProfileView
