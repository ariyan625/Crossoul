import React, { useEffect, useState, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Share2, UserPlus, Shield, MoreHorizontal, Globe, User, RefreshCw, WifiOff, Feather, Heart, Trash2, Clock, Lock, FlameKindling, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useScrollMemory } from '../../hooks/useScrollMemory'
import { appEvents } from '../../events'
import { getCached, setCached } from '../../hooks/useCache'
import { useToast } from '../shared/Toast'
import { buildShareUrl } from '../../lib/deepLink'
import CommentSection from './CommentSection'
import PullToRefresh from '../shared/PullToRefresh'

interface Post {
  id: string; content: string; media_url: string | null
  media_type: 'image' | 'video' | null; is_anonymous: boolean
  alias_name: string | null; created_at: string; user_id: string
  campus_id: string | null; campuses?: { name: string }; users: { username: string }
  _optimistic?: boolean
  post_type?: 'post' | 'poll' | 'capsule' | 'confession'
  publish_at?: string | null
}

interface PollOption { text: string; votes: number }
interface PollData { options: PollOption[]; ends_at: string | null }

interface PostListProps {
  campusId: string
  onNavigate?: (view: string, data?: any) => void
}

const TIMEOUT_MS = 7000

const PostList: React.FC<PostListProps> = ({ campusId, onNavigate }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const CACHE_KEY = `posts:${campusId}`
  const [posts, setPosts] = useState<Post[]>(() => getCached<Post[]>(CACHE_KEY) ?? [])
  const [loading, setLoading] = useState(() => getCached<Post[]>(CACHE_KEY) === null)
  const [timedOut, setTimedOut] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({})
  const [connections, setConnections] = useState<{ id: string; status: string }[]>([])
  // likes: postId → { count, liked }
  const [likes, setLikes] = useState<Record<string, { count: number; liked: boolean }>>({})
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [polls, setPolls] = useState<Record<string, PollData>>({})
  const [myVotes, setMyVotes] = useState<Record<string, number>>({})
  const [votingId, setVotingId] = useState<string | null>(null)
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
      const ids = data.map((p: any) => p.id)
      if (user) fetchLikesForPosts(ids)
      const pollIds = data.filter((p: any) => p.post_type === 'poll').map((p: any) => p.id)
      if (pollIds.length) fetchPollData(pollIds)
    }
    setLoading(false)
  }

  const fetchPollData = async (postIds: string[]) => {
    const { data: pollData } = await supabase.from('post_polls').select('*').in('post_id', postIds)
    if (pollData?.length) {
      const newPolls: Record<string, PollData> = {}
      pollData.forEach((p: any) => { newPolls[p.post_id] = { options: p.options, ends_at: p.ends_at } })
      setPolls(prev => ({ ...prev, ...newPolls }))
    }
    if (user && pollData?.length) {
      const { data: voteData } = await supabase.from('poll_votes').select('post_id, option_index')
        .in('post_id', pollData.map((p: any) => p.post_id)).eq('user_id', user.id)
      if (voteData?.length) {
        const newVotes: Record<string, number> = {}
        voteData.forEach((v: any) => { newVotes[v.post_id] = v.option_index })
        setMyVotes(prev => ({ ...prev, ...newVotes }))
      }
    }
  }

  const handleVote = async (postId: string, optionIndex: number) => {
    if (!user || votingId === postId) return
    const currentPoll = polls[postId]
    if (!currentPoll) return
    const prevVoteIdx = myVotes[postId]
    if (prevVoteIdx === optionIndex) return

    setVotingId(postId)
    const newOpts = currentPoll.options.map((o, i) => {
      let votes = o.votes || 0
      if (i === prevVoteIdx) votes = Math.max(0, votes - 1)
      if (i === optionIndex) votes = votes + 1
      return { ...o, votes }
    })
    setMyVotes(prev => ({ ...prev, [postId]: optionIndex }))
    setPolls(prev => ({ ...prev, [postId]: { ...currentPoll, options: newOpts } }))

    await Promise.all([
      supabase.from('poll_votes').upsert(
        { post_id: postId, user_id: user.id, option_index: optionIndex },
        { onConflict: 'post_id,user_id' }
      ),
      supabase.from('post_polls').update({ options: newOpts }).eq('post_id', postId),
    ])
    setVotingId(null)
  }

  const getCapsuleCountdown = (publishAt: string) => {
    const diff = new Date(publishAt).getTime() - Date.now()
    if (diff <= 0) return null
    const days = Math.floor(diff / 86400000)
    const hours = Math.floor((diff % 86400000) / 3600000)
    const minutes = Math.floor((diff % 3600000) / 60000)
    if (days > 0) return `Opens in ${days}d ${hours}h`
    if (hours > 0) return `Opens in ${hours}h ${minutes}m`
    return `Opens in ${minutes}m`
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

  const fetchLikesForPosts = async (postIds: string[]) => {
    if (!postIds.length || !user) return
    const { data: counts } = await supabase
      .from('post_likes').select('post_id')
      .in('post_id', postIds)
    const { data: myLikes } = await supabase
      .from('post_likes').select('post_id')
      .in('post_id', postIds).eq('user_id', user.id)
    if (!counts) return
    const countMap: Record<string, number> = {}
    const likedSet = new Set((myLikes ?? []).map((r: any) => r.post_id))
    counts.forEach((r: any) => { countMap[r.post_id] = (countMap[r.post_id] ?? 0) + 1 })
    setLikes(prev => {
      const next = { ...prev }
      postIds.forEach(id => {
        next[id] = { count: countMap[id] ?? 0, liked: likedSet.has(id) }
      })
      return next
    })
  }

  const handleLike = async (postId: string) => {
    if (!user) return
    const current = likes[postId] ?? { count: 0, liked: false }
    // Optimistic update
    setLikes(prev => ({ ...prev, [postId]: { count: current.liked ? current.count - 1 : current.count + 1, liked: !current.liked } }))
    if (current.liked) {
      await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', user.id)
    } else {
      const { error } = await supabase.from('post_likes').insert({ post_id: postId, user_id: user.id })
      if (error) setLikes(prev => ({ ...prev, [postId]: current }))
    }
  }

  const handleShare = async (postId: string) => {
    const url = buildShareUrl('communal', postId)
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Check this out on Crossoul', url })
      } else {
        await navigator.clipboard.writeText(url)
        showToast('Link copied')
      }
    } catch {
      try { await navigator.clipboard.writeText(url); showToast('Link copied') } catch { /* denied */ }
    }
  }

  const handleDeletePost = async (postId: string) => {
    setOpenMenuId(null)
    setPosts(prev => prev.filter(p => p.id !== postId))
    const { error } = await supabase.from('posts').delete().eq('id', postId).eq('user_id', user!.id)
    if (error) {
      showToast('Failed to delete post')
      fetchPosts()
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
      <div ref={scrollRef} onScroll={saveScroll} onClick={() => openMenuId && setOpenMenuId(null)} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--dial-gap, 0.75rem)' }}>
        <AnimatePresence initial={false}>
          {posts.map((post) => {
            const conn = connections.find(c => c.id === post.user_id)
            const isConnected = conn?.status === 'connected'
            const isPending = conn?.status === 'pending'
            const isOwnPost = user?.id === post.user_id
            const postType = post.post_type ?? 'post'
            const isCapsule = postType === 'capsule'
            const isConfession = postType === 'confession'
            const isPoll = postType === 'poll'
            const capsuleLocked = isCapsule && !!post.publish_at && new Date(post.publish_at) > new Date()
            if (capsuleLocked && !isOwnPost) return null

            return (
              <motion.article
                key={post.id}
                className="card post-card"
                data-own-post={isOwnPost ? '1' : undefined}
                initial={{ opacity: 0, y: post._optimistic ? -8 : 8 }}
                animate={{ opacity: post._optimistic ? 0.65 : 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                style={{
                  border: isConfession ? '1px solid rgba(239,68,68,0.25)' : post._optimistic ? '1px solid var(--sep)' : undefined,
                  padding: 'var(--dial-pad, 1.25rem 1.375rem)',
                  borderRadius: 'var(--dial-r, var(--r-xl))',
                  fontWeight: 'var(--dial-fw, 500)' as any,
                  letterSpacing: 'var(--dial-track, var(--tracking))',
                  display: 'flex', flexDirection: 'column',
                  willChange: 'transform',
                  background: capsuleLocked ? 'var(--bg-2)' : undefined,
                }}
              >
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.875rem' }}>
                  <div style={{
                    width: 40, height: 40,
                    borderRadius: post.is_anonymous ? 'var(--r-sm)' : '50%',
                    background: 'var(--bg-3)', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '1px solid var(--sep-2)',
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
                      {isConfession && (
                        <span style={{
                          fontSize: '0.66rem', padding: '0.15rem 0.45rem',
                          background: 'rgba(239,68,68,0.12)', borderRadius: 'var(--r-xs)',
                          color: 'var(--red)', fontWeight: '600',
                          display: 'flex', alignItems: 'center', gap: '0.25rem',
                          textTransform: 'uppercase', letterSpacing: '0.05em',
                        }}>
                          <FlameKindling size={9} strokeWidth={2} /> Confession
                        </span>
                      )}
                      {isPoll && (
                        <span style={{
                          fontSize: '0.66rem', padding: '0.15rem 0.45rem',
                          background: 'rgba(99,102,241,0.12)', borderRadius: 'var(--r-xs)',
                          color: '#818cf8', fontWeight: '600',
                          textTransform: 'uppercase', letterSpacing: '0.05em',
                        }}>Poll</span>
                      )}
                      {isCapsule && (
                        <span style={{
                          fontSize: '0.66rem', padding: '0.15rem 0.45rem',
                          background: 'rgba(245,158,11,0.12)', borderRadius: 'var(--r-xs)',
                          color: '#f59e0b', fontWeight: '600',
                          display: 'flex', alignItems: 'center', gap: '0.25rem',
                          textTransform: 'uppercase', letterSpacing: '0.05em',
                        }}>
                          <Clock size={9} strokeWidth={2} /> Capsule
                        </span>
                      )}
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

                  {!post._optimistic && isOwnPost && (
                    <div style={{ position: 'relative' }}>
                      <button
                        onClick={e => { e.stopPropagation(); setOpenMenuId(p => p === post.id ? null : post.id) }}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: '0.35rem', borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center', minWidth: 44, minHeight: 44, justifyContent: 'center' }}
                      >
                        <MoreHorizontal size={16} strokeWidth={2} />
                      </button>
                      <AnimatePresence>
                        {openMenuId === post.id && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: -4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.92, y: -4 }}
                            transition={{ duration: 0.13 }}
                            onClick={e => e.stopPropagation()}
                            style={{ position: 'absolute', top: '110%', right: 0, zIndex: 50, minWidth: 140, background: 'var(--glass-modal)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--shadow-lg)', overflow: 'hidden' }}
                          >
                            <button
                              onClick={() => handleDeletePost(post.id)}
                              style={{ width: '100%', padding: '0.7rem 1rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--red)', fontSize: '0.875rem', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.6rem', fontFamily: 'var(--font)', textAlign: 'left' }}
                              onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.08)'}
                              onMouseLeave={e => e.currentTarget.style.background = 'none'}
                            >
                              <Trash2 size={14} strokeWidth={2} /> Delete post
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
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

                {/* Capsule locked state */}
                {capsuleLocked ? (
                  <div style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    padding: '2rem 1rem', gap: '0.75rem', textAlign: 'center',
                    background: 'rgba(245,158,11,0.05)', borderRadius: 'var(--r-lg)',
                    border: '1px dashed rgba(245,158,11,0.3)', marginBottom: '1rem',
                  }}>
                    <div style={{ width: 44, height: 44, borderRadius: 'var(--r-lg)', background: 'rgba(245,158,11,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Lock size={20} strokeWidth={1.5} color="#f59e0b" />
                    </div>
                    <div>
                      <p style={{ fontWeight: '600', color: 'var(--text-1)', fontSize: '0.9rem', marginBottom: '0.25rem' }}>Time Capsule Sealed</p>
                      <p style={{ color: '#f59e0b', fontSize: '0.8rem', fontWeight: '500' }}>
                        {getCapsuleCountdown(post.publish_at!)}
                      </p>
                      <p style={{ color: 'var(--text-3)', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                        Unlocks {new Date(post.publish_at!).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Content */}
                    {post.content && (
                      <p style={{ fontSize: '0.95rem', color: 'var(--text-1)', lineHeight: '1.65', margin: '0 0 1rem 0', fontWeight: '400' }}>
                        {post.content}
                      </p>
                    )}
                    {post.media_url && (
                      <div style={{ borderRadius: 'var(--r-lg)', overflow: 'hidden', border: '1px solid var(--sep-2)', marginBottom: '1rem' }}>
                        {post.media_type === 'image'
                          ? <img src={post.media_url} style={{ width: '100%', display: 'block' }} alt="Post image" loading="lazy" />
                          : <video src={post.media_url} controls playsInline style={{ width: '100%', display: 'block' }} />}
                      </div>
                    )}

                    {/* Poll UI */}
                    {isPoll && polls[post.id] && (() => {
                      const poll = polls[post.id]
                      const voted = myVotes[post.id]
                      const totalVotes = poll.options.reduce((s, o) => s + (o.votes || 0), 0)
                      const isVoting = votingId === post.id
                      const pollEnded = poll.ends_at ? new Date(poll.ends_at) < new Date() : false
                      return (
                        <div style={{ marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          {poll.options.map((opt, i) => {
                            const pct = totalVotes > 0 ? Math.round((opt.votes || 0) / totalVotes * 100) : 0
                            const isMyVote = voted === i
                            return (
                              <button
                                key={i}
                                onClick={() => !pollEnded && handleVote(post.id, i)}
                                disabled={isVoting || pollEnded}
                                style={{
                                  position: 'relative', overflow: 'hidden',
                                  width: '100%', padding: '0.65rem 0.875rem',
                                  borderRadius: 'var(--r-lg)',
                                  border: isMyVote ? '1.5px solid #818cf8' : '1px solid var(--sep-2)',
                                  background: 'var(--bg-3)',
                                  cursor: pollEnded ? 'default' : 'pointer',
                                  fontFamily: 'var(--font)', textAlign: 'left',
                                  transition: 'border-color 0.15s',
                                }}
                              >
                                {/* Progress fill */}
                                {(voted !== undefined || pollEnded) && (
                                  <div style={{
                                    position: 'absolute', inset: 0, left: 0, top: 0,
                                    width: `${pct}%`, height: '100%',
                                    background: isMyVote ? 'rgba(99,102,241,0.12)' : 'rgba(255,255,255,0.04)',
                                    transition: 'width 0.4s ease',
                                    pointerEvents: 'none',
                                  }} />
                                )}
                                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    {isMyVote && <CheckCircle2 size={13} strokeWidth={2} color="#818cf8" />}
                                    <span style={{ fontSize: '0.875rem', fontWeight: isMyVote ? '600' : '400', color: isMyVote ? 'var(--text-1)' : 'var(--text-2)' }}>{opt.text}</span>
                                  </div>
                                  {(voted !== undefined || pollEnded) && (
                                    <span style={{ fontSize: '0.75rem', fontWeight: '600', color: isMyVote ? '#818cf8' : 'var(--text-3)', flexShrink: 0 }}>{pct}%</span>
                                  )}
                                </div>
                              </button>
                            )
                          })}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.72rem', color: 'var(--text-3)', marginTop: '0.125rem' }}>
                            <span>{totalVotes} vote{totalVotes !== 1 ? 's' : ''}</span>
                            {poll.ends_at && (
                              <>
                                <span>·</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: pollEnded ? 'var(--red)' : 'var(--text-3)' }}>
                                  <Clock size={10} strokeWidth={2} />
                                  {pollEnded ? 'Ended' : `Ends ${new Date(poll.ends_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      )
                    })()}
                  </>
                )}

                {/* Actions */}
                {!post._optimistic && !capsuleLocked && (
                  <>
                    <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid var(--sep-2)', paddingTop: '0.75rem', flexWrap: 'wrap' }}>
                      <PostAction icon={<MessageSquare size={15} strokeWidth={2} />} label="Comment" active={expandedComments[post.id]} onClick={() => setExpandedComments(p => ({ ...p, [post.id]: !p[post.id] }))} />
                      <PostAction
                        icon={<Heart size={15} strokeWidth={2} fill={likes[post.id]?.liked ? 'currentColor' : 'none'} />}
                        label={String(likes[post.id]?.count ?? 0)}
                        active={!!likes[post.id]?.liked}
                        onClick={() => handleLike(post.id)}
                      />
                      <PostAction icon={<Share2 size={15} strokeWidth={2} />} label="Share" onClick={() => handleShare(post.id)} />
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
    background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
    border: '1px solid var(--sep-2)', padding: '1.25rem 1.375rem',
  }}>
    <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.875rem' }}>
      <div className="shimmer" style={{ width: 40, height: 40, borderRadius: '50%', flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div className="shimmer" style={{ height: 12, width: '38%', borderRadius: 6, marginBottom: 8 }} />
        <div className="shimmer" style={{ height: 10, width: '22%', borderRadius: 6 }} />
      </div>
    </div>
    <div className="shimmer" style={{ height: 13, borderRadius: 6, marginBottom: 8 }} />
    <div className="shimmer" style={{ height: 13, borderRadius: 6, marginBottom: 8, width: '82%' }} />
    <div className="shimmer" style={{ height: 13, borderRadius: 6, width: '62%', marginBottom: '1.25rem' }} />
    <div style={{ display: 'flex', gap: '0.5rem' }}>
      <div className="shimmer" style={{ height: 36, width: 68, borderRadius: 'var(--r-pill)' }} />
      <div className="shimmer" style={{ height: 36, width: 60, borderRadius: 'var(--r-pill)' }} />
      <div className="shimmer" style={{ height: 36, width: 56, borderRadius: 'var(--r-pill)', marginLeft: 'auto' }} />
    </div>
  </div>
)

const PostAction: React.FC<{ icon: any; label: string; onClick: () => void; active?: boolean }> = ({ icon, label, onClick, active }) => (
  <button
    onClick={e => { e.stopPropagation(); onClick() }}
    style={{
      display: 'flex', alignItems: 'center', gap: '0.4rem',
      padding: '0.45rem 0.875rem', borderRadius: 'var(--r-pill)', border: 'none',
      background: active ? 'var(--accent-3)' : 'var(--bg-3)',
      color: active ? 'var(--text-1)' : 'var(--text-2)',
      cursor: 'pointer', fontSize: '0.8rem', fontWeight: '500',
      fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
      transition: 'background var(--t-fast), color var(--t-fast)',
      minHeight: 44,
    }}
    onMouseEnter={e => { e.currentTarget.style.background = 'var(--accent-3)'; e.currentTarget.style.color = 'var(--text-1)' }}
    onMouseLeave={e => { e.currentTarget.style.background = active ? 'var(--accent-3)' : 'var(--bg-3)'; e.currentTarget.style.color = active ? 'var(--text-1)' : 'var(--text-2)' }}
  >
    {icon} {label}
  </button>
)

export default PostList
