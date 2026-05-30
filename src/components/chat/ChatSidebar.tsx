import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Search, Plus, RefreshCw, WifiOff, X, Users, Check } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getCached, setCached } from '../../hooks/useCache'
import { useToast } from '../shared/Toast'
import { appEvents } from '../../events'

interface Conversation {
  id: string; name: string | null; type: 'private' | 'group'
  last_message_at: string
  members: { user_id: string; users: { username: string; avatar_url?: string | null } }[]
  lastMessage?: { content: string | null; media_type: string | null; sender_id: string } | null
  unreadCount?: number
}
interface PendingRequest { id: string; requester_id: string; users: { username: string; avatar_url?: string | null } }
interface Connection { id: string; username: string; avatar_url?: string | null }

function getPreviewText(msg: { content: string | null; media_type: string | null; sender_id: string } | null | undefined, convType: string): string {
  if (!msg) return convType === 'group' ? 'Group conversation' : 'No messages yet'
  if (msg.media_type === 'image') return 'Photo'
  if (msg.media_type === 'video') return 'Video'
  if (msg.media_type === 'gif') return 'GIF'
  if (msg.content) {
    // Soul Stamp preview
    const stampMatch = msg.content.match(/^\[STAMP:([\w-]+)\]/)
    if (stampMatch) {
      const label = stampMatch[1].replace(/-/g, ' ')
      return `Stamp · ${label.charAt(0).toUpperCase()}${label.slice(1)}`
    }
    if (msg.content.startsWith('[POST:')) return '↪ Forwarded a post'
    if (msg.content.startsWith('[CSTAMP:')) return 'Stamp'
    return msg.content.length > 50 ? msg.content.slice(0, 50) + '…' : msg.content
  }
  return 'Message'
}

const ChatSidebar: React.FC<{ onSelectConversation: (id: string) => void; activeConversationId?: string; fullWidth?: boolean }> = ({ onSelectConversation, activeConversationId, fullWidth }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [conversations, setConversations] = useState<Conversation[]>(() => getCached<Conversation[]>('conversations') ?? [])
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([])
  const [loading, setLoading] = useState(() => getCached<Conversation[]>('conversations') === null)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showGroupModal, setShowGroupModal] = useState(false)

  useEffect(() => {
    if (user) {
      fetchConversations(); fetchPendingRequests()
      const channel = supabase.channel('chat-updates')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => fetchConversations())
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => fetchConversations())
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversation_members' }, () => fetchConversations())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'connections' }, () => { fetchConversations(); fetchPendingRequests() })
        .subscribe()
      // Instant badge clear when ChatWindow marks a conv read
      const offRead = appEvents.on('conv:read', (convId: string) => {
        setConversations(prev => {
          const updated = prev.map(c =>
            c.id === convId ? { ...c, unreadCount: 0 } : c
          )
          setCached('conversations', updated)   // also write through to cache
          return updated
        })
      })
      return () => { supabase.removeChannel(channel); offRead() }
    }
  }, [user])

  const fetchConversations = async () => {
    if (!user) return
    setError(null)

    const { data, error: fetchErr } = await supabase
      .from('conversations')
      .select('*, members:conversation_members ( user_id, users:user_id ( username, avatar_url ) )')
      .order('last_message_at', { ascending: false })

    if (fetchErr) {
      const cached = getCached<Conversation[]>('conversations')
      if (cached) { setConversations(cached) }
      else { setError(navigator.onLine ? 'Failed to load messages.' : 'You\'re offline.') }
      setLoading(false)
      return
    }
    if (!data?.length) { setConversations([]); setLoading(false); return }

    const convIds = data.map(c => c.id)

    // Parallel: last messages + member read positions
    const [msgsRes, memberRes] = await Promise.all([
      supabase.from('messages')
        .select('id, conversation_id, content, media_type, sender_id, created_at')
        .in('conversation_id', convIds)
        .order('created_at', { ascending: false })
        .limit(convIds.length * 3), // fetch a few per conv, group client-side
      supabase.from('conversation_members')
        .select('conversation_id, last_read_at')
        .eq('user_id', user.id)
        .in('conversation_id', convIds),
    ])

    // Last message per conversation (msgs already sorted desc)
    const lastMsgMap: Record<string, { content: string | null; media_type: string | null; sender_id: string }> = {}
    for (const m of msgsRes.data ?? []) {
      if (!lastMsgMap[m.conversation_id]) {
        lastMsgMap[m.conversation_id] = { content: m.content, media_type: m.media_type, sender_id: m.sender_id }
      }
    }

    // Last read per conversation
    const lastReadMap: Record<string, string> = {}
    for (const m of memberRes.data ?? []) {
      lastReadMap[m.conversation_id] = m.last_read_at ?? '1970-01-01'
    }

    // Unread count per conversation
    const unreadMap: Record<string, number> = {}
    for (const m of msgsRes.data ?? []) {
      if (m.sender_id === user.id) continue
      const lastRead = lastReadMap[m.conversation_id] ?? '1970-01-01'
      if (m.created_at > lastRead) {
        unreadMap[m.conversation_id] = (unreadMap[m.conversation_id] ?? 0) + 1
      }
    }

    const enriched: Conversation[] = data.map(c => ({
      ...c,
      lastMessage: lastMsgMap[c.id] ?? null,
      unreadCount: unreadMap[c.id] ?? 0,
    }))

    setConversations(enriched)
    setCached('conversations', enriched)
    setLoading(false)
  }

  const fetchPendingRequests = async () => {
    if (!user) return
    const { data } = await supabase
      .from('connections').select('id, requester_id, users:requester_id ( username, avatar_url )')
      .eq('receiver_id', user.id).eq('status', 'pending')
    if (data) setPendingRequests(data as any[])
  }

  const handleAccept = async (requestId: string) => {
    const { error } = await supabase.from('connections').update({ status: 'connected' }).eq('id', requestId)
    if (!error) setTimeout(() => { fetchPendingRequests(); fetchConversations() }, 500)
  }

  const filtered = conversations.filter(conv => {
    if (!searchQuery) return true
    if (conv.type === 'group') return conv.name?.toLowerCase().includes(searchQuery.toLowerCase())
    const other = conv.members.find(m => m.user_id !== user?.id)
    return other?.users.username.toLowerCase().includes(searchQuery.toLowerCase()) ?? false
  })

  return (
    <div style={{ width: fullWidth ? '100%' : 300, borderRight: fullWidth ? 'none' : '1px solid var(--sep-2)', display: 'flex', flexDirection: 'column', background: 'var(--bg-1)', flexShrink: 0 }}>

      {/* Header */}
      <header style={{ padding: '1.25rem 1.25rem 0.875rem', borderBottom: '1px solid var(--sep-2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: '700', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)' }}>
            Messages
          </h2>
          <div style={{ display: 'flex', gap: '0.375rem' }}>
            <IconBtn onClick={() => { setLoading(true); fetchConversations(); fetchPendingRequests() }} aria-label="Refresh">
              <RefreshCw size={15} strokeWidth={2} />
            </IconBtn>
            <IconBtn onClick={() => setShowGroupModal(true)} aria-label="New group chat">
              <Plus size={15} strokeWidth={2} />
            </IconBtn>
          </div>
        </div>

        {/* Search */}
        <div style={{ position: 'relative' }}>
          <Search size={14} strokeWidth={2} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', pointerEvents: 'none' }} />
          <input
            placeholder="Search…" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            style={{
              width: '100%', padding: '0.6rem 0.875rem 0.6rem 2.25rem',
              borderRadius: 'var(--r-lg)', border: '1px solid transparent',
              background: 'var(--bg-2)', color: 'var(--text-1)',
              fontSize: '0.85rem', outline: 'none', fontFamily: 'var(--font)',
              letterSpacing: 'var(--tracking)', transition: 'border-color var(--t-fast)',
            }}
            onFocus={e => e.target.style.borderColor = 'var(--sep)'}
            onBlur={e => e.target.style.borderColor = 'transparent'}
          />
        </div>
      </header>

      <div style={{ flex: 1, overflowY: 'auto', paddingTop: '0.25rem' }}>

        {/* Pending Requests */}
        {pendingRequests.length > 0 && (
          <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid var(--sep-2)' }}>
            <p style={{ fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.625rem' }}>
              Requests ({pendingRequests.length})
            </p>
            {pendingRequests.map(req => (
              <div key={req.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-2)', padding: '0.625rem 0.75rem', borderRadius: 'var(--r-sm)', marginBottom: '0.375rem', border: '1px solid var(--sep-2)' }}>
                <span style={{ fontWeight: '500', fontSize: '0.85rem', color: 'var(--text-1)' }}>{req.users.username}</span>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleAccept(req.id)}
                  style={{
                    padding: '0.35rem 0.75rem', background: 'var(--accent)',
                    color: 'var(--accent-fg)', border: 'none',
                    borderRadius: 'var(--r-pill)', fontSize: '0.75rem',
                    fontWeight: '600', cursor: 'pointer', fontFamily: 'var(--font)',
                  }}
                >
                  Accept
                </motion.button>
              </div>
            ))}
          </div>
        )}

        {/* Conversations */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', paddingTop: '0.5rem' }}>
            {[1, 2, 3, 4].map(i => (
              <div key={i} style={{ margin: '0 0.5rem', padding: '0.75rem 0.875rem', display: 'flex', alignItems: 'center', gap: '0.875rem', borderRadius: 'var(--r-sm)' }}>
                <div className="shimmer" style={{ width: 42, height: 42, borderRadius: 'var(--r-lg)', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div className="shimmer" style={{ height: 11, width: '55%', borderRadius: 6, marginBottom: 7 }} />
                  <div className="shimmer" style={{ height: 10, width: '35%', borderRadius: 6 }} />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div style={{ padding: '2.5rem 1.5rem', textAlign: 'center' }}>
            <WifiOff size={24} color="var(--text-4)" style={{ marginBottom: '0.75rem' }} strokeWidth={1.5} />
            <p style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text-1)', marginBottom: '0.3rem' }}>
              {navigator.onLine ? 'Something went wrong' : 'You\'re offline'}
            </p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', marginBottom: '1rem' }}>{error}</p>
            <button onClick={() => { setLoading(true); fetchConversations() }} style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
              padding: '0.5rem 1rem', borderRadius: 'var(--r-pill)',
              background: 'var(--accent)', color: 'var(--accent-fg)',
              border: 'none', cursor: 'pointer', fontFamily: 'var(--font)',
              fontSize: '0.8rem', fontWeight: '600',
            }}>
              <RefreshCw size={13} strokeWidth={2} /> Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
            <div style={{ width: 44, height: 44, borderRadius: 'var(--r-pill)', background: 'var(--bg-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.875rem', color: 'var(--text-3)' }}>
              <MessageSquare size={20} strokeWidth={2} />
            </div>
            <p style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text-1)', marginBottom: '0.3rem' }}>No chats yet</p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>Connect with someone to start chatting.</p>
          </div>
        ) : (
          filtered.map(conv => {
            const other = conv.members.find(m => m.user_id !== user?.id)
            const displayName = conv.type === 'group' ? conv.name : other?.users.username
            const avatarUrl = conv.type === 'group' ? null : other?.users.avatar_url
            const isActive = activeConversationId === conv.id
            const initials = displayName ? displayName[0].toUpperCase() : '?'

            const unread = conv.unreadCount ?? 0
            const hasUnread = unread > 0 && !isActive
            const preview = getPreviewText(conv.lastMessage, conv.type)

            return (
              <motion.div
                key={conv.id}
                className="cx-conv-row"
                onClick={() => onSelectConversation(conv.id)}
                style={{
                  padding: '0.75rem 1.25rem', display: 'flex',
                  alignItems: 'center', gap: '0.875rem', cursor: 'pointer',
                  background: isActive ? 'var(--accent-2)' : 'transparent',
                  borderLeft: `2px solid ${isActive ? 'var(--accent)' : 'transparent'}`,
                  transition: 'background var(--t-fast), border-color var(--t-fast)',
                }}
                onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-2)' }}
                onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
              >
                {/* Avatar */}
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <div style={{
                    width: 42, height: 42, borderRadius: 'var(--r-lg)',
                    background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: '700', fontSize: '1rem', color: 'var(--text-1)',
                    overflow: 'hidden',
                  }}>
                    {avatarUrl
                      ? <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : initials
                    }
                  </div>
                  {/* Unread badge */}
                  {hasUnread && (
                    <div style={{
                      position: 'absolute', top: -4, right: -4,
                      minWidth: 18, height: 18, borderRadius: 'var(--r-pill)',
                      background: 'var(--accent)', color: 'var(--accent-fg)',
                      fontSize: '0.65rem', fontWeight: '700',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      padding: '0 4px', border: '1.5px solid var(--bg)',
                    }}>
                      {unread > 9 ? '9+' : unread}
                    </div>
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.2rem' }}>
                    <p style={{
                      fontWeight: hasUnread ? '700' : '600',
                      fontSize: '0.9rem', color: 'var(--text-1)',
                      letterSpacing: 'var(--tracking)',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>
                      {displayName}
                    </p>
                    <span style={{ fontSize: '0.68rem', color: hasUnread ? 'var(--accent)' : 'var(--text-3)', flexShrink: 0, marginLeft: '0.5rem', fontWeight: hasUnread ? '600' : '400' }}>
                      {new Date(conv.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p style={{
                    fontSize: '0.78rem',
                    color: hasUnread ? 'var(--text-2)' : 'var(--text-3)',
                    fontWeight: hasUnread ? '500' : '400',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {preview}
                  </p>
                </div>
              </motion.div>
            )
          })
        )}
      </div>

      <AnimatePresence>
        {showGroupModal && (
          <CreateGroupModal
            userId={user?.id ?? ''}
            onClose={() => setShowGroupModal(false)}
            onCreated={(id) => { setShowGroupModal(false); fetchConversations(); onSelectConversation(id) }}
            showToast={showToast}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

const IconBtn: React.FC<{ onClick?: () => void; children: React.ReactNode; 'aria-label'?: string }> = ({ onClick, children, ...props }) => (
  <button
    onClick={onClick} {...props}
    style={{
      width: 30, height: 30, borderRadius: 'var(--r-sm)',
      background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: 'var(--text-2)', cursor: 'pointer',
      transition: 'background var(--t-fast)', flexShrink: 0,
    }}
    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
    onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-2)'}
  >
    {children}
  </button>
)

const CreateGroupModal: React.FC<{
  userId: string
  onClose: () => void
  onCreated: (id: string) => void
  showToast: (msg: string) => void
}> = ({ userId, onClose, onCreated, showToast }) => {
  const [connections, setConnections] = useState<Connection[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [groupName, setGroupName] = useState('')
  const [loadingConns, setLoadingConns] = useState(true)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    if (!userId) return
    const fetch = async () => {
      const { data } = await supabase
        .from('connections')
        .select('requester_id, receiver_id, requester:requester_id(username, avatar_url), receiver:receiver_id(username, avatar_url)')
        .eq('status', 'connected')
        .or(`requester_id.eq.${userId},receiver_id.eq.${userId}`)
      if (data) {
        const list: Connection[] = data.map((c: any) => {
          const isRequester = c.requester_id === userId
          const other = isRequester ? c.receiver : c.requester
          const otherId = isRequester ? c.receiver_id : c.requester_id
          return { id: otherId, username: other?.username ?? 'Unknown', avatar_url: other?.avatar_url }
        })
        setConnections(list)
      }
      setLoadingConns(false)
    }
    fetch()
  }, [userId])

  const toggle = (id: string) => setSelected(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const handleCreate = async () => {
    if (selected.size < 1 || !groupName.trim()) return
    setCreating(true)
    // Generate UUID client-side so we can insert members before the conversation
    // is visible via RLS (SELECT policy requires user_id in conversation_members)
    const convId = crypto.randomUUID()
    const { error } = await supabase
      .from('conversations')
      .insert({ id: convId, type: 'group', name: groupName.trim() })
    if (error) { showToast('Failed to create group'); setCreating(false); return }
    // Insert creator first — required before inserting others under new RLS policy
    const { error: selfErr } = await supabase.from('conversation_members').insert({ conversation_id: convId, user_id: userId })
    if (selfErr) { showToast('Group created but members failed to add'); setCreating(false); return }
    const others = Array.from(selected).map(uid => ({ conversation_id: convId, user_id: uid }))
    const { error: memErr } = await supabase.from('conversation_members').insert(others)
    if (memErr) { showToast('Group created but members failed to add'); setCreating(false); return }
    onCreated(convId)
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 500, padding: '1rem' }}>
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.94, opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
        style={{ background: 'var(--glass-modal)', backdropFilter: 'blur(30px) saturate(180%)', WebkitBackdropFilter: 'blur(30px) saturate(180%)', border: '1px solid var(--glass-border)', borderRadius: 'var(--r-xl)', width: '100%', maxWidth: 420, boxShadow: 'var(--shadow-lg)', display: 'flex', flexDirection: 'column', maxHeight: '80vh' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem 1.25rem 0.875rem', borderBottom: '1px solid var(--sep-2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <Users size={18} strokeWidth={2} color="var(--text-1)" />
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '700', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)' }}>New Group Chat</h3>
          </div>
          <button onClick={onClose} style={{ background: 'var(--bg-3)', border: 'none', borderRadius: 'var(--r-sm)', width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-2)' }}>
            <X size={14} strokeWidth={2} />
          </button>
        </div>

        {/* Group name */}
        <div style={{ padding: '1rem 1.25rem 0.5rem' }}>
          <input
            placeholder="Group name…"
            value={groupName}
            onChange={e => setGroupName(e.target.value)}
            style={{ width: '100%', padding: '0.65rem 0.875rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'var(--bg-2)', color: 'var(--text-1)', fontSize: '0.875rem', outline: 'none', fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)', transition: 'border-color var(--t-fast)' }}
            onFocus={e => e.target.style.borderColor = 'var(--sep)'}
            onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
          />
        </div>

        {/* Member count hint */}
        <p style={{ margin: '0 1.25rem 0.5rem', fontSize: '0.72rem', color: 'var(--text-3)', fontWeight: '500' }}>
          {selected.size === 0 ? 'Select at least 2 people' : `${selected.size} selected`}
        </p>

        {/* Connections list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '0 0.5rem 0.5rem' }}>
          {loadingConns ? (
            [1, 2, 3].map(i => (
              <div key={i} style={{ margin: '0 0.5rem 2px', padding: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.75rem', borderRadius: 'var(--r-sm)' }}>
                <div className="shimmer" style={{ width: 38, height: 38, borderRadius: 'var(--r-pill)', flexShrink: 0 }} />
                <div className="shimmer" style={{ height: 11, width: '45%', borderRadius: 6 }} />
              </div>
            ))
          ) : connections.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center' }}>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-3)' }}>No connections yet.</p>
            </div>
          ) : (
            connections.map(conn => {
              const isSelected = selected.has(conn.id)
              return (
                <motion.div
                  key={conn.id}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => toggle(conn.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.625rem 0.875rem', borderRadius: 'var(--r-lg)', cursor: 'pointer', background: isSelected ? 'var(--accent-2)' : 'transparent', transition: 'background var(--t-fast)', margin: '1px 0.25rem' }}
                  onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-2)' }}
                  onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
                >
                  <div style={{ width: 38, height: 38, borderRadius: 'var(--r-pill)', background: 'var(--bg-3)', border: '1px solid var(--sep-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.9rem', color: 'var(--text-1)', overflow: 'hidden', flexShrink: 0 }}>
                    {conn.avatar_url ? <img src={conn.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : conn.username[0].toUpperCase()}
                  </div>
                  <span style={{ flex: 1, fontSize: '0.9rem', fontWeight: '500', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>{conn.username}</span>
                  <div style={{ width: 20, height: 20, borderRadius: 'var(--r-pill)', border: `2px solid ${isSelected ? 'var(--accent)' : 'var(--sep)'}`, background: isSelected ? 'var(--accent)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all var(--t-fast)' }}>
                    {isSelected && <Check size={11} strokeWidth={3} color="var(--accent-fg)" />}
                  </div>
                </motion.div>
              )
            })
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '0.875rem 1.25rem', borderTop: '1px solid var(--sep-2)', display: 'flex', gap: '0.625rem' }}>
          <button onClick={onClose} style={{ flex: 1, padding: '0.75rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--text-1)', fontWeight: '500', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.875rem', transition: 'background var(--t-fast)' }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >Cancel</button>
          <button
            onClick={handleCreate}
            disabled={selected.size < 2 || !groupName.trim() || creating}
            style={{ flex: 1, padding: '0.75rem', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: '600', cursor: (selected.size < 2 || !groupName.trim() || creating) ? 'default' : 'pointer', fontFamily: 'var(--font)', fontSize: '0.875rem', opacity: (selected.size < 2 || !groupName.trim() || creating) ? 0.5 : 1, transition: 'opacity var(--t-fast)' }}
          >
            {creating ? 'Creating…' : 'Create Group'}
          </button>
        </div>
      </motion.div>
    </div>
  )
}

export default ChatSidebar
