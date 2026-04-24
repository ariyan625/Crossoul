import React, { useEffect, useState, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Share2, UserPlus, Shield, MoreHorizontal, Globe, User, RefreshCw, WifiOff, Feather } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useScrollMemory } from '../../hooks/useScrollMemory'
import { appEvents } from '../../events'
import { getCached, setCached } from '../../hooks/useCache'
import CommentSection from './CommentSection'
import PullToRefresh from '../shared/PullToRefresh'

interface Post {
  id: string; content: string; media_url: string | null
  media_type: 'image' | 'video' | null; is_anonymous: boolean
  alias_name: string | null; created_at: string; user_id: string
  campus_id: string | null; campuses?: { name: string }; users: { username: string }
  _optimistic?: boolean
}

interface PostListProps {
  campusId: string
  onNavigate?: (view: string, data?: any) => void
}

const TIMEOUT_MS = 7000

const PostList: React.FC<PostListProps> = ({ campusId, onNavigate }) => {
  const { user } = useAuth()
  const CACHE_KEY = `posts:${campusId}`
  const [posts, setPosts] = useState<Post[]>(() => getCached<Post[]>(CACHE_KEY) ?? [])
  const [loading, setLoading] = useState(() => getCached<Post[]>(CACHE_KEY) === null)
  const [timedOut, setTimedOut] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({})
  const [connections, setConnections] = useState<{ id: string; status: string }[]>([])
  const { ref: scrollRef, save: saveScroll, restore: restoreScroll } = useScrollMemory(`posts:${campusId}`)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const isGlobal = !campusId || campusId === 'global'

  useEffect(() => {
    fetchPosts()
    if (user) fetchConnections()

    const channel = supabase
      .channel(`posts:${campusId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, (payload: any) => {
        fetchSinglePost(payload.new.id)
      })
      .subscribe()

    const unsubOptimistic = appEvents.on('post:optimistic', (post: Post) => {
      if (post.campus_id === (isGlobal ? null : campusId) || isGlobal) {
        setPosts(prev => [post, ...prev.filter(p => !p._optimistic)])
      }
    })

    return () => {
      supabase.removeChannel(channel)
      unsubOptimistic()
    }
  }, [campusId, user])

  useEffect(() => {
    if (!loading) { restoreScroll(); return }
    timeoutRef.current = setTimeout(() => setTimedOut(true), TIMEOUT_MS)
    return () => clearTimeout(timeoutRef.current)
  }, [loading])

  const fetchPosts = async () => {
    setLoading(true)
    setError(null)
    setTimedOut(false)
    clearTimeout(timeoutRef.current)

    let query = supabase.from('posts_safe').select('*, users ( username ), campuses ( name )').order('created_at', { ascending: false })
    if (!isGlobal) query = query.eq('campus_id', campusId)
    const { data, error } = await query

    if (error) {
      const cached = getCached<Post[]>(CACHE_KEY)
      if (cached) {
        setPosts(cached)
      } else {
        setError(navigator.onLine
          ? 'Failed to load posts. Check your connection and try again.'
          : 'You\'re offline. Connect to the internet to see posts.')
      }
    } else if (data) {
      setPosts(data as any[])
      setCached(CACHE_KEY, data)
    }
    setLoading(false)
  }

  const fetchSinglePost = async (id: string) => {
    const { data } = await supabase
      .from('posts_safe')
      .select('*, users ( username ), campuses ( name )')
      .eq('id', id)
      .single()
    if (data) {
      setPosts(prev => {
        const withoutOptimistic = prev.filter(p => !p._optimistic)
        const alreadyExists = withoutOptimistic.some(p => p.id === data.id)
        if (alreadyExists) return withoutOptimistic
        return [data as Post, ...withoutOptimistic]
      })
    }
  }

  const fetchConnections = async () => {
    if (!user) return
    const { data, error } = await supabase
      .from('connections')
      .select('receiver_id, requester_id, status')
      .or(`requester_id.eq.${user.id},receiver_id.eq.${user.id}`)
    if (!error && data) {
      setConnections(data.map((c: any) => ({
        id: c.requester_id === user.id ? c.receiver_id : c.requester_id,
        status: c.status,
      })))
    }
  }

  const handleConnect = async (targetUserId: string) => {
    if (!user || targetUserId === user.id) return
    setConnections(prev => [...prev, { id: targetUserId, status: 'pending' }])
    const { error } = await supabase.from('connections').insert({ requester_id: user.id, receiver_id: targetUserId, status: 'pending' })
    if (error) setConnections(prev => prev.filter(c => c.id !== targetUserId))
  }

  const handleMessageClick = async (targetUserId: string) => {
    if (!user) return
    const { data, error } = await supabase
      .from('conversation_members').select('conversation_id').eq('user_id', targetUserId)
      .in('conversation_id', (supabase.from('conversation_members').select('conversation_id').eq('user_id', user.id)) as any)
    if (!error && data && data.length > 0) {
      onNavigate?.('chats', { conversationId: data[0].conversation_id })
    } else {
      onNavigate?.('chats')
    }
  }

  if (loading) return (
    <div>
      {timedOut && (
        <div style={{
          textAlign: 'center', padding: '1rem',
          color: 'var(--text-3)', fontSize: '0.8rem',
          marginBottom: '0.75rem', display: 'flex',
          alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
        }}>
          <RefreshCw size={13} strokeWidth={2} className="animate-spin" />
          Still loading… check your connection
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {[1, 2, 3].map(i => <SkeletonPost key={i} />)}
      </div>
    </div>
  )

  if (error) return (
    <div style={{
      textAlign: 'center', padding: '3rem 1.5rem',
      background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
      border: '1px solid var(--sep-2)',
    }}>
      <WifiOff size={28} color="var(--text-4)" style={{ marginBottom: '0.75rem' }} strokeWidth={1.5} />
      <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', fontWeight: '600', marginBottom: '0.3rem' }}>
        {navigator.onLine ? 'Something went wrong' : 'You\'re offline'}
      </p>
      <p style={{ color: 'var(--text-3)', fontSize: '0.8rem', marginBottom: '1.25rem' }}>{error}</p>
      <button onClick={fetchPosts} style={{
        display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
        padding: '0.55rem 1.25rem', borderRadius: 'var(--r-pill)',
        background: 'var(--accent)', color: 'var(--accent-fg)',
        border: 'none', cursor: 'pointer', fontFamily: 'var(--font)',
        fontSize: '0.875rem', fontWeight: '600', letterSpacing: 'var(--tracking)',
      }}>
        <RefreshCw size={14} strokeWidth={2} /> Try again
      </button>
    </div>
  )

  return (
    <PullToRefresh onRefresh={fetchPosts}>
      <div ref={scrollRef} onScroll={saveScroll} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <AnimatePresence initial={false}>
          {posts.map((post) => {
            const conn = connections.find(c => c.id === post.user_id)
            const isConnected = conn?.status === 'connected'
            const isPending = conn?.status === 'pending'
            const isOwnPost = user?.id === post.user_id

            return (
              <motion.article
                key={post.id}
                initial={{ opacity: 0, y: post._optimistic ? -8 : 8 }}
                animate={{ opacity: post._optimistic ? 0.65 : 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                style={{
                  background: 'var(--bg-2)', borderRadius: 'var(--r-lg)',
                  border: `1px solid ${post._optimistic ? 'var(--sep)' : 'var(--sep-2)'}`,
                  padding: '1.25rem', display: 'flex', flexDirection: 'column',
                }}
              >
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.875rem' }}>
                  <div style={{
                    width: 34, height: 34, borderRadius: 'var(--r-sm)',
                    background: 'var(--bg-3)', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {post.is_anonymous
                      ? <Shield size={16} strokeWidth={2} color="var(--text-3)" />
                      : <User size={16} strokeWidth={2} color="var(--text-2)" />}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: '600', fontSize: '0.88rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>
                        {post.is_anonymous ? post.alias_name : post.users?.username}
                      </span>
                      {isGlobal && post.campuses && (
                        <span style={{
                          fontSize: '0.7rem', padding: '0.15rem 0.45rem',
                          background: 'var(--bg-3)', borderRadius: 'var(--r-xs)',
                          color: 'var(--text-3)', fontWeight: '500',
                          display: 'flex', alignItems: 'center', gap: '0.25rem',
                        }}>
                          <Globe size={9} strokeWidth={2} /> {post.campuses.name}
                        </span>
                      )}
                      {post._optimistic && (
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: '500' }}>Sending…</span>
                      )}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-3)', marginTop: '0.1rem' }}>
                      {new Date(post.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </p>
                  </div>

                  {!post._optimistic && !isOwnPost && !post.is_anonymous && (
                    isPending ? (
                      <span style={{
                        padding: '0.35rem 0.85rem', borderRadius: 'var(--r-pill)',
                        border: '1px solid var(--sep-2)', background: 'transparent',
                        color: 'var(--text-3)', fontSize: '0.75rem', fontWeight: '500',
                        display: 'flex', alignItems: 'center', gap: '0.3rem',
                      }}>
                        <MoreHorizontal size={12} strokeWidth={2} /> Sent
                      </span>
                    ) : isConnected ? (
                      <button onClick={() => handleMessageClick(post.user_id)} style={{
                        padding: '0.35rem 0.85rem', borderRadius: 'var(--r-pill)',
                        border: '1px solid var(--sep)', background: 'transparent',
                        color: 'var(--text-1)', fontSize: '0.75rem', fontWeight: '500',
                        cursor: 'pointer', transition: 'background var(--t-fast)', minHeight: 44,
                      }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        Message
                      </button>
                    ) : (
                      <button onClick={() => handleConnect(post.user_id)} style={{
                        padding: '0.35rem 0.85rem', borderRadius: 'var(--r-pill)',
                        border: 'none', background: 'var(--accent)',
                        color: 'var(--accent-fg)', fontSize: '0.75rem', fontWeight: '600',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem',
                        transition: 'opacity var(--t-fast)', minHeight: 44,
                      }}
                        onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
                        onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                      >
                        <UserPlus size={12} strokeWidth={2} /> Connect
                      </button>
                    )
                  )}
                </div>

                {/* Content */}
                <p style={{ fontSize: '0.95rem', color: 'var(--text-1)', lineHeight: '1.65', margin: '0 0 1rem 0', fontWeight: '400' }}>
                  {post.content}
                </p>
                {post.media_url && (
                  <div style={{ borderRadius: 'var(--r-lg)', overflow: 'hidden', border: '1px solid var(--sep-2)', marginBottom: '1rem' }}>
                    {post.media_type === 'image'
                      ? <img src={post.media_url} style={{ width: '100%', display: 'block' }} alt="" loading="lazy" />
                      : <video src={post.media_url} controls style={{ width: '100%', display: 'block' }} />}
                  </div>
                )}

                {/* Actions */}
                {!post._optimistic && (
                  <>
                    <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid var(--sep-2)', paddingTop: '0.75rem' }}>
                      <PostAction icon={<MessageSquare size={15} strokeWidth={2} />} label="Comment" active={expandedComments[post.id]} onClick={() => setExpandedComments(p => ({ ...p, [post.id]: !p[post.id] }))} />
                      <PostAction icon={<Share2 size={15} strokeWidth={2} />} label="Share" onClick={() => {}} />
                    </div>
                    <AnimatePresence>
                      {expandedComments[post.id] && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
                          <CommentSection postId={post.id} />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                )}
              </motion.article>
            )
          })}
        </AnimatePresence>

        {posts.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
            style={{
              textAlign: 'center', padding: '3.5rem 2rem',
              background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
              border: '1px solid var(--sep-2)',
            }}
          >
            <div style={{
              width: 52, height: 52, borderRadius: 'var(--r-xl)',
              background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 1rem', color: 'var(--text-3)',
            }}>
              <Feather size={22} strokeWidth={1.5} />
            </div>
            <p style={{ color: 'var(--text-1)', fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.4rem' }}>No posts yet</p>
            <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', lineHeight: '1.6' }}>The frequency is silent. Be the first to pulse.</p>
          </motion.div>
        )}
      </div>
    </PullToRefresh>
  )
}

const SkeletonPost = () => (
  <div style={{
    background: 'var(--bg-2)', borderRadius: 'var(--r-lg)',
    border: '1px solid var(--sep-2)', padding: '1.25rem',
  }}>
    <style>{`@keyframes shimmer{0%{opacity:.4}50%{opacity:.7}100%{opacity:.4}}`}</style>
    <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.875rem' }}>
      <div style={{ width: 34, height: 34, borderRadius: 'var(--r-sm)', background: 'var(--bg-3)', animation: 'shimmer 1.4s ease-in-out infinite' }} />
      <div style={{ flex: 1 }}>
        <div style={{ height: 12, width: '35%', background: 'var(--bg-3)', borderRadius: 6, marginBottom: 6, animation: 'shimmer 1.4s ease-in-out infinite' }} />
        <div style={{ height: 10, width: '20%', background: 'var(--bg-3)', borderRadius: 6, animation: 'shimmer 1.4s ease-in-out infinite 0.1s' }} />
      </div>
    </div>
    <div style={{ height: 12, background: 'var(--bg-3)', borderRadius: 6, marginBottom: 8, animation: 'shimmer 1.4s ease-in-out infinite 0.05s' }} />
    <div style={{ height: 12, background: 'var(--bg-3)', borderRadius: 6, marginBottom: 8, width: '80%', animation: 'shimmer 1.4s ease-in-out infinite 0.1s' }} />
    <div style={{ height: 12, background: 'var(--bg-3)', borderRadius: 6, width: '60%', animation: 'shimmer 1.4s ease-in-out infinite 0.15s' }} />
  </div>
)

const PostAction: React.FC<{ icon: any; label: string; onClick: () => void; active?: boolean }> = ({ icon, label, onClick, active }) => (
  <button
    onClick={e => { e.stopPropagation(); onClick() }}
    style={{
      display: 'flex', alignItems: 'center', gap: '0.4rem',
      padding: '0.45rem 0.85rem', borderRadius: 'var(--r-sm)', border: 'none',
      background: active ? 'var(--accent-3)' : 'var(--bg-3)',
      color: active ? 'var(--text-1)' : 'var(--text-2)',
      cursor: 'pointer', fontSize: '0.8rem', fontWeight: '500',
      fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
      transition: 'background var(--t-fast), color var(--t-fast)',
      minHeight: 44,
    }}
    onMouseEnter={e => e.currentTarget.style.background = 'var(--accent-3)'}
    onMouseLeave={e => e.currentTarget.style.background = active ? 'var(--accent-3)' : 'var(--bg-3)'}
  >
    {icon} {label}
  </button>
)

export default PostList
