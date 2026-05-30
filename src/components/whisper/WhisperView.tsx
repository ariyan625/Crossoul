import React, { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Lock, Unlock, Plus, Users, ChevronRight, ArrowLeft,
  Shield, Clock, UserCheck, UserX, Copy, RefreshCw, KeyRound,
  Search, X, Check, LayoutDashboard,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'
import PostDraft from '../social/PostDraft'
import PostList from '../social/PostList'

// Each circle gets a stable colour identity (demo Circles vibe) — hashed from id.
const CIRCLE_COLORS = ['#16A34A', '#2563EB', '#E11D48', '#F59E0B', '#7C3AED', '#0EA5E9', '#DB2777', '#059669']
function circleColor(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return CIRCLE_COLORS[h % CIRCLE_COLORS.length]
}

interface CloseCircle {
  id: string
  name: string
  creator_id: string
  is_locked: boolean
  has_passcode: boolean
  require_approval: boolean
  invite_code: string | null
  created_at: string
  member_count?: number
  pending_count?: number
}

interface PendingMember {
  user_id: string
  joined_at: string
  users: { username: string }[]
}

interface CircleAnalytics {
  postCount: number
  activity: number[]        // posts per day, last 7 days (oldest → newest)
  dayLabels: string[]
  growth: number[]          // cumulative member count at 12 weekly checkpoints
  growthDelta: number
  engagement: { posts: number; reactions: number; replies: number }
}

type Screen = 'list' | 'create' | 'passcode' | 'inside' | 'discover' | 'dashboard'

interface DiscoverCircle {
  id: string
  name: string
  creator_id: string
  is_locked: boolean
  has_passcode: boolean
  require_approval: boolean
  member_count: number
  created_at: string
  membership_status?: 'member' | 'pending' | null
}

interface WhisperViewProps {
  onNavigate?: (view: string, data?: any) => void
  initialCircleId?: string
}

// ── Fake analytics bars (replaced with real data later) ──

const WhisperView: React.FC<WhisperViewProps> = ({ onNavigate, initialCircleId }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [screen, setScreen] = useState<Screen>('list')
  const [circles, setCircles] = useState<CloseCircle[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<CloseCircle | null>(null)
  const [passcodeInput, setPasscodeInput] = useState('')
  const [passcodeError, setPasscodeError] = useState(false)
  const [pendingMembers, setPendingMembers] = useState<PendingMember[]>([])
  const [analytics, setAnalytics] = useState<CircleAnalytics | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)

  // Create form
  const [createName, setCreateName] = useState('')
  const [createPasscode, setCreatePasscode] = useState('')
  const [createHasPasscode, setCreateHasPasscode] = useState(false)
  const [createApproval, setCreateApproval] = useState(true)
  const [creating, setCreating] = useState(false)

  // Discover (search + join)
  const [discoverQuery, setDiscoverQuery] = useState('')
  const [discoverResults, setDiscoverResults] = useState<DiscoverCircle[]>([])
  const [discoverLoading, setDiscoverLoading] = useState(false)
  const [joiningId, setJoiningId] = useState<string | null>(null)

  const fetchCircles = useCallback(async () => {
    if (!user) return
    setLoading(true)

    const [{ data: created }, { data: memberships }] = await Promise.all([
      supabase
        .from('close_circles')
        .select('id, name, creator_id, is_locked, has_passcode, require_approval, invite_code, created_at, close_circle_members(user_id, status)')
        .eq('creator_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('close_circle_members')
        .select('circle_id')
        .eq('user_id', user.id),
    ])

    const createdIds = new Set((created ?? []).map((c: any) => c.id))
    const memberIds = (memberships ?? [])
      .map((m: any) => m.circle_id)
      .filter((id: string) => !createdIds.has(id))

    const { data: joined } = memberIds.length > 0
      ? await supabase
          .from('close_circles')
          .select('id, name, creator_id, is_locked, has_passcode, require_approval, invite_code, created_at, close_circle_members(user_id, status)')
          .in('id', memberIds)
          .order('created_at', { ascending: false })
      : { data: [] as any[] }

    const all = [...(created ?? []), ...(joined ?? [])]
    setCircles(all.map((c: any) => ({
      ...c,
      member_count: (c.close_circle_members ?? []).filter((m: any) => m.status === 'member').length,
      pending_count: (c.close_circle_members ?? []).filter((m: any) => m.status === 'pending').length,
    })))
    setLoading(false)
  }, [user])

  useEffect(() => { fetchCircles() }, [fetchCircles])

  // Auto-open a specific circle when navigated from a notification
  useEffect(() => {
    if (!initialCircleId || circles.length === 0) return
    const target = circles.find(c => c.id === initialCircleId)
    if (target && screen === 'list') enterCircle(target)
  }, [initialCircleId, circles])

  const fetchPending = async (circleId: string) => {
    const { data: rows } = await supabase
      .from('close_circle_members')
      .select('user_id, joined_at')
      .eq('circle_id', circleId)
      .eq('status', 'pending')
    if (!rows || rows.length === 0) { setPendingMembers([]); return }
    const ids = rows.map((r: any) => r.user_id)
    const { data: users } = await supabase
      .from('users')
      .select('id, username')
      .in('id', ids)
    const uMap = new Map((users ?? []).map((u: any) => [u.id, u.username]))
    setPendingMembers(rows.map((r: any) => ({
      user_id: r.user_id,
      joined_at: r.joined_at,
      users: [{ username: uMap.get(r.user_id) ?? 'Unknown' }],
    })))
  }

  // Real circle analytics — posts/day, cumulative member growth, reactions + replies
  const fetchAnalytics = useCallback(async (circleId: string) => {
    setAnalyticsLoading(true)
    try {
      const [{ data: posts }, { data: members }] = await Promise.all([
        supabase.from('posts').select('id, created_at').eq('circle_id', circleId),
        supabase.from('close_circle_members').select('joined_at').eq('circle_id', circleId).eq('status', 'member'),
      ])
      const postIds = (posts ?? []).map((p: any) => p.id)

      // Activity — posts per day over the last 7 days
      const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
      const today = new Date(); today.setHours(0, 0, 0, 0)
      const activity = Array(7).fill(0)
      const dayLabels: string[] = []
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today); d.setDate(today.getDate() - i)
        dayLabels.push(DOW[d.getDay()])
      }
      ;(posts ?? []).forEach((p: any) => {
        const d = new Date(p.created_at); d.setHours(0, 0, 0, 0)
        const diff = Math.round((today.getTime() - d.getTime()) / 86400000)
        if (diff >= 0 && diff <= 6) activity[6 - diff]++
      })

      // Member growth — cumulative members at each of the last 12 week-ends
      const growth: number[] = []
      for (let w = 11; w >= 0; w--) {
        const end = new Date(today); end.setDate(today.getDate() - w * 7); end.setHours(23, 59, 59, 999)
        growth.push((members ?? []).filter((m: any) => m.joined_at && new Date(m.joined_at) <= end).length)
      }
      const growthDelta = growth[growth.length - 1] - growth[0]

      // Engagement — reactions (likes) + replies (comments) on this circle's posts
      let reactions = 0, replies = 0
      if (postIds.length) {
        const [{ count: rc }, { count: cc }] = await Promise.all([
          supabase.from('post_likes').select('post_id', { count: 'exact', head: true }).in('post_id', postIds),
          supabase.from('comments').select('id', { count: 'exact', head: true }).in('post_id', postIds),
        ])
        reactions = rc ?? 0; replies = cc ?? 0
      }

      setAnalytics({
        postCount: postIds.length,
        activity, dayLabels,
        growth, growthDelta,
        engagement: { posts: postIds.length, reactions, replies },
      })
    } finally {
      setAnalyticsLoading(false)
    }
  }, [])

  const handleSelectCircle = (circle: CloseCircle) => {
    setSelected(circle)
    setPasscodeInput('')
    setPasscodeError(false)
    if (circle.is_locked && circle.has_passcode && circle.creator_id !== user?.id) {
      setScreen('passcode')
    } else {
      enterCircle(circle)
    }
  }

  const enterCircle = (circle: CloseCircle) => {
    setSelected(circle)
    setScreen('inside')
    if (circle.creator_id === user?.id) fetchPending(circle.id)
  }

  const handlePasscodeSubmit = async () => {
    if (!selected) return
    const { data: ok } = await supabase.rpc('verify_circle_passcode', {
      p_circle_id: selected.id,
      p_passcode: passcodeInput.trim(),
    })
    if (ok) {
      enterCircle(selected)
    } else {
      setPasscodeError(true)
      setTimeout(() => setPasscodeError(false), 600)
    }
  }

  const handleCreate = async () => {
    if (!user || !createName.trim()) return
    setCreating(true)
    const { data: circle, error } = await supabase
      .from('close_circles')
      .insert({
        name: createName.trim(),
        creator_id: user.id,
        is_locked: createHasPasscode,
        passcode: createHasPasscode ? createPasscode.trim() || null : null,
        require_approval: createApproval,
      })
      .select()
      .single()

    if (error || !circle) {
      console.error('[WhisperView] create circle:', error)
      showToast(error?.message ?? 'Failed to create circle')
      setCreating(false)
      return
    }
    await supabase.from('close_circle_members').insert({
      circle_id: circle.id, user_id: user.id, status: 'member',
    })
    showToast('Circle created!')
    setCreating(false)
    setCreateName(''); setCreatePasscode(''); setCreateHasPasscode(false); setCreateApproval(true)
    await fetchCircles()
    setScreen('list')
  }

  const handleApprove = async (memberId: string, approve: boolean) => {
    if (!selected) return
    if (approve) {
      await supabase.from('close_circle_members').update({ status: 'member' }).eq('circle_id', selected.id).eq('user_id', memberId)
    } else {
      await supabase.from('close_circle_members').delete().eq('circle_id', selected.id).eq('user_id', memberId)
    }
    setPendingMembers(prev => prev.filter(m => m.user_id !== memberId))
    showToast(approve ? 'Member approved' : 'Request declined')
  }

  const copyInviteCode = (code: string) => {
    navigator.clipboard.writeText(code).then(() => showToast('Invite code copied'))
  }

  // ── Discover (search + join) ─────────────────────────────
  const runDiscoverSearch = useCallback(async (q: string) => {
    if (!user) return
    setDiscoverLoading(true)
    const { data, error } = await supabase.rpc('search_close_circles', { p_query: q })
    if (error) {
      console.error('[WhisperView] search error:', error)
      setDiscoverResults([])
      setDiscoverLoading(false)
      return
    }
    const rows = (data ?? []) as DiscoverCircle[]
    // overlay user's existing membership status
    const ids = rows.map(r => r.id)
    if (ids.length > 0) {
      const { data: mems } = await supabase
        .from('close_circle_members')
        .select('circle_id, status')
        .eq('user_id', user.id)
        .in('circle_id', ids)
      const statusMap = new Map((mems ?? []).map((m: any) => [m.circle_id, m.status]))
      rows.forEach(r => { r.membership_status = statusMap.get(r.id) ?? null })
    }
    setDiscoverResults(rows)
    setDiscoverLoading(false)
  }, [user])

  // Debounced search
  useEffect(() => {
    if (screen !== 'discover') return
    const t = setTimeout(() => runDiscoverSearch(discoverQuery.trim()), 280)
    return () => clearTimeout(t)
  }, [discoverQuery, screen, runDiscoverSearch])

  const handleRequestJoin = async (circle: DiscoverCircle) => {
    if (!user) return
    setJoiningId(circle.id)
    const { data, error } = await supabase.rpc('request_join_circle', { p_circle_id: circle.id })
    setJoiningId(null)
    if (error) {
      console.error('[WhisperView] join error:', error)
      showToast(error.message ?? 'Failed to send request')
      return
    }
    const status = data as 'member' | 'pending'
    setDiscoverResults(prev => prev.map(r => r.id === circle.id ? { ...r, membership_status: status } : r))
    showToast(status === 'pending' ? 'Request sent — waiting for approval' : 'Joined circle!')
    if (status === 'member') fetchCircles()
  }

  // ── Screens ────────────────────────────────────────────────

  // LIST
  if (screen === 'list') return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--text-1)', letterSpacing: '-0.025em', margin: 0 }}>
            Close Circles
          </h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', margin: '0.15rem 0 0' }}>Private rooms for your people</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <button
            onClick={() => { setScreen('discover'); setDiscoverQuery(''); setDiscoverResults([]); runDiscoverSearch('') }}
            aria-label="Discover circles"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 36, height: 36, borderRadius: '50%',
              border: '1px solid var(--sep-2)', background: 'var(--bg-2)',
              color: 'var(--text-2)', cursor: 'pointer',
            }}
          >
            <Search size={15} strokeWidth={2.2} />
          </button>
          <button
            onClick={() => setScreen('create')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              padding: '0.5rem 0.875rem', borderRadius: 'var(--r-pill)',
              border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)',
              fontFamily: 'var(--font)', fontSize: '0.82rem', fontWeight: '600',
              cursor: 'pointer', minHeight: 36,
            }}
          >
            <Plus size={13} strokeWidth={2.5} /> New
          </button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
          {[1, 2].map(i => (
            <div key={i} className="shimmer" style={{ height: 72, borderRadius: 'var(--r-lg)' }} />
          ))}
        </div>
      )}

      {/* Empty */}
      {!loading && circles.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          style={{
            textAlign: 'center', padding: '3rem 2rem',
            background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
            border: '1px solid var(--sep-2)',
          }}
        >
          <div style={{ fontSize: '2.5rem', marginBottom: '0.875rem' }}>🤫</div>
          <p style={{ fontWeight: '600', fontSize: '0.95rem', color: 'var(--text-1)', marginBottom: '0.4rem' }}>
            No close circles yet
          </p>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-3)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
            Create a private room for your close people. Only those you invite can see it.
          </p>
          <button
            onClick={() => setScreen('create')}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
              padding: '0.625rem 1.25rem', borderRadius: 'var(--r-pill)',
              border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)',
              fontFamily: 'var(--font)', fontSize: '0.875rem', fontWeight: '600', cursor: 'pointer',
            }}
          >
            <Plus size={14} strokeWidth={2.5} /> Create a Circle
          </button>
        </motion.div>
      )}

      {/* Circle list */}
      <AnimatePresence>
        {!loading && circles.map((circle, i) => (
          <motion.button
            key={circle.id}
            className="cx-card cx-circle-card"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            onClick={() => handleSelectCircle(circle)}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.875rem',
              padding: '0.875rem 1rem', borderRadius: 'var(--r-lg)',
              border: '1px solid var(--sep-2)', background: 'var(--bg-2)',
              cursor: 'pointer', textAlign: 'left', width: '100%',
              transition: 'border-color 0.15s, background 0.15s',
              fontFamily: 'var(--font)',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-3)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg-2)' }}
          >
            {/* Colour identity square */}
            <div style={{
              width: 44, height: 44, borderRadius: 'var(--r-lg)',
              background: circleColor(circle.id),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0, fontSize: '1.1rem', fontWeight: '800', color: '#fff',
            }}>
              {circle.is_locked ? <Lock size={18} strokeWidth={2.4} /> : circle.name[0]?.toUpperCase()}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span className="cx-circle-name" style={{ fontWeight: '700', fontSize: '0.95rem', color: 'var(--text-1)' }}>
                  {circle.name}
                </span>
                {circle.is_locked && <Lock size={11} strokeWidth={2} color="var(--text-3)" />}
                {circle.creator_id === user?.id && (
                  <span style={{ fontSize: '0.62rem', color: '#A78BFA', background: 'rgba(167,139,250,0.12)', borderRadius: 'var(--r-pill)', padding: '0.1rem 0.45rem', fontWeight: '600', letterSpacing: '0.03em' }}>
                    OWNER
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.2rem' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Users size={10} strokeWidth={2} /> {circle.member_count ?? 0} members
                </span>
                {(circle.pending_count ?? 0) > 0 && (
                  <span style={{ fontSize: '0.72rem', color: '#FB923C', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <Clock size={10} strokeWidth={2} /> {circle.pending_count} pending
                  </span>
                )}
              </div>
            </div>
            <ChevronRight size={16} strokeWidth={2} color="var(--text-4)" />
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )

  // PASSCODE
  if (screen === 'passcode') return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2rem 1rem', gap: '1.5rem' }}
    >
      <button
        onClick={() => setScreen('list')}
        style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.82rem' }}
      >
        <ArrowLeft size={14} strokeWidth={2} /> Back
      </button>

      <div style={{ width: 64, height: 64, borderRadius: 'var(--r-xl)', background: 'rgba(167,139,250,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <KeyRound size={28} strokeWidth={1.5} color="#A78BFA" />
      </div>

      <div style={{ textAlign: 'center' }}>
        <h3 style={{ fontWeight: '700', fontSize: '1rem', color: 'var(--text-1)', margin: '0 0 0.3rem' }}>Enter Room Code</h3>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', margin: 0 }}>{selected?.name}</p>
      </div>

      <motion.div
        animate={passcodeError ? { x: [-6, 6, -4, 4, 0] } : { x: 0 }}
        transition={{ duration: 0.35 }}
        style={{ width: '100%', maxWidth: 280 }}
      >
        <input
          autoFocus
          type="password"
          placeholder="Enter passcode…"
          value={passcodeInput}
          onChange={e => setPasscodeInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handlePasscodeSubmit()}
          style={{
            width: '100%', padding: '0.875rem 1.125rem', borderRadius: 'var(--r-lg)',
            border: `1.5px solid ${passcodeError ? 'var(--red)' : 'var(--sep-2)'}`,
            background: 'var(--bg-2)', color: 'var(--text-1)',
            fontFamily: 'var(--font)', fontSize: '1rem', textAlign: 'center',
            outline: 'none', letterSpacing: '0.15em', transition: 'border-color 0.15s',
          }}
        />
      </motion.div>
      {passcodeError && (
        <p style={{ fontSize: '0.78rem', color: 'var(--red)', margin: '-1rem 0 0', textAlign: 'center' }}>Wrong code. Try again.</p>
      )}

      <button
        onClick={handlePasscodeSubmit}
        disabled={!passcodeInput.trim()}
        style={{
          width: '100%', maxWidth: 280, padding: '0.75rem',
          borderRadius: 'var(--r-lg)', border: 'none',
          background: passcodeInput.trim() ? '#A78BFA' : 'var(--bg-4)',
          color: passcodeInput.trim() ? '#fff' : 'var(--text-4)',
          fontFamily: 'var(--font)', fontWeight: '600', fontSize: '0.9rem',
          cursor: passcodeInput.trim() ? 'pointer' : 'default', transition: 'all 0.15s',
        }}
      >
        Open Circle
      </button>
    </motion.div>
  )

  // DISCOVER (search + join)
  if (screen === 'discover') return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button
          onClick={() => setScreen('list')}
          style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', display: 'flex', padding: '0.25rem' }}
        >
          <ArrowLeft size={18} strokeWidth={2} />
        </button>
        <h2 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-1)', margin: 0 }}>Discover Circles</h2>
      </div>

      {/* Search input */}
      <div style={{ position: 'relative' }}>
        <Search size={14} strokeWidth={2} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-4)' }} />
        <input
          autoFocus
          placeholder="Search by circle name…"
          value={discoverQuery}
          onChange={e => setDiscoverQuery(e.target.value)}
          style={{
            width: '100%', padding: '0.75rem 2.5rem',
            borderRadius: 'var(--r-pill)', border: '1px solid var(--sep-2)',
            background: 'var(--bg-2)', color: 'var(--text-1)',
            fontFamily: 'var(--font)', fontSize: '0.9rem', outline: 'none',
          }}
        />
        {discoverQuery && (
          <button
            onClick={() => setDiscoverQuery('')}
            style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-4)', cursor: 'pointer', display: 'flex', padding: 4 }}
          >
            <X size={14} strokeWidth={2} />
          </button>
        )}
      </div>

      {discoverLoading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
          {[1, 2, 3].map(i => <div key={i} className="shimmer" style={{ height: 64, borderRadius: 'var(--r-lg)' }} />)}
        </div>
      )}

      {!discoverLoading && discoverResults.length === 0 && (
        <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-3)', fontSize: '0.85rem' }}>
          {discoverQuery ? 'No circles match that name.' : 'Search for a circle to join.'}
        </div>
      )}

      {!discoverLoading && discoverResults.map((c, i) => {
        const isOwner = c.creator_id === user?.id
        const status = c.membership_status
        const isJoining = joiningId === c.id
        return (
          <motion.div
            key={c.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.875rem',
              padding: '0.875rem 1rem', borderRadius: 'var(--r-lg)',
              border: '1px solid var(--sep-2)', background: 'var(--bg-2)',
              fontFamily: 'var(--font)',
            }}
          >
            <div style={{
              width: 44, height: 44, borderRadius: 'var(--r-lg)',
              background: 'linear-gradient(135deg, #A78BFA 0%, #818cf8 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0, fontSize: '1.1rem', fontWeight: '700', color: '#fff',
            }}>
              {c.name[0]?.toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ fontWeight: '600', fontSize: '0.9rem', color: 'var(--text-1)' }}>{c.name}</span>
                {c.is_locked && <Lock size={11} strokeWidth={2} color="var(--text-3)" />}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: 2 }}>
                <Users size={10} strokeWidth={2} /> {c.member_count} members
                {c.require_approval && <span style={{ marginLeft: '0.4rem' }}>· approval required</span>}
              </div>
            </div>

            {isOwner ? (
              <span style={{ fontSize: '0.7rem', color: '#A78BFA', background: 'rgba(167,139,250,0.12)', borderRadius: 'var(--r-pill)', padding: '0.25rem 0.6rem', fontWeight: '600' }}>OWNER</span>
            ) : status === 'member' ? (
              <span style={{ fontSize: '0.72rem', color: '#34D399', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Check size={12} strokeWidth={2.5} /> Joined
              </span>
            ) : status === 'pending' ? (
              <span style={{ fontSize: '0.72rem', color: '#FB923C', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Clock size={12} strokeWidth={2} /> Pending
              </span>
            ) : (
              <button
                onClick={() => handleRequestJoin(c)}
                disabled={isJoining}
                style={{
                  padding: '0.4rem 0.85rem', borderRadius: 'var(--r-pill)',
                  border: 'none', background: '#A78BFA', color: '#fff',
                  fontFamily: 'var(--font)', fontSize: '0.78rem', fontWeight: '600',
                  cursor: isJoining ? 'default' : 'pointer', opacity: isJoining ? 0.6 : 1,
                }}
              >
                {isJoining ? '…' : c.require_approval ? 'Request' : 'Join'}
              </button>
            )}
          </motion.div>
        )
      })}
    </motion.div>
  )

  // CREATE
  if (screen === 'create') return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button
          onClick={() => setScreen('list')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.82rem', padding: 0 }}
        >
          <ArrowLeft size={14} strokeWidth={2} />
        </button>
        <h2 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-1)', margin: 0 }}>Create a Close Circle</h2>
      </div>

      {/* Name */}
      <div>
        <label style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-3)', letterSpacing: '0.04em', textTransform: 'uppercase', display: 'block', marginBottom: '0.4rem' }}>
          Circle Name
        </label>
        <input
          autoFocus
          placeholder="e.g. Study Squad, Core Four…"
          value={createName}
          onChange={e => setCreateName(e.target.value.slice(0, 40))}
          style={{
            width: '100%', padding: '0.75rem 1rem', borderRadius: 'var(--r-lg)',
            border: '1px solid var(--sep-2)', background: 'var(--bg-2)',
            color: 'var(--text-1)', fontFamily: 'var(--font)', fontSize: '0.95rem',
            outline: 'none',
          }}
        />
      </div>

      {/* Passcode toggle */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div
          onClick={() => setCreateHasPasscode(v => !v)}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0.75rem 1rem', borderRadius: 'var(--r-lg)',
            border: `1px solid ${createHasPasscode ? 'rgba(167,139,250,0.4)' : 'var(--sep-2)'}`,
            background: createHasPasscode ? 'rgba(167,139,250,0.08)' : 'var(--bg-2)',
            cursor: 'pointer', transition: 'all 0.15s',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            {createHasPasscode ? <Lock size={16} strokeWidth={2} color="#A78BFA" /> : <Unlock size={16} strokeWidth={2} color="var(--text-3)" />}
            <div>
              <p style={{ margin: 0, fontWeight: '500', fontSize: '0.875rem', color: 'var(--text-1)' }}>Passcode protected</p>
              <p style={{ margin: '0.1rem 0 0', fontSize: '0.72rem', color: 'var(--text-3)' }}>Members need a code to enter</p>
            </div>
          </div>
          <div style={{
            width: 40, height: 24, borderRadius: 'var(--r-pill)',
            background: createHasPasscode ? '#A78BFA' : 'var(--bg-4)',
            position: 'relative', transition: 'background 0.2s', flexShrink: 0,
          }}>
            <div style={{
              width: 18, height: 18, borderRadius: '50%', background: '#fff',
              position: 'absolute', top: 3,
              left: createHasPasscode ? 18 : 3,
              transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.25)',
            }} />
          </div>
        </div>

        <AnimatePresence>
          {createHasPasscode && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
              <input
                placeholder="Set a passcode…"
                value={createPasscode}
                onChange={e => setCreatePasscode(e.target.value.slice(0, 20))}
                style={{
                  width: '100%', padding: '0.65rem 1rem', borderRadius: 'var(--r-lg)',
                  border: '1px solid rgba(167,139,250,0.35)', background: 'var(--bg-2)',
                  color: 'var(--text-1)', fontFamily: 'var(--font)', fontSize: '0.9rem', outline: 'none',
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Approval toggle */}
      <div
        onClick={() => setCreateApproval(v => !v)}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0.75rem 1rem', borderRadius: 'var(--r-lg)',
          border: `1px solid ${createApproval ? 'rgba(167,139,250,0.4)' : 'var(--sep-2)'}`,
          background: createApproval ? 'rgba(167,139,250,0.08)' : 'var(--bg-2)',
          cursor: 'pointer', transition: 'all 0.15s',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <Shield size={16} strokeWidth={2} color={createApproval ? '#A78BFA' : 'var(--text-3)'} />
          <div>
            <p style={{ margin: 0, fontWeight: '500', fontSize: '0.875rem', color: 'var(--text-1)' }}>Manual approval</p>
            <p style={{ margin: '0.1rem 0 0', fontSize: '0.72rem', color: 'var(--text-3)' }}>You approve every join request</p>
          </div>
        </div>
        <div style={{
          width: 40, height: 24, borderRadius: 'var(--r-pill)',
          background: createApproval ? '#A78BFA' : 'var(--bg-4)',
          position: 'relative', transition: 'background 0.2s', flexShrink: 0,
        }}>
          <div style={{
            width: 18, height: 18, borderRadius: '50%', background: '#fff',
            position: 'absolute', top: 3,
            left: createApproval ? 18 : 3,
            transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.25)',
          }} />
        </div>
      </div>

      <button
        onClick={handleCreate}
        disabled={creating || !createName.trim()}
        style={{
          padding: '0.8rem', borderRadius: 'var(--r-lg)', border: 'none',
          background: (creating || !createName.trim()) ? 'var(--bg-4)' : '#A78BFA',
          color: (creating || !createName.trim()) ? 'var(--text-4)' : '#fff',
          fontFamily: 'var(--font)', fontWeight: '700', fontSize: '0.9rem',
          cursor: (creating || !createName.trim()) ? 'default' : 'pointer',
          transition: 'all 0.15s',
        }}
      >
        {creating ? 'Creating…' : 'Create Circle'}
      </button>
    </motion.div>
  )

  // INSIDE
  if (screen === 'inside' && selected) return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>

      {/* Circle header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button
          onClick={() => { setScreen('list'); setSelected(null) }}
          style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', display: 'flex', padding: '0.25rem', borderRadius: 'var(--r-sm)' }}
        >
          <ArrowLeft size={18} strokeWidth={2} />
        </button>
        <div style={{
          width: 36, height: 36, borderRadius: 'var(--r-sm)',
          background: 'linear-gradient(135deg, #A78BFA, #818cf8)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: '700', color: '#fff', fontSize: '1rem', flexShrink: 0,
        }}>
          {selected.name[0]?.toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-1)', margin: 0, letterSpacing: '-0.02em' }}>{selected.name}</h2>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-3)', margin: 0 }}>
            {selected.member_count ?? 0} members{selected.is_locked ? ' · 🔒 Private' : ''}
          </p>
        </div>
        {/* Owner: dashboard entry + invite code */}
        {selected.creator_id === user?.id && (
          <button
            onClick={() => { setScreen('dashboard'); fetchAnalytics(selected.id) }}
            title="Circle dashboard"
            style={{
              position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 36, height: 36, borderRadius: 'var(--r-sm)',
              border: '1px solid var(--sep-2)', background: 'var(--bg-2)',
              color: 'var(--text-2)', cursor: 'pointer', flexShrink: 0,
            }}
          >
            <LayoutDashboard size={16} strokeWidth={2} />
            {pendingMembers.length > 0 && (
              <span style={{ position: 'absolute', top: -5, right: -5, minWidth: 16, height: 16, padding: '0 4px', borderRadius: 'var(--r-pill)', background: '#FB923C', color: '#fff', fontSize: '0.6rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {pendingMembers.length}
              </span>
            )}
          </button>
        )}
        {selected.invite_code && selected.creator_id === user?.id && (
          <button
            onClick={() => copyInviteCode(selected.invite_code!)}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.3rem',
              padding: '0.35rem 0.65rem', borderRadius: 'var(--r-pill)',
              border: '1px solid var(--sep-2)', background: 'transparent',
              color: 'var(--text-2)', cursor: 'pointer', fontSize: '0.72rem',
              fontFamily: 'var(--font)', fontWeight: '500',
            }}
          >
            <Copy size={11} strokeWidth={2} /> {selected.invite_code}
          </button>
        )}
      </div>

      {/* Circle feed — the circle view is now just the conversation */}
      <PostDraft campusId="global" circleId={selected.id} onPostCreated={() => {}} />
      <PostList campusId="" circleId={selected.id} onNavigate={onNavigate} />
    </motion.div>
  )

  // DASHBOARD — owner-only management surface, split out of the circle view
  if (screen === 'dashboard' && selected) return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button
          onClick={() => setScreen('inside')}
          style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', display: 'flex', padding: '0.25rem', borderRadius: 'var(--r-sm)' }}
        >
          <ArrowLeft size={18} strokeWidth={2} />
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-1)', margin: 0, letterSpacing: '-0.02em' }}>Circle Dashboard</h2>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-3)', margin: 0 }}>{selected.name}</p>
        </div>
        <button
          onClick={() => { fetchCircles(); fetchPending(selected.id); fetchAnalytics(selected.id) }}
          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.78rem', padding: '0.25rem' }}
        >
          <RefreshCw size={12} strokeWidth={2} /> Refresh
        </button>
      </div>

      {/* Join Requests (monochrome) */}
      <div style={{ background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', padding: '0.875rem 1rem' }}>
        <p style={{ fontWeight: '700', fontSize: '0.85rem', color: 'var(--text-1)', marginBottom: pendingMembers.length > 0 ? '0.75rem' : 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Clock size={14} strokeWidth={2} color="var(--chart-ink)" />
          Join Requests
          {pendingMembers.length > 0 && (
            <span style={{ marginLeft: 'auto', background: 'var(--chart-ink)', color: 'var(--bg-2)', borderRadius: 'var(--r-pill)', fontSize: '0.68rem', fontWeight: '800', padding: '0.1rem 0.45rem' }}>
              {pendingMembers.length}
            </span>
          )}
        </p>
        {pendingMembers.length === 0 ? (
          <p style={{ fontSize: '0.78rem', color: 'var(--text-4)', margin: 0 }}>No pending requests right now.</p>
        ) : (
          pendingMembers.map(m => (
            <div key={m.user_id} style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.5rem' }}>
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-2)', flexShrink: 0 }}>
                {m.users?.[0]?.username?.[0]?.toUpperCase()}
              </div>
              <span style={{ flex: 1, fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-1)' }}>@{m.users?.[0]?.username}</span>
              <button
                onClick={() => handleApprove(m.user_id, true)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: '50%', border: 'none', background: 'var(--chart-ink)', color: 'var(--bg-2)', cursor: 'pointer' }}
                title="Approve"
              >
                <UserCheck size={16} strokeWidth={2.4} />
              </button>
              <button
                onClick={() => handleApprove(m.user_id, false)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: '50%', border: '1px solid var(--sep)', background: 'transparent', color: 'var(--text-3)', cursor: 'pointer' }}
                title="Decline"
              >
                <UserX size={16} strokeWidth={2} />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Stat tiles (real, monochrome) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
        {[
          { label: 'Members', value: selected.member_count ?? 0 },
          { label: 'Pending', value: selected.pending_count ?? 0 },
          { label: 'Posts', value: analytics ? analytics.postCount : '—' },
        ].map(stat => (
          <div key={stat.label} style={{ background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)', padding: '0.7rem 0.5rem', textAlign: 'center' }}>
            <p style={{ margin: 0, fontWeight: '800', fontSize: '1.4rem', color: 'var(--chart-ink)', fontFamily: 'var(--font)' }}>{stat.value}</p>
            <p style={{ margin: '0.15rem 0 0', fontSize: '0.6rem', color: 'var(--text-3)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{stat.label}</p>
          </div>
        ))}
      </div>

      {analyticsLoading && !analytics ? (
        <div style={{ background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', padding: '2rem', textAlign: 'center', color: 'var(--text-3)', fontSize: '0.82rem' }}>
          Crunching analytics…
        </div>
      ) : analytics && (
        <>
          {/* Activity · last 7 days (real posts/day) */}
          <div style={{ background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', padding: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
              <p style={{ fontSize: '0.7rem', fontWeight: '700', color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>Activity · Last 7 days</p>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--chart-ink)' }}>{analytics.activity.reduce((a, b) => a + b, 0)} posts</span>
            </div>
            {(() => {
              const max = Math.max(...analytics.activity, 1)
              return (
                <>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', height: 64 }}>
                    {analytics.activity.map((c, i) => (
                      <motion.div key={i} initial={{ height: 0 }} animate={{ height: `${(c / max) * 100}%` }} transition={{ delay: i * 0.06, duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
                        title={`${c} post${c === 1 ? '' : 's'}`}
                        style={{ flex: 1, borderRadius: 3, background: 'var(--chart-ink)', opacity: c === 0 ? 0.12 : 0.35 + (c / max) * 0.65, minHeight: 3 }} />
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '5px', marginTop: 6 }}>
                    {analytics.dayLabels.map((d, i) => <span key={i} style={{ flex: 1, textAlign: 'center', fontSize: '0.58rem', color: 'var(--text-4)', fontWeight: 600 }}>{d}</span>)}
                  </div>
                </>
              )
            })()}
          </div>

          {/* Member growth · 12 weeks (real cumulative joins) */}
          <div style={{ background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', padding: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
              <p style={{ fontSize: '0.7rem', fontWeight: '700', color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>Member Growth · 12 wks</p>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--chart-ink)' }}>{analytics.growthDelta >= 0 ? '+' : ''}{analytics.growthDelta}</span>
            </div>
            {(() => {
              const max = Math.max(...analytics.growth, 1)
              const pts = analytics.growth.map((v, i) => `${(i / (analytics.growth.length - 1)) * 100},${100 - (v / max) * 86 - 7}`).join(' ')
              return (
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: '100%', height: 60, display: 'block' }}>
                  <polygon points={`0,100 ${pts} 100,100`} fill="var(--chart-ink)" opacity="0.10" />
                  <polyline points={pts} fill="none" stroke="var(--chart-ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
              )
            })()}
          </div>

          {/* Engagement (real likes + comments) */}
          <div style={{ background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', padding: '1rem' }}>
            <p style={{ fontSize: '0.7rem', fontWeight: '700', color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 0.7rem' }}>Engagement</p>
            {(() => {
              const e = analytics.engagement
              const rows = [
                { label: 'Posts', val: e.posts },
                { label: 'Reactions', val: e.reactions },
                { label: 'Replies', val: e.replies },
              ]
              const emax = Math.max(e.posts, e.reactions, e.replies, 1)
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {rows.map((row, i) => (
                    <div key={row.label} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span style={{ width: 70, fontSize: '0.72rem', color: 'var(--text-2)', fontWeight: 600 }}>{row.label}</span>
                      <div style={{ flex: 1, height: 8, borderRadius: 'var(--r-pill)', background: 'var(--bg-3)', overflow: 'hidden' }}>
                        <motion.div initial={{ width: 0 }} animate={{ width: `${(row.val / emax) * 100}%` }} transition={{ delay: 0.1 + i * 0.08, duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
                          style={{ height: '100%', background: 'var(--chart-ink)', opacity: 1 - i * 0.22, borderRadius: 'var(--r-pill)' }} />
                      </div>
                      <span style={{ width: 32, textAlign: 'right', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-1)' }}>{row.val}</span>
                    </div>
                  ))}
                </div>
              )
            })()}
          </div>
        </>
      )}
    </motion.div>
  )

  return null
}

export default WhisperView
