import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { Zap, User, MessageSquare, UserPlus, MoreHorizontal, RefreshCw } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'

interface ResonantUser {
  id: string
  username: string
  avatar_url?: string | null
  bio?: string | null
  overlap: number
}

interface ResonanceMatchingProps {
  onNavigate?: (view: string, data?: any) => void
}

const ResonanceMatching: React.FC<ResonanceMatchingProps> = ({ onNavigate }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [matches, setMatches] = useState<ResonantUser[]>([])
  const [loading, setLoading] = useState(true)
  const [connections, setConnections] = useState<Record<string, 'pending' | 'connected'>>({})
  const [connecting, setConnecting] = useState<string | null>(null)

  useEffect(() => { if (user) compute() }, [user])

  const compute = async () => {
    if (!user) return
    setLoading(true)

    // Step 1: get all posts this user liked
    const { data: myLikes } = await supabase
      .from('post_likes')
      .select('post_id')
      .eq('user_id', user.id)

    if (!myLikes?.length) { setLoading(false); return }

    const myPostIds = myLikes.map((l: any) => l.post_id)

    // Step 2: find other users who liked the same posts
    const { data: otherLikes } = await supabase
      .from('post_likes')
      .select('post_id, user_id')
      .in('post_id', myPostIds)
      .neq('user_id', user.id)

    if (!otherLikes?.length) { setLoading(false); return }

    // Step 3: rank by overlap count
    const overlapMap: Record<string, number> = {}
    otherLikes.forEach((l: any) => {
      overlapMap[l.user_id] = (overlapMap[l.user_id] ?? 0) + 1
    })

    // Top 10 by overlap
    const topIds = Object.entries(overlapMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([id]) => id)

    if (!topIds.length) { setLoading(false); return }

    // Step 4: fetch their profiles
    const { data: profiles } = await supabase
      .from('users')
      .select('id, username, avatar_url, bio')
      .in('id', topIds)

    if (profiles?.length) {
      const ranked = profiles
        .map((p: any) => ({ ...p, overlap: overlapMap[p.id] ?? 0 }))
        .sort((a: any, b: any) => b.overlap - a.overlap)
      setMatches(ranked)
    }

    // Step 5: fetch existing connections
    const { data: conns } = await supabase
      .from('connections')
      .select('requester_id, receiver_id, status')
      .or(`requester_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .in('requester_id', [user.id, ...topIds])

    if (conns?.length) {
      const map: Record<string, 'pending' | 'connected'> = {}
      conns.forEach((c: any) => {
        const otherId = c.requester_id === user.id ? c.receiver_id : c.requester_id
        map[otherId] = c.status
      })
      setConnections(map)
    }

    setLoading(false)
  }

  const handleConnect = async (targetId: string) => {
    if (!user || connecting === targetId) return
    setConnecting(targetId)
    setConnections(prev => ({ ...prev, [targetId]: 'pending' }))
    const { error } = await supabase.from('connections').insert({
      requester_id: user.id,
      receiver_id: targetId,
      status: 'pending',
    })
    if (error) {
      setConnections(prev => { const n = { ...prev }; delete n[targetId]; return n })
      showToast('Failed to connect')
    }
    setConnecting(null)
  }

  const handleMessage = async (targetId: string) => {
    if (!user) return
    const { data } = await supabase
      .from('conversation_members')
      .select('conversation_id')
      .eq('user_id', targetId)
      .in('conversation_id',
        supabase.from('conversation_members').select('conversation_id').eq('user_id', user.id) as any
      )
    if (data?.length) {
      onNavigate?.('chats', { conversationId: data[0].conversation_id })
    } else {
      onNavigate?.('chats')
    }
  }

  if (!user) return null

  return (
    <section style={{ marginBottom: '2.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
        <div>
          <p style={{ fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '0.3rem' }}>
            Resonance Engine
          </p>
          <h2 style={{ fontSize: '1.35rem', fontWeight: '700', letterSpacing: 'var(--tracking-tighter)', color: 'var(--text-1)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Zap size={18} strokeWidth={2} color="var(--accent)" />
            Resonant Souls
          </h2>
        </div>
        <button
          onClick={compute}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: '0.4rem', borderRadius: 'var(--r-sm)', display: 'flex' }}
          aria-label="Refresh matches"
        >
          <RefreshCw size={15} strokeWidth={2} />
        </button>
      </div>

      {loading ? (
        <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
          {[1, 2, 3].map(i => (
            <div key={i} style={{ flexShrink: 0, width: 140, background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', padding: '1rem', textAlign: 'center' }}>
              <div className="shimmer" style={{ width: 52, height: 52, borderRadius: '50%', margin: '0 auto 0.625rem' }} />
              <div className="shimmer" style={{ height: 11, width: '70%', borderRadius: 6, margin: '0 auto 6px' }} />
              <div className="shimmer" style={{ height: 10, width: '50%', borderRadius: 6, margin: '0 auto' }} />
            </div>
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div style={{
          textAlign: 'center', padding: '2.5rem 1.5rem',
          background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
          border: '1px solid var(--sep-2)',
        }}>
          <Zap size={28} strokeWidth={1.5} color="var(--text-4)" style={{ marginBottom: '0.75rem' }} />
          <p style={{ color: 'var(--text-1)', fontWeight: '600', fontSize: '0.9rem', marginBottom: '0.35rem' }}>No resonance yet</p>
          <p style={{ color: 'var(--text-3)', fontSize: '0.8rem', lineHeight: '1.55' }}>
            Like posts in the feed — we'll find people who vibe on the same things.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
          <AnimatePresence initial={false}>
            {matches.map((m, i) => {
              const conn = connections[m.id]
              const initials = m.username.slice(0, 2).toUpperCase()
              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05, duration: 0.2 }}
                  style={{
                    flexShrink: 0, width: 148,
                    background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
                    border: '1px solid var(--sep-2)', padding: '1.125rem 0.875rem',
                    textAlign: 'center', display: 'flex', flexDirection: 'column',
                    alignItems: 'center', gap: '0.375rem',
                  }}
                >
                  {/* Avatar */}
                  <div style={{
                    width: 52, height: 52, borderRadius: '50%',
                    background: 'var(--bg-3)', border: '2px solid var(--sep-2)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1rem', fontWeight: '700', color: 'var(--text-1)',
                    overflow: 'hidden', marginBottom: '0.125rem', flexShrink: 0,
                  }}>
                    {m.avatar_url
                      ? <img src={m.avatar_url} alt={m.username} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : initials}
                  </div>

                  {/* Name */}
                  <p style={{ fontWeight: '600', fontSize: '0.85rem', color: 'var(--text-1)', margin: 0, letterSpacing: 'var(--tracking)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                    {m.username}
                  </p>

                  {/* Resonance score */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <Zap size={10} strokeWidth={2.5} color="var(--accent)" />
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: '600' }}>
                      {m.overlap} in common
                    </span>
                  </div>

                  {/* Bio snippet */}
                  {m.bio && (
                    <p style={{ fontSize: '0.72rem', color: 'var(--text-3)', margin: 0, lineHeight: '1.4', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as any }}>
                      {m.bio}
                    </p>
                  )}

                  {/* Action */}
                  <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.35rem' }}>
                    {conn === 'connected' ? (
                      <button
                        onClick={() => handleMessage(m.id)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.3rem',
                          padding: '0.4rem 0.75rem', borderRadius: 'var(--r-pill)',
                          border: '1px solid var(--sep)', background: 'transparent',
                          color: 'var(--text-1)', fontSize: '0.75rem', fontWeight: '500',
                          cursor: 'pointer', fontFamily: 'var(--font)',
                        }}
                      >
                        <MessageSquare size={11} strokeWidth={2} /> Message
                      </button>
                    ) : conn === 'pending' ? (
                      <span style={{
                        display: 'flex', alignItems: 'center', gap: '0.3rem',
                        padding: '0.4rem 0.75rem', borderRadius: 'var(--r-pill)',
                        border: '1px solid var(--sep-2)', background: 'transparent',
                        color: 'var(--text-3)', fontSize: '0.75rem', fontWeight: '500',
                      }}>
                        <MoreHorizontal size={11} strokeWidth={2} /> Sent
                      </span>
                    ) : (
                      <button
                        onClick={() => handleConnect(m.id)}
                        disabled={connecting === m.id}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.3rem',
                          padding: '0.4rem 0.75rem', borderRadius: 'var(--r-pill)',
                          border: 'none', background: 'var(--accent)',
                          color: 'var(--accent-fg)', fontSize: '0.75rem', fontWeight: '600',
                          cursor: connecting === m.id ? 'default' : 'pointer',
                          fontFamily: 'var(--font)', opacity: connecting === m.id ? 0.6 : 1,
                        }}
                      >
                        <UserPlus size={11} strokeWidth={2} /> Connect
                      </button>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}
    </section>
  )
}

export default ResonanceMatching
