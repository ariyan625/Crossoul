import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Search, Plus, RefreshCw, WifiOff, X, Users, Check } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getCached, setCached } from '../../hooks/useCache'
import { useToast } from '../shared/Toast'

interface Conversation {
  id: string; name: string | null; type: 'private' | 'group'
  last_message_at: string
  members: { user_id: string; users: { username: string; avatar_url?: string | null } }[]
}
interface PendingRequest { id: string; requester_id: string; users: { username: string; avatar_url?: string | null } }
interface Connection { id: string; username: string; avatar_url?: string | null }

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
        .on('postgres_changes', { event: '*', schema: 'public', table: 'connections' }, () => { fetchConversations(); fetchPendingRequests() })
        .subscribe()
      return () => { supabase.removeChannel(channel) }
    }
  }, [user])

  const fetchConversations = async () => {
    if (!user) return
    setError(null)
    const { data, error: fetchErr } = await supabase
      .from('conversations').select('*, members:conversation_members ( user_id, users:user_id ( username, avatar_url ) )')
      .order('last_message_at', { ascending: false })
    if (fetchErr) {
      const cached = getCached<Conversation[]>('conversations')
      if (cached) {
        setConversations(cached)
      } else {
        setError(navigator.onLine ? 'Failed to load messages.' : 'You\'re offline.')
      }
    } else if (data) {
      setConversations(data)
      setCached('conversations', data)
    }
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

            return (
              <motion.div
                key={conv.id}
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
                <div style={{
                  width: 42, height: 42, borderRadius: 'var(--r-lg)', flexShrink: 0,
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
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.2rem' }}>
                    <p style={{ fontWeight: '600', fontSize: '0.9rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {displayName}
                    </p>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-3)', flexShrink: 0, marginLeft: '0.5rem' }}>
                      {new Date(conv.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {conv.type === 'group' ? 'Group conversation' : 'Direct message'}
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
