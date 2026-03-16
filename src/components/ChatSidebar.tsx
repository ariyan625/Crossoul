import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { motion } from 'framer-motion'
import { MessageSquare, Search, Plus, Zap } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface Conversation {
  id: string
  name: string | null
  type: 'private' | 'group'
  last_message_at: string
  members: {
    user_id: string
    users: {
      username: string
    }
  }[]
}

interface ChatSidebarProps {
  onSelectConversation: (id: string) => void
  activeConversationId?: string
}

interface PendingRequest {
  id: string
  requester_id: string
  users: {
    username: string
  }
}

const ChatSidebar: React.FC<ChatSidebarProps> = ({ onSelectConversation, activeConversationId }) => {
  const { user } = useAuth()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    if (user) {
      fetchConversations()
      fetchPendingRequests()

      const channel = supabase
        .channel('chat-updates')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => fetchConversations())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'connections' }, () => {
          fetchConversations()
          fetchPendingRequests()
        })
        .subscribe()

      return () => { supabase.removeChannel(channel) }
    }
  }, [user])

  const fetchConversations = async () => {
    if (!user) return
    
    const { data, error } = await supabase
      .from('conversations')
      .select(`
        *,
        members:conversation_members (
          user_id,
          users:user_id (
            username
          )
        )
      `)
      .order('last_message_at', { ascending: false })

    if (!error && data) {
      console.log("Kindred Pulse - Found Conversations:", data.length, data)
      setConversations(data)
    } else if (error) {
      console.error("Pulse Error (Conversations):", error.message, error.details)
    }
    setLoading(false)
  }

  const fetchPendingRequests = async () => {
    if (!user) return
    const { data } = await supabase
      .from('connections')
      .select(`
        id, requester_id,
        users:requester_id ( username )
      `)
      .eq('receiver_id', user.id)
      .eq('status', 'pending')
    
    if (data) {
      console.log("Kindred Pulse - Pending Requests:", data.length, data)
      setPendingRequests(data as any[])
    }
  }

  const handleAccept = async (requestId: string) => {
    const { error } = await supabase
      .from('connections')
      .update({ status: 'connected' })
      .eq('id', requestId)
    
    if (!error) {
      // Proactive pulse: Wait a tiny bit for the trigger to finish, then refresh
      setTimeout(() => {
        fetchPendingRequests()
        fetchConversations()
      }, 500)
    }
  }

  const filteredConversations = conversations.filter(conv => {
    if (!searchQuery) return true
    if (conv.type === 'group') {
      return conv.name?.toLowerCase().includes(searchQuery.toLowerCase())
    } else {
      const otherMember = conv.members.find(m => m.user_id !== user?.id)
      return otherMember?.users.username.toLowerCase().includes(searchQuery.toLowerCase()) || false
    }
  })

  return (
    <div style={{
      width: '320px',
      borderRight: '1px solid #edeff1',
      display: 'flex',
      flexDirection: 'column',
      background: 'white'
    }}>
      <header style={{ padding: '2rem 1.5rem 1rem', borderBottom: '1px solid #f0f0f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.6rem', fontWeight: '900', letterSpacing: '-1.5px', color: '#1a1a1b' }}>Kindred Pulse</h2>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <motion.button 
              whileHover={{ rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => { setLoading(true); fetchConversations(); fetchPendingRequests(); }}
              style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#f6f7f8', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <Zap size={18} color="var(--kindred-purple)" fill="var(--kindred-purple)" fillOpacity={0.2} />
            </motion.button>
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'black', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}
            >
              <Plus size={20} />
            </motion.button>
          </div>
        </div>
        
        <div style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#878a8c' }} />
          <input 
            placeholder="Search kindred..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '0.8rem 1rem 0.8rem 2.8rem',
              borderRadius: '16px',
              border: '1px solid transparent',
              background: '#f6f7f8',
              fontSize: '0.9rem',
              fontWeight: '600',
              outline: 'none',
              transition: 'all 0.2s'
            }}
            onFocus={(e) => { e.target.style.background = 'white'; e.target.style.borderColor = 'var(--kindred-purple)'; }}
            onBlur={(e) => { e.target.style.background = '#f6f7f8'; e.target.style.borderColor = 'transparent'; }}
          />
        </div>
      </header>

      <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 0' }}>
        {conversations.length > 0 && (
          <div style={{ padding: '0.4rem 1.5rem', background: 'rgba(34, 197, 94, 0.05)', fontSize: '0.65rem', color: '#166534', fontWeight: '800', borderBottom: '1px solid rgba(34, 197, 94, 0.1)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '0.5rem' }}>
            ⚡ Pulse Sync: {conversations.length} Active
          </div>
        )}

        {pendingRequests.length > 0 && (
          <div style={{ padding: '0.5rem 1.5rem 1.5rem', borderBottom: '1px solid #f0f0f0' }}>
            <p style={{ fontSize: '0.7rem', fontWeight: '850', color: 'var(--kindred-purple)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '1rem' }}>Kindred Requests ({pendingRequests.length})</p>
            {pendingRequests.map(req => (
              <div key={req.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f6f7f8', padding: '0.8rem 1rem', borderRadius: '16px', marginBottom: '0.5rem', border: '1px solid #eee' }}>
                <span style={{ fontWeight: '800', fontSize: '0.85rem' }}>{req.users.username}</span>
                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleAccept(req.id)}
                  style={{ padding: '0.5rem 1rem', background: 'black', color: 'white', border: 'none', borderRadius: '10px', fontSize: '0.75rem', fontWeight: '900', cursor: 'pointer' }}
                >
                  Accept
                </motion.button>
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#878a8c', fontSize: '0.85rem' }}>Finding frequencies...</div>
        ) : filteredConversations.length === 0 ? (
          <div style={{ padding: '3rem 2rem', textAlign: 'center' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#f6f7f8', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: '#878a8c' }}>
              <MessageSquare size={24} />
            </div>
            <p style={{ fontSize: '0.9rem', fontWeight: '700', color: '#1c1c1c' }}>No kindred chats yet</p>
            <p style={{ fontSize: '0.8rem', color: '#878a8c', marginTop: '0.4rem' }}>Connect with someone to start pulsing.</p>
          </div>
        ) : (
          filteredConversations.map(conv => {
            const otherMember = conv.members.find(m => m.user_id !== user?.id)
            const displayName = conv.type === 'group' ? conv.name : otherMember?.users.username
            const isActive = activeConversationId === conv.id

            return (
              <motion.div
                key={conv.id}
                whileHover={{ background: '#f6f7f8' }}
                onClick={() => onSelectConversation(conv.id)}
                style={{
                  padding: '1.2rem 1.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1.2rem',
                  cursor: 'pointer',
                  background: isActive ? 'rgba(123, 45, 142, 0.05)' : 'transparent',
                  borderLeft: isActive ? '4px solid var(--kindred-purple)' : '4px solid transparent',
                  transition: 'all 0.3s cubic-bezier(0.19, 1, 0.22, 1)'
                }}
              >
                <div style={{ 
                  width: '56px', 
                  height: '56px', 
                  borderRadius: '20px', 
                  background: 'var(--kindred-gradient)', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  color: 'white',
                  fontWeight: '900',
                  fontSize: '1.3rem',
                  boxShadow: isActive ? '0 12px 24px rgba(123, 45, 142, 0.25)' : '0 4px 12px rgba(0,0,0,0.05)',
                  position: 'relative'
                }}>
                  {displayName ? displayName[0].toUpperCase() : '?'}
                  {/* Digital Presence Dot (Placeholder for actual online status) */}
                  <div style={{ 
                    position: 'absolute', 
                    bottom: '-2px', 
                    right: '-2px', 
                    width: '14px', 
                    height: '14px', 
                    background: '#22c55e', 
                    borderRadius: '50%', 
                    border: '3px solid white',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                  }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.3rem' }}>
                    <p style={{ fontWeight: '900', fontSize: '1rem', color: '#1a1a1b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', letterSpacing: '-0.3px' }}>
                      {displayName}
                    </p>
                    <span style={{ fontSize: '0.7rem', color: '#878a8c', fontWeight: '700' }}>
                      {new Date(conv.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: isActive ? 'var(--kindred-purple)' : '#878a8c', fontWeight: isActive ? '800' : '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {conv.type === 'group' ? 'Pulsing in circle...' : 'Kindred Resonance ✨'}
                  </p>
                </div>
              </motion.div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default ChatSidebar
