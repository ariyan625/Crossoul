import React, { useRef, useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Sparkles, Camera, Share2, Settings, Edit3, Check, X, Globe, Zap,
  Stamp as StampIcon, Bookmark, Hash, Coffee, MessageSquare, Users, Search, MessageCircle, Heart,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { compressImage } from '../lib/imageCompression'
import { useToast } from '../components/shared/Toast'
import DigitalCard from '../components/layout/DigitalCard'
import StatusPicker from '../components/social/StatusPicker'
import ChatStampCard from '../components/memes/ChatStampCard'
import { useSavedStamps, toSoulStamp, type CommunityStampRow } from '../hooks/useCommunityStamps'

interface ProfileViewProps {
  userId?: string
  onNavigateToSettings?: () => void
  onNavigate?: (view: string, data?: any) => void
}

type TabKey = 'stamps' | 'posts' | 'cards'

interface PostRow {
  id: string
  content: string | null
  media_url: string | null
  media_type: string | null
  created_at: string
  score: number
  post_type: string
}

const ProfileView: React.FC<ProfileViewProps> = ({ userId, onNavigateToSettings, onNavigate }) => {
  const { profile, user, refreshProfile } = useAuth()
  const { showToast } = useToast()

  const avatarInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef  = useRef<HTMLInputElement>(null)

  const [avatarPreview, setAvatarPreview]   = useState<string | null>(null)
  const [coverPreview, setCoverPreview]     = useState<string | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingCover, setUploadingCover]   = useState(false)
  const [editingBio, setEditingBio] = useState(false)
  const [bioDraft, setBioDraft]     = useState('')
  const [savingBio, setSavingBio]   = useState(false)
  const [showStatusPicker, setShowStatusPicker] = useState(false)
  const [tab, setTab] = useState<TabKey>('stamps')
  const [openPost, setOpenPost] = useState<PostRow | null>(null)
  const [showConnections, setShowConnections] = useState(false)
  const [viewProfile, setViewProfile] = useState<any | null>(null)
  const [loadingViewProfile, setLoadingViewProfile] = useState(false)

  // Live counts
  const [postCount, setPostCount]               = useState<number | null>(null)
  const [connectionCount, setConnectionCount]   = useState<number | null>(null)
  const [visitCount, setVisitCount]             = useState<number | null>(null)
  const [recentPosts, setRecentPosts]           = useState<PostRow[]>([])
  const [ownStamps, setOwnStamps]               = useState<CommunityStampRow[]>([])

  const { rows: savedStamps } = useSavedStamps()
  const targetUserId = userId ?? user?.id ?? null
  const isOwnProfile = !userId || userId === user?.id
  const displayProfile = isOwnProfile ? profile : viewProfile

  useEffect(() => { setBioDraft(displayProfile?.bio ?? '') }, [displayProfile?.bio])

  useEffect(() => {
    if (isOwnProfile || !userId) {
      setViewProfile(null)
      return
    }
    let cancelled = false
    setLoadingViewProfile(true)
    ;(async () => {
      const { data } = await supabase.from('users')
        .select('id, username, avatar_url, cover_url, bio, full_name, website, role, status, status_emoji, status_updated_at, created_at')
        .eq('id', userId).single()
      if (cancelled) return
      setViewProfile(data ?? null)
      setLoadingViewProfile(false)
    })()
    return () => { cancelled = true }
  }, [isOwnProfile, userId])

  useEffect(() => {
    if (!isOwnProfile && tab === 'cards') setTab('stamps')
  }, [isOwnProfile, tab])

  // ── fetch counts + lists ────────────────────────────────────
  useEffect(() => {
    if (!targetUserId) return
    let cancelled = false

    Promise.all([
      supabase.from('posts').select('*', { count: 'exact', head: true }).eq('user_id', targetUserId),
      supabase.from('connections')
        .select('*', { count: 'exact', head: true })
        .or(`requester_id.eq.${targetUserId},receiver_id.eq.${targetUserId}`)
        .eq('status', 'connected'),
      supabase.from('cafe_checkins')
        .select('cafe_id', { count: 'exact', head: true })
        .eq('user_id', targetUserId),
      supabase.from('posts')
        .select('id, content, media_url, media_type, created_at, score, post_type')
        .eq('user_id', targetUserId).order('created_at', { ascending: false }).limit(12),
      supabase.from('community_stamps')
        .select('*').eq('creator_id', targetUserId)
        .order('created_at', { ascending: false }),
    ]).then(([pc, cc, vc, pr, os]) => {
      if (cancelled) return
      setPostCount(pc.count ?? 0)
      setConnectionCount(cc.count ?? 0)
      setVisitCount(vc.count ?? 0)
      setRecentPosts((pr.data as PostRow[]) ?? [])
      setOwnStamps((os.data as CommunityStampRow[]) ?? [])
    })
    return () => { cancelled = true }
  }, [targetUserId])

  // Profile completion (slim bar)
  const completionFields = [!!displayProfile?.avatar_url, !!displayProfile?.bio, !!displayProfile?.full_name, !!displayProfile?.alias_name, !!displayProfile?.cover_url]
  const completion = Math.round(completionFields.filter(Boolean).length / completionFields.length * 100)

  const initials = displayProfile?.username
    ? displayProfile.username.slice(0, 2).toUpperCase()
    : user?.email?.[0]?.toUpperCase() ?? '?'

  // ── upload helpers ──────────────────────────────────────────
  async function uploadPhoto(
    file: File, bucket: string,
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
      const { error: upErr } = await supabase.storage.from(bucket).upload(path, compressed, { upsert: true })
      if (upErr) throw upErr
      const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(path)
      const { error: updErr } = await supabase.from('users').update({ [field]: publicUrl }).eq('id', user.id)
      if (updErr) throw updErr
      await refreshProfile()
      showToast('Photo updated', 'success')
    } catch (err: any) {
      showToast(err?.message ?? 'Upload failed', 'error')
      setPreview('')
    } finally { setUploading(false) }
  }
  const onAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (f) uploadPhoto(f, 'avatars', 'avatar_url', setAvatarPreview, setUploadingAvatar)
  }
  const onCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (f) uploadPhoto(f, 'covers', 'cover_url', setCoverPreview, setUploadingCover)
  }

  // ── save bio ────────────────────────────────────────────────
  async function saveBio() {
    if (!user) return
    setSavingBio(true)
    try {
      const { error } = await supabase.from('users').update({ bio: bioDraft.trim() }).eq('id', user.id)
      if (error) throw error
      await refreshProfile()
      showToast('Bio saved', 'success')
      setEditingBio(false)
    } catch (err: any) { showToast(err?.message ?? 'Failed', 'error') }
    finally { setSavingBio(false) }
  }

  const handleShare = () => {
    const handle = displayProfile?.username ?? targetUserId
    const url = `${window.location.origin}/u/${handle}`
    if (navigator.share) navigator.share({ title: `${displayProfile?.username} on CROSSOUL`, url }).catch(() => {})
    else navigator.clipboard?.writeText(url).then(() => showToast('Profile link copied', 'success')).catch(() => {})
  }

  const avatarSrc = (isOwnProfile ? avatarPreview : null) || displayProfile?.avatar_url
  const coverSrc  = (isOwnProfile ? coverPreview : null) || displayProfile?.cover_url

  // Mine tab union of own creations + saved (unique)
  const mineStamps = useMemo(() => {
    const map = new Map<string, CommunityStampRow>()
    ownStamps.forEach(r => map.set(r.id, r))
    if (isOwnProfile) savedStamps.forEach(r => map.set(r.id, r))
    return Array.from(map.values())
  }, [isOwnProfile, ownStamps, savedStamps])

  const tabs: TabKey[] = isOwnProfile ? ['stamps', 'posts', 'cards'] : ['stamps', 'posts']

  if (!isOwnProfile && loadingViewProfile) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><div className="loading-spinner" /></div>
  }

  return (
    <motion.div
      className="cx-profile-root"
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
      style={{ width: '100%', maxWidth: 680, margin: '0 auto', paddingBottom: '4rem', overflowX: 'hidden', boxSizing: 'border-box' }}
    >
      <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onAvatar} />
      <input ref={coverInputRef}  type="file" accept="image/*" style={{ display: 'none' }} onChange={onCover} />

      {/* ── HERO ── */}
      <div className="cx-hero-wrap" style={{ position: 'relative', marginBottom: 64 }}>
        {/* Cover */}
        <button
          className="cx-hero-cover"
          onClick={() => isOwnProfile && !uploadingCover && coverInputRef.current?.click()}
          aria-label={isOwnProfile ? 'Change cover photo' : 'Profile cover photo'}
          style={{
            position: 'relative', width: '100%', height: 220,
            background: coverSrc
              ? `url(${coverSrc}) center/cover no-repeat`
              : 'var(--bg-3)',
            border: 'none', padding: 0, cursor: isOwnProfile ? 'pointer' : 'default', display: 'block',
            borderRadius: 'var(--r-xl)', overflow: 'hidden',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          {!coverSrc && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.12 }}>
              <Sparkles size={120} color="#fff" />
            </div>
          )}
          {/* Bottom darken for text overlay */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 60%, rgba(0,0,0,0.4) 100%)' }} />
          {isOwnProfile && (
            <div style={{
              position: 'absolute', top: 12, right: 12,
              background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
              color: '#fff', borderRadius: 999, padding: '6px 12px',
              display: 'flex', alignItems: 'center', gap: 5,
              fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.04em',
              border: '1px solid rgba(255,255,255,0.18)',
            }}>
              {uploadingCover
                ? <div className="loading-spinner" style={{ width: 12, height: 12, borderWidth: 2 }} />
                : <Camera size={12} strokeWidth={2.2} />} Cover
            </div>
          )}
        </button>

        {/* Avatar — its own absolute layer, sits ABOVE cover */}
        <button
          className="cx-avatar"
          onClick={(e) => { e.stopPropagation(); if (isOwnProfile && !uploadingAvatar) avatarInputRef.current?.click() }}
          aria-label={isOwnProfile ? 'Change profile photo' : 'Profile photo'}
          style={{
            position: 'absolute', left: 18, bottom: -56, zIndex: 5,
            width: 112, height: 112, borderRadius: '50%',
            padding: 0, border: '5px solid var(--bg)',
            background: avatarSrc ? '#000' : 'var(--text-1)',
            cursor: isOwnProfile ? 'pointer' : 'default', overflow: 'hidden',
            boxShadow: '0 12px 32px rgba(0,0,0,0.28), 0 4px 12px rgba(0,0,0,0.18)',
            transform: 'translateZ(0)',
          }}
        >
          {avatarSrc
            ? <img src={avatarSrc} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={() => setAvatarPreview('')} />
            : <span style={{ color: 'var(--bg-1)', fontSize: '2rem', fontWeight: 800 }}>{initials}</span>}
          {isOwnProfile && (
            <div style={{
              position: 'absolute', bottom: 4, right: 4,
              width: 28, height: 28, borderRadius: '50%',
              background: 'var(--text-1)', color: 'var(--bg-1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '3px solid var(--bg)',
            }}>
              {uploadingAvatar ? <div className="loading-spinner" style={{ width: 12, height: 12, borderWidth: 2 }} /> : <Camera size={12} strokeWidth={2.4} />}
            </div>
          )}
        </button>

        {/* Action row — separate absolute layer above cover */}
        <div style={{ position: 'absolute', right: 18, bottom: 14, zIndex: 5, display: 'flex', gap: 8 }}>
          <IconPill onClick={handleShare} ariaLabel="Share profile"><Share2 size={15} strokeWidth={2.2} /></IconPill>
          {isOwnProfile && <IconPill onClick={() => setShowStatusPicker(true)} ariaLabel="Set vibe"><Zap size={15} strokeWidth={2.2} /></IconPill>}
          {isOwnProfile && onNavigateToSettings && (
            <IconPill onClick={onNavigateToSettings} ariaLabel="Settings"><Settings size={15} strokeWidth={2.2} /></IconPill>
          )}
        </div>
      </div>

      {/* ── IDENTITY ── */}
      <div style={{ padding: '0 18px' }}>
        <h1 className="cx-name" style={{
          margin: 0, fontSize: '1.6rem', fontWeight: 900,
          color: 'var(--text-1)', letterSpacing: '-0.02em', lineHeight: 1.15,
        }}>{displayProfile?.full_name || displayProfile?.username || 'Anonymous'}</h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
          {displayProfile?.username && (
            <span style={{ fontSize: '0.88rem', color: 'var(--text-3)', fontWeight: 600 }}>@{displayProfile.username}</span>
          )}
          {displayProfile?.alias_name && (
            <span className="cx-chip" style={{ fontSize: '0.78rem', color: 'var(--text-2)', background: 'var(--bg-3)', padding: '2px 8px', borderRadius: 999, fontWeight: 600 }}>
              ~{displayProfile.alias_name}
            </span>
          )}
          {displayProfile?.role && displayProfile.role !== 'student' && (
            <span className="cx-chip" style={{ fontSize: '0.7rem', color: 'var(--bg-1)', background: 'var(--text-1)', padding: '2px 8px', borderRadius: 999, fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              {displayProfile.role}
            </span>
          )}
        </div>

        {/* Status pill */}
        {(displayProfile?.status || displayProfile?.status_emoji) && (
          <button
            className="cx-chip"
            onClick={() => isOwnProfile && setShowStatusPicker(true)}
            style={{
              marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '5px 12px', borderRadius: 999,
              border: '1px solid var(--sep-2)', background: 'var(--bg-2)',
              color: 'var(--text-1)', cursor: isOwnProfile ? 'pointer' : 'default', fontFamily: 'var(--font)',
              fontSize: '0.82rem', fontWeight: 600,
            }}
          >
            {displayProfile.status_emoji && <span>{displayProfile.status_emoji}</span>}
            {displayProfile.status && <span>{displayProfile.status}</span>}
          </button>
        )}

        {/* Bio */}
        <div style={{ marginTop: 14 }}>
          <AnimatePresence mode="wait">
            {isOwnProfile && editingBio ? (
              <motion.div key="ed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <textarea
                  value={bioDraft}
                  onChange={e => setBioDraft(e.target.value.slice(0, 160))}
                  rows={3} autoFocus
                  placeholder="One line about you…"
                  style={{
                    width: '100%', background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
                    borderRadius: 'var(--r-lg)', padding: '10px 12px', resize: 'none', outline: 'none',
                    fontSize: '0.92rem', color: 'var(--text-1)', fontFamily: 'var(--font)',
                    lineHeight: 1.5, boxSizing: 'border-box',
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>{bioDraft.length}/160</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => { setEditingBio(false); setBioDraft(displayProfile?.bio ?? '') }} style={ghostBtn}><X size={13} /> Cancel</button>
                    <button onClick={saveBio} disabled={savingBio} style={primaryBtn(savingBio)}><Check size={13} /> Save</button>
                  </div>
                </div>
              </motion.div>
            ) : displayProfile?.bio ? (
              <motion.p key="vw" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                onClick={() => isOwnProfile && setEditingBio(true)} title={isOwnProfile ? 'Tap to edit' : undefined}
                style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-2)', lineHeight: 1.55, cursor: isOwnProfile ? 'text' : 'default' }}
              >{displayProfile.bio}</motion.p>
            ) : isOwnProfile ? (
              <motion.button key="add" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                onClick={() => setEditingBio(true)}
                style={{
                  background: 'transparent', border: '1px dashed var(--sep)', borderRadius: 'var(--r-lg)',
                  padding: '10px 14px', color: 'var(--text-3)', fontFamily: 'var(--font)', fontSize: '0.88rem',
                  cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600,
                }}
              ><Edit3 size={13} strokeWidth={2.2} /> Add a bio</motion.button>
            ) : (
              <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-3)', lineHeight: 1.55 }}
              >No bio yet.</motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Website */}
        {displayProfile?.website && (
          <a href={displayProfile.website} target="_blank" rel="noopener noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 10, color: 'var(--chat-out, #2563EB)', fontSize: '0.85rem', textDecoration: 'none', fontWeight: 600 }}
          >
            <Globe size={13} strokeWidth={2.2} />{displayProfile.website.replace(/^https?:\/\//, '')}
          </a>
        )}

        {/* Completion bar (only if < 100) */}
        {isOwnProfile && completion < 100 && (
          <div style={{ marginTop: 16, background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)', padding: '10px 12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-2)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Profile · {completion}%</span>
              <button onClick={onNavigateToSettings} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent, var(--text-1))', fontSize: '0.72rem', fontWeight: 700 }}>Complete →</button>
            </div>
            <div style={{ height: 4, borderRadius: 99, background: 'var(--bg-3)', overflow: 'hidden' }}>
              <div style={{ width: `${completion}%`, height: '100%', background: 'var(--text-1)', transition: 'width 0.5s ease' }} />
            </div>
          </div>
        )}

        {/* ── STAT STRIP ── */}
        <div className="cx-stat-strip" style={{
          display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 1,
          marginTop: 18, background: 'var(--sep-2)',
          borderRadius: 'var(--r-lg)', overflow: 'hidden',
          border: '1px solid var(--sep-2)',
        }}>
          <Stat icon={<MessageSquare size={15} strokeWidth={2.2} />} label="Posts"       value={postCount} onClick={() => setTab('posts')} />
          <Stat icon={<Users size={15} strokeWidth={2.2} />}          label="Connections" value={connectionCount} onClick={() => setShowConnections(true)} />
          <Stat icon={<Coffee size={15} strokeWidth={2.2} />}         label="Visits"      value={visitCount} onClick={() => onNavigate?.('cafes')} />
          <Stat icon={<StampIcon size={15} strokeWidth={2.2} />}      label="Stamps"      value={mineStamps.length} onClick={() => setTab('stamps')} />
        </div>

        {/* ── TABS ── */}
        <div className="cx-tabs" style={{ marginTop: 22, display: 'flex', gap: 4, background: 'var(--bg-2)', padding: 3, borderRadius: 999, border: '1px solid var(--sep-2)' }}>
          {tabs.map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                flex: 1, minHeight: 44, padding: '0 10px', borderRadius: 999, border: 'none',
                background: tab === t ? 'var(--text-1)' : 'transparent',
                color: tab === t ? 'var(--bg-1)' : 'var(--text-2)',
                fontFamily: 'var(--font)', fontSize: '0.82rem', fontWeight: 700,
                cursor: 'pointer', textTransform: 'capitalize',
              }}
            >{t}</button>
          ))}
        </div>

        {/* ── TAB BODY ── */}
        <div style={{ marginTop: 14 }}>
          {tab === 'stamps' && (
            mineStamps.length === 0 ? (
              <EmptyBox icon={<Bookmark size={28} strokeWidth={1.5} />}
                title="No stamps yet"
                hint="Build one from the chat composer or save stamps friends send you."
              />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14, justifyItems: 'center' }}>
                {mineStamps.slice(0, 10).map(r => (
                  <ChatStampCard key={r.id} stamp={toSoulStamp(r)} size="sm" />
                ))}
              </div>
            )
          )}

          {tab === 'posts' && (
            recentPosts.length === 0 ? (
              <EmptyBox icon={<Hash size={28} strokeWidth={1.5} />}
                title="No posts yet"
                hint="Tap the + button in the feed to share your first thought."
              />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                {recentPosts.map(p => (
                  <button key={p.id}
                    onClick={() => setOpenPost(p)}
                    style={{
                      aspectRatio: '1/1', background: 'var(--bg-2)', borderRadius: 6,
                      overflow: 'hidden', position: 'relative', border: '1px solid var(--sep-2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 10,
                      cursor: 'pointer', fontFamily: 'var(--font)',
                    }}>
                    {p.media_url
                      ? <img src={p.media_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      : <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-1)', lineHeight: 1.35, fontWeight: 500, display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden', textAlign: 'left' }}>{p.content}</p>}
                    {p.score > 0 && (
                      <span style={{
                        position: 'absolute', top: 4, right: 4,
                        background: 'rgba(0,0,0,0.65)', color: '#fff',
                        fontSize: '0.6rem', fontWeight: 800, padding: '2px 6px', borderRadius: 999,
                        display: 'inline-flex', alignItems: 'center', gap: 2,
                      }}><Heart size={9} strokeWidth={2.5} fill="#fff" /> {p.score}</span>
                    )}
                  </button>
                ))}
              </div>
            )
          )}

          {tab === 'cards' && (
            <div style={{ background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', padding: 14 }}>
              <DigitalCard />
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isOwnProfile && showStatusPicker && (
          <StatusPicker
            onClose={() => setShowStatusPicker(false)}
            currentStatus={displayProfile?.status}
            currentEmoji={displayProfile?.status_emoji}
          />
        )}
        {openPost && (
          <PostDetailModal post={openPost} onClose={() => setOpenPost(null)}
            authorName={displayProfile?.full_name || displayProfile?.username || (isOwnProfile ? 'You' : 'Anonymous')}
            authorAvatar={avatarSrc}
            onOpenInFeed={() => { setOpenPost(null); onNavigate?.('global', { focusPostId: openPost.id }) }}
          />
        )}
        {showConnections && targetUserId && (
          <ConnectionsModal
            userId={targetUserId}
            onClose={() => setShowConnections(false)}
            onOpenChat={async (otherId) => {
              setShowConnections(false)
              if (!user) { onNavigate?.('chats'); return }
              const { data } = await supabase
                .from('conversation_members')
                .select('conversation_id')
                .eq('user_id', otherId)
                .in('conversation_id',
                  supabase.from('conversation_members').select('conversation_id').eq('user_id', user.id) as any
                )
              if (data?.length) onNavigate?.('chats', { conversationId: data[0].conversation_id })
              else onNavigate?.('chats')
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ── Subcomponents ─────────────────────────────────────────────
const IconPill: React.FC<{ onClick: () => void; ariaLabel: string; children: React.ReactNode }> = ({ onClick, ariaLabel, children }) => (
  <button
    onClick={onClick} aria-label={ariaLabel}
    style={{
      width: 44, height: 44, borderRadius: '50%',
      background: 'rgba(0,0,0,0.55)', color: '#fff',
      backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
      border: '1px solid rgba(255,255,255,0.18)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      cursor: 'pointer', padding: 0,
    }}
  >{children}</button>
)

const Stat: React.FC<{ icon: React.ReactNode; label: string; value: number | null; onClick?: () => void }> =
  ({ icon, label, value, onClick }) => (
  <button onClick={onClick} disabled={!onClick} style={{
    background: 'var(--bg-2)', border: 'none', padding: '12px 6px',
    cursor: onClick ? 'pointer' : 'default',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
    fontFamily: 'var(--font)', minWidth: 0, overflow: 'hidden',
  }}>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text-3)', maxWidth: '100%', overflow: 'hidden' }}>
      {icon}
      <span className="cx-stat-label" style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
    </span>
    <span className="cx-stat-num" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-1)', letterSpacing: '-0.01em' }}>
      {value == null ? '—' : value}
    </span>
  </button>
)

const EmptyBox: React.FC<{ icon: React.ReactNode; title: string; hint: string }> = ({ icon, title, hint }) => (
  <div style={{
    border: '2px dashed var(--sep-2)', borderRadius: 'var(--r-xl)',
    padding: '2.25rem 1.5rem', textAlign: 'center', color: 'var(--text-3)',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
  }}>
    {icon}
    <p style={{ margin: 0, fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-1)' }}>{title}</p>
    <p style={{ margin: 0, fontSize: '0.82rem', maxWidth: 280 }}>{hint}</p>
  </div>
)

const ghostBtn: React.CSSProperties = {
  minHeight: 44, padding: '0 1rem', background: 'transparent',
  border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)', cursor: 'pointer',
  color: 'var(--text-2)', fontFamily: 'var(--font)', fontSize: '0.82rem', fontWeight: 600,
  display: 'inline-flex', alignItems: 'center', gap: 6,
}
const primaryBtn = (busy: boolean): React.CSSProperties => ({
  minHeight: 44, padding: '0 1rem',
  background: 'var(--text-1)', color: 'var(--bg-1)',
  border: 'none', borderRadius: 'var(--r-lg)',
  cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.65 : 1,
  fontFamily: 'var(--font)', fontSize: '0.82rem', fontWeight: 700,
  display: 'inline-flex', alignItems: 'center', gap: 6,
})

// ── Post Detail Modal ────────────────────────────────────────
const PostDetailModal: React.FC<{
  post: PostRow
  authorName: string
  authorAvatar?: string | null
  onClose: () => void
  onOpenInFeed: () => void
}> = ({ post, authorName, authorAvatar, onClose, onOpenInFeed }) => {
  const when = useMemo(() => {
    const d = new Date(post.created_at)
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  }, [post.created_at])
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 300,
        background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18,
      }}
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }}
        transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 520, maxHeight: '88vh', overflow: 'hidden',
          background: 'var(--bg)', borderRadius: 'var(--r-xl)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.45)',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--sep-2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 34, height: 34, borderRadius: '50%', overflow: 'hidden',
              background: authorAvatar ? '#000' : 'var(--text-1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg-1)', fontWeight: 800,
            }}>
              {authorAvatar
                ? <img src={authorAvatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : authorName.slice(0, 1).toUpperCase()}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-1)' }}>{authorName}</span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-3)' }}>{when}</span>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" style={{
            width: 44, height: 44, borderRadius: '50%', border: 'none',
            background: 'var(--bg-2)', color: 'var(--text-1)', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><X size={18} /></button>
        </div>

        {/* body */}
        <div style={{ overflow: 'auto', padding: '14px 16px', flex: 1 }}>
          {post.media_url && (
            <div style={{ marginBottom: 12, borderRadius: 'var(--r-lg)', overflow: 'hidden', background: '#000' }}>
              {post.media_type?.startsWith('video') ? (
                <video src={post.media_url} controls style={{ width: '100%', display: 'block' }} />
              ) : (
                <img src={post.media_url} alt="" style={{ width: '100%', display: 'block' }} />
              )}
            </div>
          )}
          {post.content && (
            <p style={{ margin: 0, fontSize: '0.96rem', color: 'var(--text-1)', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
              {post.content}
            </p>
          )}
        </div>

        {/* footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderTop: '1px solid var(--sep-2)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-2)', fontSize: '0.82rem', fontWeight: 600 }}>
            <Heart size={14} strokeWidth={2.2} /> {post.score}
          </span>
          <button onClick={onOpenInFeed} style={{
            minHeight: 44, background: 'var(--text-1)', color: 'var(--bg-1)', border: 'none',
            padding: '0 16px', borderRadius: 999, cursor: 'pointer',
            fontFamily: 'var(--font)', fontSize: '0.82rem', fontWeight: 700,
            display: 'inline-flex', alignItems: 'center', gap: 6,
          }}>
            <MessageCircle size={13} strokeWidth={2.2} /> Open in feed
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── Connections Modal ────────────────────────────────────────
interface ConnRow {
  id: string
  username: string | null
  full_name: string | null
  avatar_url: string | null
  alias_name: string | null
}

const ConnectionsModal: React.FC<{
  userId: string
  onClose: () => void
  onOpenChat: (otherUserId: string) => void | Promise<void>
}> = ({ userId, onClose, onOpenChat }) => {
  const [rows, setRows]       = useState<ConnRow[] | null>(null)
  const [q, setQ]             = useState('')
  const [tab, setTab]         = useState<'all' | 'mutual'>('all')
  const [mutualIds, setMutualIds] = useState<Set<string> | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: conns } = await supabase
        .from('connections')
        .select('requester_id, receiver_id, status')
        .or(`requester_id.eq.${userId},receiver_id.eq.${userId}`)
        .eq('status', 'connected')

      const otherIds = (conns ?? [])
        .map(c => (c.requester_id === userId ? c.receiver_id : c.requester_id))
        .filter(Boolean) as string[]

      if (!otherIds.length) { if (!cancelled) { setRows([]); setMutualIds(new Set()) } ; return }

      const { data: users } = await supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .in('id', otherIds)
      if (cancelled) return
      setRows((users as ConnRow[]) ?? [])

      // mutuals = others who are also connected to me through 2nd-degree.
      // For OWN profile this equals: people connected to my connections, intersected with my own connections.
      // Compute friends-of-friends count per other to mark "mutual" badge.
      const { data: fof } = await supabase
        .from('connections')
        .select('requester_id, receiver_id')
        .or(`requester_id.in.(${otherIds.join(',')}),receiver_id.in.(${otherIds.join(',')})`)
        .eq('status', 'connected')
      const mySet = new Set(otherIds)
      const mutuals = new Set<string>()
      ;(fof ?? []).forEach(row => {
        const a = row.requester_id, b = row.receiver_id
        if (a === userId || b === userId) return
        if (otherIds.includes(a) && mySet.has(b)) mutuals.add(a)
        if (otherIds.includes(b) && mySet.has(a)) mutuals.add(b)
      })
      if (!cancelled) setMutualIds(mutuals)
    })()
    return () => { cancelled = true }
  }, [userId])

  const filtered = useMemo(() => {
    if (!rows) return []
    const needle = q.trim().toLowerCase()
    let out = rows
    if (tab === 'mutual' && mutualIds) out = out.filter(r => mutualIds.has(r.id))
    if (needle) out = out.filter(r =>
      (r.username || '').toLowerCase().includes(needle) ||
      (r.full_name || '').toLowerCase().includes(needle) ||
      (r.alias_name || '').toLowerCase().includes(needle)
    )
    return out
  }, [rows, q, tab, mutualIds])

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 300,
        background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      }}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 560, maxHeight: '88vh',
          background: 'var(--bg)',
          borderTopLeftRadius: 24, borderTopRightRadius: 24,
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          boxShadow: '0 -16px 48px rgba(0,0,0,0.4)',
        }}
      >
        {/* grabber */}
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 8 }}>
          <span style={{ width: 36, height: 4, borderRadius: 99, background: 'var(--sep)' }} />
        </div>

        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px 6px' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-1)' }}>Connections</h3>
          <button onClick={onClose} aria-label="Close" style={{
            width: 44, height: 44, borderRadius: '50%', border: 'none',
            background: 'var(--bg-2)', color: 'var(--text-1)', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><X size={18} /></button>
        </div>

        {/* search */}
        <div style={{ padding: '6px 16px 10px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            flex: 1, display: 'flex', alignItems: 'center', gap: 8,
            background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
            borderRadius: 999, padding: '8px 12px',
          }}>
            <Search size={14} strokeWidth={2.2} color="var(--text-3)" />
            <input value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name or @user"
              style={{
                flex: 1, background: 'transparent', border: 'none', outline: 'none',
                color: 'var(--text-1)', fontFamily: 'var(--font)', fontSize: '0.88rem',
              }}
            />
          </div>
        </div>

        {/* tabs */}
        <div style={{ display: 'flex', gap: 4, padding: '0 16px 10px' }}>
          {(['all', 'mutual'] as const).map(t => {
            const count = t === 'all'
              ? (rows?.length ?? 0)
              : (mutualIds?.size ?? 0)
            return (
              <button key={t} onClick={() => setTab(t)} style={{
                minHeight: 44, padding: '0 14px', borderRadius: 999, border: 'none',
                background: tab === t ? 'var(--text-1)' : 'var(--bg-2)',
                color: tab === t ? 'var(--bg-1)' : 'var(--text-2)',
                fontFamily: 'var(--font)', fontSize: '0.78rem', fontWeight: 700,
                cursor: 'pointer', textTransform: 'capitalize',
              }}>
                {t === 'mutual' ? 'Mutuals' : 'All'} · {count}
              </button>
            )
          })}
        </div>

        {/* list */}
        <div style={{ overflow: 'auto', padding: '0 8px 18px', flex: 1 }}>
          {rows == null ? (
            <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
              <div className="loading-spinner" />
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-3)' }}>
              {tab === 'mutual' ? 'No mutual connections yet.' : q ? 'No matches.' : 'No connections yet.'}
            </div>
          ) : (
            filtered.map(r => {
              const isMutual = mutualIds?.has(r.id)
              return (
                <button key={r.id} onClick={() => onOpenChat(r.id)} style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                  padding: '10px 12px', borderRadius: 'var(--r-lg)',
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  fontFamily: 'var(--font)', textAlign: 'left',
                }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
                    background: r.avatar_url ? '#000' : 'var(--text-1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--bg-1)', fontWeight: 800, fontSize: '0.95rem',
                  }}>
                    {r.avatar_url
                      ? <img src={r.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : (r.username || r.full_name || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {r.full_name || r.username || 'User'}
                      </span>
                      {isMutual && (
                        <span style={{
                          fontSize: '0.6rem', fontWeight: 800, color: 'var(--text-2)',
                          background: 'var(--bg-3)', padding: '2px 6px', borderRadius: 999,
                          letterSpacing: '0.05em', textTransform: 'uppercase',
                          border: '1px solid var(--sep-2)',
                        }}>Mutual</span>
                      )}
                    </div>
                    {r.username && (
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-3)' }}>@{r.username}</span>
                    )}
                  </div>
                  <MessageCircle size={16} strokeWidth={2} color="var(--text-3)" />
                </button>
              )
            })
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

export default ProfileView
