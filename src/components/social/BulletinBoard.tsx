import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { Pin, Plus, X, Send, Megaphone, BookOpen, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'

interface Bulletin {
  id: string
  content: string
  post_type: 'announcement' | 'resource'
  created_at: string
  user_id: string
  users: { username: string; avatar_url?: string | null }
}

const BulletinBoard: React.FC<{ campusId: string }> = ({ campusId }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [items, setItems] = useState<Bulletin[]>([])
  const [loading, setLoading] = useState(true)
  const [showCompose, setShowCompose] = useState(false)
  const [composeText, setComposeText] = useState('')
  const [composeType, setComposeType] = useState<'announcement' | 'resource'>('announcement')
  const [posting, setPosting] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  useEffect(() => { fetchBulletins() }, [campusId])

  const fetchBulletins = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('posts')
      .select('id, content, post_type, created_at, user_id, users ( username, avatar_url )')
      .eq('campus_id', campusId)
      .in('post_type', ['announcement', 'resource'])
      .order('created_at', { ascending: false })
    if (data) setItems(data as any)
    setLoading(false)
  }

  const handlePost = async () => {
    if (!user || !composeText.trim()) return
    setPosting(true)
    const { error } = await supabase.from('posts').insert({
      campus_id: campusId,
      user_id: user.id,
      content: composeText.trim(),
      post_type: composeType,
      is_anonymous: false,
    })
    if (error) {
      showToast('Failed to post')
    } else {
      showToast(composeType === 'announcement' ? 'Announcement posted' : 'Resource shared')
      setComposeText('')
      setShowCompose(false)
      fetchBulletins()
    }
    setPosting(false)
  }

  const handleDelete = async (id: string) => {
    setConfirmDeleteId(null)
    setItems(prev => prev.filter(b => b.id !== id))
    await supabase.from('posts').delete().eq('id', id).eq('user_id', user!.id)
    showToast('Removed')
  }

  return (
    <div>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Pin size={15} strokeWidth={2} color="var(--text-2)" />
          <span style={{ fontWeight: '600', fontSize: '0.875rem', color: 'var(--text-2)', letterSpacing: 'var(--tracking)' }}>
            Circle Board
          </span>
        </div>
        <button
          onClick={() => setShowCompose(v => !v)}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.35rem',
            padding: '0.45rem 0.875rem', borderRadius: 'var(--r-pill)',
            border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)',
            fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer',
            fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
            minHeight: 36,
          }}
        >
          <Plus size={13} strokeWidth={2.5} /> Post
        </button>
      </div>

      {/* Compose panel */}
      <AnimatePresence>
        {showCompose && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ overflow: 'hidden', marginBottom: '1rem' }}
          >
            <div style={{
              background: 'var(--bg-2)', border: '1px solid var(--sep)',
              borderRadius: 'var(--r-xl)', padding: '1rem',
            }}>
              {/* Type selector */}
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                {(['announcement', 'resource'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setComposeType(t)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.35rem',
                      padding: '0.35rem 0.75rem', borderRadius: 'var(--r-pill)',
                      border: composeType === t ? 'none' : '1px solid var(--sep-2)',
                      background: composeType === t ? 'var(--accent)' : 'transparent',
                      color: composeType === t ? 'var(--accent-fg)' : 'var(--text-2)',
                      fontSize: '0.78rem', fontWeight: '600', cursor: 'pointer',
                      fontFamily: 'var(--font)',
                    }}
                  >
                    {t === 'announcement' ? <Megaphone size={11} strokeWidth={2} /> : <BookOpen size={11} strokeWidth={2} />}
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>

              <textarea
                value={composeText}
                onChange={e => setComposeText(e.target.value.slice(0, 500))}
                placeholder={composeType === 'announcement' ? 'Share an important update with the circle…' : 'Share a resource, link, or guide…'}
                rows={3}
                autoFocus
                style={{
                  width: '100%', background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
                  borderRadius: 'var(--r-lg)', padding: '0.75rem 1rem',
                  resize: 'none', outline: 'none', fontSize: '0.9rem',
                  color: 'var(--text-1)', fontFamily: 'var(--font)', lineHeight: '1.55',
                  boxSizing: 'border-box',
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.625rem' }}>
                <button
                  onClick={() => { setShowCompose(false); setComposeText('') }}
                  style={{ padding: '0.5rem 0.875rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--text-2)', fontFamily: 'var(--font)', fontSize: '0.8rem', cursor: 'pointer' }}
                >
                  <X size={13} strokeWidth={2} />
                </button>
                <button
                  onClick={handlePost}
                  disabled={posting || !composeText.trim()}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.35rem',
                    padding: '0.5rem 1rem', borderRadius: 'var(--r-lg)',
                    border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)',
                    fontFamily: 'var(--font)', fontSize: '0.8rem', fontWeight: '600',
                    cursor: (posting || !composeText.trim()) ? 'default' : 'pointer',
                    opacity: (posting || !composeText.trim()) ? 0.5 : 1,
                  }}
                >
                  <Send size={13} strokeWidth={2} /> Post
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Items */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
          {[1, 2].map(i => (
            <div key={i} style={{ background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', padding: '1rem' }}>
              <div className="shimmer" style={{ height: 12, width: '50%', borderRadius: 6, marginBottom: 10 }} />
              <div className="shimmer" style={{ height: 12, width: '80%', borderRadius: 6, marginBottom: 6 }} />
              <div className="shimmer" style={{ height: 12, width: '65%', borderRadius: 6 }} />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div style={{
          textAlign: 'center', padding: '3rem 2rem',
          background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
          border: '1px solid var(--sep-2)',
        }}>
          <Megaphone size={28} strokeWidth={1.5} color="var(--text-4)" style={{ marginBottom: '0.75rem' }} />
          <p style={{ color: 'var(--text-1)', fontWeight: '600', fontSize: '0.9rem', marginBottom: '0.35rem' }}>Nothing pinned yet</p>
          <p style={{ color: 'var(--text-3)', fontSize: '0.82rem' }}>Post announcements or resources for your circle members.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
          <AnimatePresence initial={false}>
            {items.map((item, i) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}
                transition={{ delay: i * 0.04, duration: 0.18 }}
                style={{
                  background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
                  border: `1px solid ${item.post_type === 'announcement' ? 'rgba(245,158,11,0.25)' : 'rgba(99,102,241,0.2)'}`,
                  padding: '1rem 1.125rem',
                  position: 'relative',
                }}
              >
                {/* Type badge */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{
                      display: 'flex', alignItems: 'center', gap: '0.3rem',
                      fontSize: '0.66rem', fontWeight: '700', textTransform: 'uppercase',
                      letterSpacing: '0.06em', padding: '0.15rem 0.5rem',
                      borderRadius: 'var(--r-xs)',
                      background: item.post_type === 'announcement' ? 'rgba(245,158,11,0.12)' : 'rgba(99,102,241,0.12)',
                      color: item.post_type === 'announcement' ? '#f59e0b' : '#818cf8',
                    }}>
                      {item.post_type === 'announcement' ? <Megaphone size={9} strokeWidth={2} /> : <BookOpen size={9} strokeWidth={2} />}
                      {item.post_type}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>
                      {new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  {item.user_id === user?.id && (
                    <button
                      onClick={() => setConfirmDeleteId(item.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-4)', padding: '0.2rem', borderRadius: 'var(--r-sm)', display: 'flex' }}
                      onMouseEnter={e => e.currentTarget.style.color = 'var(--red)'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text-4)'}
                    >
                      <Trash2 size={13} strokeWidth={2} />
                    </button>
                  )}
                </div>

                <p style={{ fontSize: '0.9rem', color: 'var(--text-1)', lineHeight: '1.6', fontWeight: '400', margin: 0 }}>
                  {item.content}
                </p>
                <p style={{ margin: '0.5rem 0 0', fontSize: '0.72rem', color: 'var(--text-3)' }}>
                  — {item.users?.username}
                </p>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Delete confirm */}
      <AnimatePresence>
        {confirmDeleteId && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: '1rem' }}>
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.94, opacity: 0 }}
              style={{ background: 'var(--glass-modal)', backdropFilter: 'blur(30px)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', padding: '1.5rem', maxWidth: 320, width: '100%', textAlign: 'center', boxShadow: 'var(--shadow-lg)' }}
            >
              <p style={{ fontWeight: '700', color: 'var(--text-1)', marginBottom: '0.5rem' }}>Remove this?</p>
              <p style={{ color: 'var(--text-3)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>This will be removed from the board.</p>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button onClick={() => setConfirmDeleteId(null)} style={{ flex: 1, padding: '0.7rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--text-1)', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.875rem' }}>Cancel</button>
                <button onClick={() => handleDelete(confirmDeleteId)} style={{ flex: 1, padding: '0.7rem', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--red)', color: '#fff', fontWeight: '600', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.875rem' }}>Remove</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default BulletinBoard
