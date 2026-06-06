import React, { useEffect, useState, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { MessagesSquare, Flame, Send, Shield, MoreHorizontal, Globe, RefreshCw, WifiOff, Feather, Heart, Trash2, Clock, Lock, FlameKindling, CheckCircle2, Flag, Ban } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useScrollMemory } from '../../hooks/useScrollMemory'
import { appEvents } from '../../events'
import { getCached, setCached } from '../../hooks/useCache'
import { useToast } from '../shared/Toast'
import ForwardSheet from './ForwardSheet'
import CommentSection from './CommentSection'

// Bespoke CROSSOUL comment glyph — a speech bubble with a soul/resonance
// ripple inside (a voice carrying). Mimics the lucide icon prop API.
const SoulSpeak = ({ size = 18, strokeWidth = 2, color, className, style }:
  { size?: number; strokeWidth?: number; color?: string; className?: string; style?: React.CSSProperties; fill?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? 'currentColor'}
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden="true">
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
    <circle cx="9" cy="11.8" r="1.05" fill={color ?? 'currentColor'} stroke="none" />
    <path d="M12.6 9.7a3 3 0 0 1 0 4.3" />
    <path d="M15.1 8a6 6 0 0 1 0 7.7" />
  </svg>
)

// Tiered comment glyph — icon + colour escalate with thread size.
//  0–9  → resonance-speech mark (bespoke), muted (inherits)
//  10–49 → stacked bubbles, ink (active thread)
//  50+  → buzzing flame, warm terracotta (hot)
function commentTier(n: number): { Icon: React.ComponentType<any>; color?: string; buzz?: boolean } {
  if (n >= 50) return { Icon: Flame, color: '#D97742', buzz: true }
  if (n >= 10) return { Icon: MessagesSquare, color: 'var(--text-1)' }
  return { Icon: SoulSpeak }
}
import PullToRefresh from '../shared/PullToRefresh'
import { type FrequencyId, scopeFor } from '../dial/dialModes'

interface Post {
  id: string; content: string; media_url: string | null
  media_type: 'image' | 'video' | null; is_anonymous: boolean
  alias_name: string | null; created_at: string; user_id: string | null
  campus_id: string | null; campuses?: { name: string }; users: { username: string; avatar_url?: string | null }
  _optimistic?: boolean
  post_type?: 'post' | 'poll' | 'capsule' | 'confession'
  publish_at?: string | null
}

interface PollOption { text: string; votes: number }
interface PollData { options: PollOption[]; ends_at: string | null }

interface PostListProps {
  campusId: string
  onNavigate?: (view: string, data?: any) => void
  frequency?: FrequencyId
  confessionsOnly?: boolean
  circleId?: string
  onCreatePost?: () => void
}

const INK_PALETTE = [
  '#1F2937', '#374151', '#0F172A', '#1E293B',
  '#27272A', '#3F3F46', '#1C1917', '#292524',
]

function avatarBg(u: string) {
  let h = 0
  for (let i = 0; i < u.length; i++) { h = ((h << 5) - h) + u.charCodeAt(i); h |= 0 }
  return INK_PALETTE[Math.abs(h) % INK_PALETTE.length]
}

function relativeTime(d: string) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000)
  if (s < 60) return 'now'
  const m = Math.floor(s / 60); if (m < 60) return `${m}m`
  const h = Math.floor(m / 60); if (h < 24) return `${h}h`
  const dy = Math.floor(h / 24); if (dy < 7) return `${dy}d`
  return new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

const TIMEOUT_MS = 7000

const PostList: React.FC<PostListProps> = ({ campusId, onNavigate, frequency, confessionsOnly, circleId, onCreatePost }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const CACHE_KEY = `posts:${campusId}:${frequency ?? 'pulse'}:${confessionsOnly ? '1' : '0'}:${circleId ?? ''}`
  const [posts, setPosts] = useState<Post[]>(() => getCached<Post[]>(CACHE_KEY) ?? [])
  const [loading, setLoading] = useState(() => getCached<Post[]>(CACHE_KEY) === null)
  const [timedOut, setTimedOut] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({})
  const [connections, setConnections] = useState<{ id: string; status: string }[]>([])
  const [likes, setLikes] = useState<Record<string, { count: number; liked: boolean }>>({})
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({})
  const [forwardPost, setForwardPost] = useState<{ id: string; excerpt: string } | null>(null)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [hiddenUserIds, setHiddenUserIds] = useState<Set<string>>(() => new Set())
  const [polls, setPolls] = useState<Record<string, PollData>>({})
  const [myVotes, setMyVotes] = useState<Record<string, number>>({})
  const [votingId, setVotingId] = useState<string | null>(null)
  const { ref: scrollRef, save: saveScroll, restore: restoreScroll } = useScrollMemory(`posts:${campusId}`)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pollChanRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  // Debounce poll-vote broadcasts so a flood (incl. forged ones) can't trigger a
  // refetch storm — coalesce into one batched refetch, capped at 30 unique polls.
  const pendingPollIds = useRef<Set<string>>(new Set())
  const pollDebounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const isGlobal = !campusId || campusId === 'global'

  useEffect(() => {
    fetchPosts()
    if (user) fetchConnections()

    const channel = supabase
      .channel(`posts:${campusId}:${frequency ?? 'pulse'}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, (payload: any) => {
        if (!confessionsOnly) fetchSinglePost(payload.new.id)
      })
      .subscribe()

    // poll_votes is now own-row only (RLS lockdown), so postgres_changes won't
    // deliver OTHER users' votes. Use a broadcast channel instead: a voter
    // announces, every viewer refetches that poll's tallies. (See handleVote.)
    const pollChan = supabase
      .channel('poll-votes-live')
      .on('broadcast', { event: 'vote' }, ({ payload }: any) => {
        if (!payload?.postId) return
        if (pendingPollIds.current.size < 30) pendingPollIds.current.add(payload.postId)
        clearTimeout(pollDebounce.current)
        pollDebounce.current = setTimeout(() => {
          const ids = [...pendingPollIds.current]; pendingPollIds.current.clear()
          if (ids.length) fetchPollData(ids)
        }, 700)
      })
      .subscribe()
    pollChanRef.current = pollChan

    const unsubOptimistic = appEvents.on('post:optimistic', (post: Post) => {
      if (confessionsOnly) return
      if (post.campus_id === (isGlobal ? null : campusId) || isGlobal) {
        setPosts(prev => [post, ...prev.filter(p => !p._optimistic)])
      }
    })

    const unsubConfirmed = appEvents.on('post:confirmed', (postId: string) => {
      fetchSinglePost(postId)
    })

    const unsubFailed = appEvents.on('post:failed', () => {
      setPosts(prev => prev.filter(p => !p._optimistic))
    })

    return () => {
      supabase.removeChannel(channel)
      supabase.removeChannel(pollChan)
      clearTimeout(pollDebounce.current)
      unsubOptimistic()
      unsubConfirmed()
      unsubFailed()
    }
  }, [campusId, user, frequency, confessionsOnly])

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

    const scope = isGlobal && frequency ? scopeFor(frequency, null) : null

    let connectedIds: string[] = []
    if (scope?.connectionsOnly && user) {
      const { data: conns } = await supabase
        .from('connections')
        .select('requester_id, receiver_id')
        .or(`requester_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .eq('status', 'connected')
      connectedIds = (conns ?? []).map((c: any) =>
        c.requester_id === user.id ? c.receiver_id : c.requester_id
      )
      if (connectedIds.length === 0) {
        setPosts([])
        setLoading(false)
        return
      }
    }

    let query = supabase.from('posts_safe').select('*')

    if (circleId) {
      query = query.eq('circle_id', circleId).order('created_at', { ascending: false }).limit(100)
    } else {
      if (!isGlobal) {
        query = query.eq('campus_id', campusId)
      }
      if (scope?.connectionsOnly && connectedIds.length > 0) {
        query = query.in('user_id', connectedIds)
      }
      if (confessionsOnly) {
        query = query.eq('post_type', 'confession')
      }
      if (scope?.sortByLikes) {
        query = query.order('score', { ascending: false }).order('created_at', { ascending: false })
      } else {
        query = query.order('created_at', { ascending: false })
      }
      // Always cap the feed. Without this the default path fetched EVERY post —
      // unbounded payload + slow query as the table grows (resource exhaustion).
      query = query.limit(scope?.limit ?? 100)
    }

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
      setLoading(false)
      return
    }

    const rows = (data ?? []) as any[]
    // Secondary counts patch in after — they never block the skeleton.
    const fireCounts = (list: Post[]) => {
      const ids = list.map(p => p.id)
      if (user) fetchLikesForPosts(ids)
      fetchCommentCounts(ids)
      const pollIds = list.filter(p => p.post_type === 'poll').map(p => p.id)
      if (pollIds.length) fetchPollData(pollIds)
    }

    // Migration 040 embeds author + campus straight into posts_safe → the feed is
    // ONE round-trip, no hydrate hop. Pre-migration the column is absent, so we
    // fall back to the old two-step hydrate (identical behaviour as before).
    const embedded = rows.length === 0 || 'author_username' in rows[0]
    if (embedded) {
      const mapped: Post[] = rows.map(p => ({
        ...p,
        users: p.user_id
          ? { username: p.author_username ?? 'Unknown', avatar_url: p.author_avatar_url ?? null }
          : { username: p.alias_name ?? 'Anonymous' },
        campuses: p.campus_name ? { name: p.campus_name } : undefined,
      }))
      setPosts(mapped)
      setCached(CACHE_KEY, mapped)
      setLoading(false)
      fireCounts(mapped)
    } else {
      const hydrated = await hydratePosts(rows as Post[])
      setPosts(hydrated)
      setCached(CACHE_KEY, hydrated)
      setLoading(false)
      fireCounts(hydrated)
    }
  }

  const hydratePosts = async (rows: Post[]): Promise<Post[]> => {
    const userIds = [...new Set(rows.map(p => p.user_id).filter(Boolean))] as string[]
    const campusIds = [...new Set(rows.map(p => p.campus_id).filter(Boolean))] as string[]

    const [usersRes, campusesRes] = await Promise.all([
      userIds.length
        ? supabase.from('users').select('id, username, avatar_url').in('id', userIds)
        : Promise.resolve({ data: [], error: null } as any),
      campusIds.length
        ? supabase.from('campuses').select('id, name').in('id', campusIds)
        : Promise.resolve({ data: [], error: null } as any),
    ])

    const userMap = new Map<string, { username: string; avatar_url?: string | null }>((usersRes.data ?? []).map((u: any) => [u.id, { username: u.username, avatar_url: u.avatar_url }]))
    const campusMap = new Map<string, { name: string }>((campusesRes.data ?? []).map((c: any) => [c.id, { name: c.name }]))

    return rows.map(post => ({
      ...post,
      users: post.user_id ? (userMap.get(post.user_id) ?? { username: 'Unknown' }) : { username: post.alias_name ?? 'Anonymous' },
      campuses: post.campus_id ? campusMap.get(post.campus_id) : undefined,
    }))
  }

  const fetchPollData = async (postIds: string[]) => {
    const [pollRes, myVotesRes, tallyRes] = await Promise.all([
      supabase.from('post_polls').select('*').in('post_id', postIds),
      user
        ? supabase.from('poll_votes').select('post_id, option_index').in('post_id', postIds).eq('user_id', user.id)
        : Promise.resolve({ data: null, error: null }),
      // Aggregate tallies via RPC — individual votes stay private (migration 042).
      supabase.rpc('poll_tallies', { p_post_ids: postIds }),
    ])

    const counts: Record<string, number[]> = {}
    let tallies = tallyRes.data as any[] | null
    if ((tallyRes as any).error) {
      // pre-042 fallback: raw votes (each row = 1 vote)
      const { data } = await supabase.from('poll_votes').select('post_id, option_index').in('post_id', postIds)
      tallies = (data ?? []).map((v: any) => ({ post_id: v.post_id, option_index: v.option_index, votes: 1 }))
    }
    ;(tallies ?? []).forEach((v: any) => {
      if (!counts[v.post_id]) counts[v.post_id] = []
      counts[v.post_id][v.option_index] = (counts[v.post_id][v.option_index] || 0) + Number(v.votes ?? 1)
    })

    if (pollRes.data?.length) {
      const newPolls: Record<string, PollData> = {}
      pollRes.data.forEach((p: any) => {
        const opts = (p.options as any[]).map((o: any, i: number) => ({
          ...o, votes: counts[p.post_id]?.[i] || 0,
        }))
        newPolls[p.post_id] = { options: opts, ends_at: p.ends_at }
      })
      setPolls(prev => ({ ...prev, ...newPolls }))
    }
    if (myVotesRes.data?.length) {
      const newVotes: Record<string, number> = {}
      myVotesRes.data.forEach((v: any) => { newVotes[v.post_id] = v.option_index })
      setMyVotes(prev => ({ ...prev, ...newVotes }))
    }
  }

  const handleVote = async (postId: string, optionIndex: number) => {
    if (!user || votingId === postId) return
    const currentPoll = polls[postId]
    if (!currentPoll) return
    const prevVoteIdx = myVotes[postId]
    if (prevVoteIdx === optionIndex) return

    setVotingId(postId)
    // Optimistic local count: shift vote from prev option → new option
    const newOpts = currentPoll.options.map((o, i) => {
      let votes = o.votes || 0
      if (i === prevVoteIdx) votes = Math.max(0, votes - 1)
      if (i === optionIndex) votes = votes + 1
      return { ...o, votes }
    })
    setMyVotes(prev => ({ ...prev, [postId]: optionIndex }))
    setPolls(prev => ({ ...prev, [postId]: { ...currentPoll, options: newOpts } }))

    // Source of truth = poll_votes table only. Do NOT write counts to post_polls.
    await supabase.from('poll_votes').upsert(
      { post_id: postId, user_id: user.id, option_index: optionIndex },
      { onConflict: 'post_id,user_id' }
    )
    fetchPollData([postId])
    // Tell other viewers to refresh this poll's tallies (votes are private now).
    pollChanRef.current?.send({ type: 'broadcast', event: 'vote', payload: { postId } })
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
      .select('*')
      .eq('id', id)
      .single()
    if (data) {
      const [hydrated] = await hydratePosts([data as Post])
      setPosts(prev => {
        const withoutOptimistic = prev.filter(p => !p._optimistic)
        const alreadyExists = withoutOptimistic.some(p => p.id === hydrated.id)
        if (alreadyExists) return withoutOptimistic
        return [hydrated, ...withoutOptimistic]
      })
      // If new post is a poll, also fetch poll options/votes so it renders with the UI
      if (hydrated.post_type === 'poll') fetchPollData([hydrated.id])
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

  // Top-level comment counts per post (matches what the thread shows)
  const fetchCommentCounts = async (postIds: string[]) => {
    if (!postIds.length) return
    const { data } = await supabase
      .from('comments').select('post_id')
      .in('post_id', postIds).is('parent_id', null)
    if (!data) return
    const map: Record<string, number> = {}
    data.forEach((r: any) => { map[r.post_id] = (map[r.post_id] ?? 0) + 1 })
    setCommentCounts(prev => {
      const next = { ...prev }
      postIds.forEach(id => { next[id] = map[id] ?? 0 })
      return next
    })
  }

  const handleLike = async (postId: string) => {
    if (!user) return
    const current = likes[postId] ?? { count: 0, liked: false }
    setLikes(prev => ({ ...prev, [postId]: { count: current.liked ? current.count - 1 : current.count + 1, liked: !current.liked } }))
    if (current.liked) {
      await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', user.id)
    } else {
      const { error } = await supabase.from('post_likes').insert({ post_id: postId, user_id: user.id })
      if (error) setLikes(prev => ({ ...prev, [postId]: current }))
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

  const handleSafetyAction = async (action: 'report' | 'block', userId?: string, postId?: string) => {
    setOpenMenuId(null)
    if (action === 'block' && userId) {
      setHiddenUserIds(prev => new Set(prev).add(userId))
      showToast('User hidden from this session')
      return
    }
    if (action === 'report' && user) {
      const payload: Record<string, string> = { reporter_id: user.id, reason: 'inappropriate' }
      if (postId) payload.post_id = postId
      else if (userId) payload.reported_user_id = userId
      const { error } = await supabase.from('reports').insert(payload)
      if (error && error.code === '23505') {
        showToast('Already reported', 'error')
      } else if (error) {
        showToast('Failed to report', 'error')
      } else {
        showToast('Reported — we will review shortly')
      }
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
      <div>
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
      <div
        ref={scrollRef}
        onScroll={saveScroll}
        onClick={() => openMenuId && setOpenMenuId(null)}
        style={{ display: 'flex', flexDirection: 'column' }}
      >
        <AnimatePresence initial={false}>
          {posts.map((post) => {
            if (post.user_id && hiddenUserIds.has(post.user_id)) return null
            const postUserId = post.user_id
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

            const displayName = post.is_anonymous ? (post.alias_name || 'Anonymous') : (post.users?.username || 'Unknown')
            const avatarUrl = post.is_anonymous ? null : (post.users?.avatar_url || null)
            const avatarFallbackBg = post.is_anonymous ? null : avatarBg(post.users?.username || 'U')
            const likeData = likes[post.id] ?? { count: 0, liked: false }

            return (
              <motion.article
                key={post.id}
                className="cx-feed-post"
                data-own-post={isOwnPost ? '1' : undefined}
                initial={{ opacity: 0, y: post._optimistic ? -8 : 8 }}
                animate={{ opacity: post._optimistic ? 0.65 : 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                style={{
                  display: 'flex',
                  gap: '0.75rem',
                  padding: '0.875rem 1rem',
                  borderBottom: '1px solid var(--sep-2)',
                  background: isConfession ? 'rgba(239,68,68,0.02)' : 'transparent',
                  willChange: 'transform',
                }}
              >
                {/* Avatar column */}
                <div style={{ flexShrink: 0, paddingTop: '0.1rem' }}>
                  {post.is_anonymous ? (
                    <div style={{
                      width: 40, height: 40, borderRadius: '50%',
                      background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Shield size={16} strokeWidth={1.5} color="var(--text-3)" />
                    </div>
                  ) : (
                    <div style={{
                      width: 40, height: 40, borderRadius: '50%',
                      background: avatarUrl ? '#000' : avatarFallbackBg!,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0, overflow: 'hidden',
                    }}>
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <span style={{
                          color: '#fff', fontWeight: '700', fontSize: '0.875rem',
                          letterSpacing: '-0.01em', userSelect: 'none',
                          fontFamily: 'var(--font)',
                        }}>
                          {displayName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Content column */}
                <div style={{ flex: 1, minWidth: 0 }}>

                  {/* Header row */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.3rem' }}>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                      <span style={{
                        fontWeight: '700', fontSize: '0.9rem',
                        color: 'var(--text-1)', letterSpacing: '-0.01em',
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        maxWidth: '45vw',
                      }}>
                        {displayName}
                      </span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-4)', whiteSpace: 'nowrap' }}>
                        · {relativeTime(post.created_at)}
                      </span>

                      {isConfession && (
                        <span style={{
                          fontSize: '0.62rem', padding: '0.1rem 0.38rem',
                          background: 'rgba(239,68,68,0.1)', borderRadius: '99px',
                          color: '#ef4444', fontWeight: '700',
                          display: 'inline-flex', alignItems: 'center', gap: '0.2rem',
                          textTransform: 'uppercase', letterSpacing: '0.05em',
                        }}>
                          <FlameKindling size={8} strokeWidth={2.5} /> confess
                        </span>
                      )}
                      {isPoll && (
                        <span style={{
                          fontSize: '0.62rem', padding: '0.1rem 0.38rem',
                          background: 'rgba(99,102,241,0.1)', borderRadius: '99px',
                          color: '#818cf8', fontWeight: '700',
                          textTransform: 'uppercase', letterSpacing: '0.05em',
                        }}>poll</span>
                      )}
                      {isCapsule && (
                        <span style={{
                          fontSize: '0.62rem', padding: '0.1rem 0.38rem',
                          background: 'rgba(245,158,11,0.1)', borderRadius: '99px',
                          color: '#f59e0b', fontWeight: '700',
                          display: 'inline-flex', alignItems: 'center', gap: '0.2rem',
                          textTransform: 'uppercase', letterSpacing: '0.05em',
                        }}>
                          <Clock size={8} strokeWidth={2.5} /> capsule
                        </span>
                      )}
                      {isGlobal && post.campuses && (
                        <span style={{
                          fontSize: '0.68rem', padding: '0.1rem 0.38rem',
                          background: 'var(--bg-3)', borderRadius: '99px',
                          color: 'var(--text-3)', fontWeight: '500',
                          display: 'inline-flex', alignItems: 'center', gap: '0.2rem',
                        }}>
                          <Globe size={8} strokeWidth={2} /> {post.campuses.name}
                        </span>
                      )}
                      {post._optimistic && (
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-4)' }}>Sending…</span>
                      )}
                    </div>

                    {/* Header actions */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', flexShrink: 0 }}>
                      {!post._optimistic && !isOwnPost && !post.is_anonymous && postUserId && (
                        isPending ? (
                          <span style={{
                            fontSize: '0.7rem', color: 'var(--text-3)',
                            padding: '0.15rem 0.5rem',
                            border: '1px solid var(--sep-2)', borderRadius: '99px',
                          }}>Sent</span>
                        ) : isConnected ? (
                          <button
                            onClick={() => handleMessageClick(postUserId)}
                            style={{
                              padding: '0.2rem 0.6rem', borderRadius: '99px',
                              border: '1px solid var(--sep)', background: 'transparent',
                              color: 'var(--text-2)', fontSize: '0.7rem', fontWeight: '500',
                              cursor: 'pointer', fontFamily: 'var(--font)',
                            }}
                          >Msg</button>
                        ) : (
                          <button
                            onClick={() => handleConnect(postUserId)}
                            style={{
                              padding: '0.2rem 0.6rem', borderRadius: '99px',
                              border: '1.5px solid var(--accent)', background: 'transparent',
                              color: 'var(--accent)', fontSize: '0.7rem', fontWeight: '700',
                              cursor: 'pointer', fontFamily: 'var(--font)',
                            }}
                          >+ Follow</button>
                        )
                      )}

                      {!post._optimistic && isOwnPost && (
                        <div style={{ position: 'relative' }}>
                          <button
                            onClick={e => { e.stopPropagation(); setOpenMenuId(p => p === post.id ? null : post.id) }}
                            style={{
                              background: 'none', border: 'none', cursor: 'pointer',
                              color: 'var(--text-3)', padding: '0.25rem',
                              borderRadius: 'var(--r-sm)', display: 'flex',
                              alignItems: 'center', minWidth: 32, minHeight: 32,
                              justifyContent: 'center',
                            }}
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
                                style={{
                                  position: 'absolute', top: '110%', right: 0, zIndex: 50,
                                  minWidth: 140, background: 'var(--glass-modal)',
                                  backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
                                  border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)',
                                  boxShadow: 'var(--shadow-lg)', overflow: 'hidden',
                                }}
                              >
                                <button
                                  onClick={() => handleDeletePost(post.id)}
                                  style={{
                                    width: '100%', padding: '0.7rem 1rem',
                                    background: 'none', border: 'none', cursor: 'pointer',
                                    color: 'var(--red)', fontSize: '0.875rem', fontWeight: '500',
                                    display: 'flex', alignItems: 'center', gap: '0.6rem',
                                    fontFamily: 'var(--font)', textAlign: 'left',
                                  }}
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

                      {!post._optimistic && !isOwnPost && (
                        <div style={{ position: 'relative' }}>
                          <button
                            aria-label="Post safety options"
                            onClick={e => { e.stopPropagation(); setOpenMenuId(p => p === `safety-${post.id}` ? null : `safety-${post.id}`) }}
                            style={{
                              background: 'none', border: 'none', cursor: 'pointer',
                              color: 'var(--text-3)', padding: '0.25rem',
                              borderRadius: 'var(--r-sm)', display: 'flex',
                              alignItems: 'center', minWidth: 32, minHeight: 32,
                              justifyContent: 'center',
                            }}
                          >
                            <MoreHorizontal size={16} strokeWidth={2} />
                          </button>
                          <AnimatePresence>
                            {openMenuId === `safety-${post.id}` && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.92, y: -4 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.92, y: -4 }}
                                transition={{ duration: 0.13 }}
                                onClick={e => e.stopPropagation()}
                                style={{
                                  position: 'absolute', top: '110%', right: 0, zIndex: 50,
                                  minWidth: 164, background: 'var(--glass-modal)',
                                  backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
                                  border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)',
                                  boxShadow: 'var(--shadow-lg)', overflow: 'hidden',
                                }}
                              >
                                <button
                                  onClick={() => handleSafetyAction('report', post.user_id ?? undefined, post.id)}
                                  style={{
                                    width: '100%', padding: '0.72rem 1rem',
                                    background: 'none', border: 'none', cursor: 'pointer',
                                    color: 'var(--text-1)', fontSize: '0.85rem', fontWeight: '500',
                                    display: 'flex', alignItems: 'center', gap: '0.6rem',
                                    fontFamily: 'var(--font)', textAlign: 'left',
                                  }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'none'}
                                >
                                  <Flag size={14} strokeWidth={2} /> Report post
                                </button>
                                <button
                                  onClick={() => handleSafetyAction('block', post.user_id ?? undefined)}
                                  style={{
                                    width: '100%', padding: '0.72rem 1rem',
                                    background: 'none', border: 'none', cursor: 'pointer',
                                    color: 'var(--red)', fontSize: '0.85rem', fontWeight: '500',
                                    display: 'flex', alignItems: 'center', gap: '0.6rem',
                                    fontFamily: 'var(--font)', textAlign: 'left',
                                  }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.08)'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'none'}
                                >
                                  <Ban size={14} strokeWidth={2} /> Hide user
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Post body */}
                  {capsuleLocked ? (
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: '0.75rem',
                      padding: '0.875rem 1rem', marginTop: '0.25rem',
                      background: 'rgba(245,158,11,0.06)', borderRadius: 'var(--r-xl)',
                      border: '1px dashed rgba(245,158,11,0.3)',
                    }}>
                      <div style={{
                        width: 36, height: 36, borderRadius: 'var(--r-lg)',
                        background: 'rgba(245,158,11,0.12)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                        <Lock size={16} strokeWidth={1.5} color="#f59e0b" />
                      </div>
                      <div>
                        <p style={{ fontWeight: '600', color: 'var(--text-1)', fontSize: '0.875rem', margin: '0 0 0.15rem' }}>
                          Time Capsule Sealed
                        </p>
                        <p style={{ color: '#f59e0b', fontSize: '0.78rem', fontWeight: '500', margin: '0 0 0.1rem' }}>
                          {getCapsuleCountdown(post.publish_at!)}
                        </p>
                        <p style={{ color: 'var(--text-3)', fontSize: '0.73rem', margin: 0 }}>
                          Unlocks {new Date(post.publish_at!).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {post.content && (
                        <p style={{
                          margin: '0 0 0.625rem', fontSize: '0.95rem',
                          color: 'var(--text-1)', lineHeight: 1.625, fontWeight: '400',
                        }}>
                          {post.content}
                        </p>
                      )}

                      {post.media_url && (
                        <div style={{
                          borderRadius: 'var(--r-xl)', overflow: 'hidden',
                          marginBottom: '0.625rem', border: '1px solid var(--sep-2)',
                        }}>
                          {post.media_type === 'image'
                            ? <img src={post.media_url} style={{ width: '100%', display: 'block' }} alt="Post image" loading="lazy" />
                            : <video src={post.media_url} controls playsInline style={{ width: '100%', display: 'block' }} />
                          }
                        </div>
                      )}

                      {isPoll && polls[post.id] && (() => {
                        const poll = polls[post.id]
                        const voted = myVotes[post.id]
                        const totalVotes = poll.options.reduce((s, o) => s + (o.votes || 0), 0)
                        const isVoting = votingId === post.id
                        const pollEnded = poll.ends_at ? new Date(poll.ends_at) < new Date() : false
                        return (
                          <div style={{ marginBottom: '0.625rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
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
                                    width: '100%', padding: '0.6rem 0.875rem',
                                    borderRadius: 'var(--r-lg)',
                                    border: isMyVote ? '1.5px solid #818cf8' : '1px solid var(--sep-2)',
                                    background: 'var(--bg-3)',
                                    cursor: pollEnded ? 'default' : 'pointer',
                                    fontFamily: 'var(--font)', textAlign: 'left',
                                    transition: 'border-color 0.15s',
                                  }}
                                >
                                  {(voted !== undefined || pollEnded) && (
                                    <div style={{
                                      position: 'absolute', inset: 0,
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.72rem', color: 'var(--text-3)', marginTop: '0.1rem' }}>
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

                  {/* Ghost action bar */}
                  {!post._optimistic && !capsuleLocked && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.125rem', marginTop: '0.375rem', marginLeft: '-0.375rem' }}>
                      <button
                        onClick={e => { e.stopPropagation(); setExpandedComments(p => ({ ...p, [post.id]: !p[post.id] })) }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.375rem',
                          padding: '0.375rem 0.5rem', background: 'none', border: 'none',
                          cursor: 'pointer',
                          color: expandedComments[post.id] ? 'var(--accent)' : 'var(--text-3)',
                          fontSize: '0.8rem', fontWeight: '500', fontFamily: 'var(--font)',
                          borderRadius: 'var(--r-lg)', minHeight: 36, transition: 'color 0.15s',
                        }}
                        onMouseEnter={e => { if (!expandedComments[post.id]) e.currentTarget.style.color = 'var(--text-1)' }}
                        onMouseLeave={e => { if (!expandedComments[post.id]) e.currentTarget.style.color = 'var(--text-3)' }}
                      >
                        {(() => {
                          const n = commentCounts[post.id] ?? 0
                          const t = commentTier(n)
                          return (
                            <>
                              <t.Icon size={18} strokeWidth={2} color={t.color} className={t.buzz ? 'cx-buzz' : undefined} fill={t.buzz ? t.color : 'none'} />
                              {n > 0 && <span style={t.color ? { color: t.color, fontWeight: 700 } : undefined}>{n}</span>}
                            </>
                          )
                        })()}
                      </button>

                      <button
                        onClick={e => { e.stopPropagation(); handleLike(post.id) }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.35rem',
                          padding: '0.375rem 0.5rem', background: 'none', border: 'none',
                          cursor: 'pointer',
                          color: likeData.liked ? '#ef4444' : 'var(--text-3)',
                          fontSize: '0.8rem', fontWeight: '600', fontFamily: 'var(--font)',
                          borderRadius: 'var(--r-lg)', minHeight: 36,
                          transition: 'color 0.15s, transform 0.1s',
                        }}
                        onMouseEnter={e => { if (!likeData.liked) e.currentTarget.style.color = '#ef4444' }}
                        onMouseLeave={e => { if (!likeData.liked) e.currentTarget.style.color = 'var(--text-3)' }}
                      >
                        <Heart size={18} strokeWidth={2} fill={likeData.liked ? 'currentColor' : 'none'} className={likeData.liked ? 'cx-pop' : undefined} />
                        {likeData.count > 0 && <span>{likeData.count}</span>}
                      </button>

                      <button
                        onClick={e => { e.stopPropagation(); setForwardPost({ id: post.id, excerpt: (post.content ?? '').trim().slice(0, 90) || 'a post' }) }}
                        title="Forward"
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.375rem',
                          padding: '0.375rem 0.5rem', background: 'none', border: 'none',
                          cursor: 'pointer', color: 'var(--text-3)',
                          fontSize: '0.8rem', fontWeight: '500', fontFamily: 'var(--font)',
                          borderRadius: 'var(--r-lg)', minHeight: 36, transition: 'color 0.15s',
                        }}
                        onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
                        onMouseLeave={e => e.currentTarget.style.color = 'var(--text-3)'}
                      >
                        <Send size={18} strokeWidth={2} style={{ transform: 'rotate(12deg)' }} />
                      </button>
                    </div>
                  )}

                  <AnimatePresence>
                    {expandedComments[post.id] && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        style={{ overflow: 'hidden' }}
                      >
                        <CommentSection postId={post.id} onCountChange={(n) => setCommentCounts(prev => ({ ...prev, [post.id]: n }))} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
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
            {frequency === 'whisper' ? (
              <>
                <p style={{ color: 'var(--text-1)', fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.4rem' }}>No close connections yet</p>
                <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', lineHeight: '1.6' }}>Connect with people to see their posts here in Whisper mode.</p>
              </>
            ) : confessionsOnly ? (
              <>
                <p style={{ color: 'var(--text-1)', fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.4rem' }}>No confessions yet</p>
                <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', lineHeight: '1.6' }}>Be the first to share something honest and anonymous.</p>
              </>
            ) : (
              <>
                <p style={{ color: 'var(--text-1)', fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.4rem' }}>No posts yet</p>
                <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', lineHeight: '1.6', marginBottom: onCreatePost ? '1.25rem' : 0 }}>The frequency is silent. Be the first to pulse.</p>
                {onCreatePost && (
                  <button
                    onClick={onCreatePost}
                    style={{
                      padding: '0.6rem 1.5rem', borderRadius: 'var(--r-pill)',
                      background: 'var(--accent)', color: 'var(--accent-fg)',
                      border: 'none', cursor: 'pointer', fontFamily: 'var(--font)',
                      fontSize: '0.875rem', fontWeight: '700', letterSpacing: 'var(--tracking)',
                    }}
                  >
                    Start the conversation
                  </button>
                )}
              </>
            )}
          </motion.div>
        )}
      </div>
      <AnimatePresence>
        {forwardPost && <ForwardSheet post={forwardPost} onClose={() => setForwardPost(null)} />}
      </AnimatePresence>
    </PullToRefresh>
  )
}

const SkeletonPost = () => (
  <div style={{
    display: 'flex', gap: '0.75rem',
    padding: '0.875rem 1rem',
    borderBottom: '1px solid var(--sep-2)',
  }}>
    <div className="shimmer" style={{ width: 40, height: 40, borderRadius: '50%', flexShrink: 0 }} />
    <div style={{ flex: 1 }}>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.55rem', alignItems: 'center' }}>
        <div className="shimmer" style={{ height: 12, width: '28%', borderRadius: 6 }} />
        <div className="shimmer" style={{ height: 10, width: '12%', borderRadius: 6 }} />
      </div>
      <div className="shimmer" style={{ height: 14, borderRadius: 6, marginBottom: 8 }} />
      <div className="shimmer" style={{ height: 14, borderRadius: 6, marginBottom: 8, width: '84%' }} />
      <div className="shimmer" style={{ height: 14, borderRadius: 6, width: '58%', marginBottom: '0.75rem' }} />
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <div className="shimmer" style={{ height: 20, width: 28, borderRadius: 6 }} />
        <div className="shimmer" style={{ height: 20, width: 36, borderRadius: 6 }} />
        <div className="shimmer" style={{ height: 20, width: 24, borderRadius: 6 }} />
      </div>
    </div>
  </div>
)

export default PostList
