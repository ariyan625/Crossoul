import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Share2, UserPlus, Shield, MoreHorizontal, Globe, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import CommentSection from './CommentSection'

interface Post {
  id: string
  content: string
  media_url: string | null
  media_type: 'image' | 'video' | null
  is_anonymous: boolean
  alias_name: string | null
  created_at: string
  user_id: string
  campus_id: string | null
  campuses?: {
    name: string
  }
  users: {
    username: string
  }
}

interface PostListProps {
  campusId: string // "" or "global" for global feed
  onNavigate?: (view: string, data?: any) => void
}

const PostList: React.FC<PostListProps> = ({ campusId, onNavigate }) => {
  const { user } = useAuth()
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({})
  const [connections, setConnections] = useState<{id: string, status: string}[]>([])

  const isGlobal = !campusId || campusId === 'global'

  useEffect(() => {
    fetchPosts()
    if (user) fetchConnections()
    
    const channel = supabase
      .channel('public:posts')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, () => {
        fetchPosts()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [campusId, user])

  const fetchPosts = async () => {
    setLoading(true)
    let query = supabase
      .from('posts')
      .select(`
        *,
        users (
          username
        ),
        campuses (
          name
        )
      `)
      .order('created_at', { ascending: false })
    
    if (!isGlobal) {
      query = query.eq('campus_id', campusId)
    }

    const { data, error } = await query
    if (!error && data) setPosts(data as any[])
    setLoading(false)
  }

  const fetchConnections = async () => {
    if (!user) return
    const { data, error } = await supabase
      .from('connections')
      .select('receiver_id, requester_id, status')
      .or(`requester_id.eq.${user.id},receiver_id.eq.${user.id}`)
    
    if (!error && data) {
      const formatted = data.map((c: any) => ({
        id: c.requester_id === user.id ? c.receiver_id : c.requester_id,
        status: c.status
      }))
      setConnections(formatted)
    }
  }

  const handleConnect = async (targetUserId: string) => {
    if (!user || targetUserId === user.id) return

    const { error } = await supabase
      .from('connections')
      .insert({ requester_id: user.id, receiver_id: targetUserId, status: 'pending' })
    
    if (!error) {
      // We'll update the local state to show 'Requested'
      fetchConnections() 
    }
  }

  const handleMessageClick = async (targetUserId: string) => {
    if (!user) return

    // Find existing 1:1 conversation
    const { data: members, error } = await supabase
      .from('conversation_members')
      .select('conversation_id')
      .eq('user_id', user.id)
    
    if (!error && members) {
      const convIds = members.map((m: any) => m.conversation_id)
      
      const { data: otherMembers } = await supabase
        .from('conversation_members')
        .select('conversation_id')
        .in('conversation_id', convIds)
        .eq('user_id', targetUserId)
      
      if (otherMembers && otherMembers.length > 0) {
        if (onNavigate) onNavigate('chats', { conversationId: otherMembers[0].conversation_id })
        return
      }
    }

    // SAFETY PULSE: If trigger missed, we can try to initialize here (or just navigate and let Sidebar handle)
    console.log("No conversation found, navigating to chats...")
    if (onNavigate) onNavigate('chats')
  }

  const toggleComments = (postId: string) => {
    setExpandedComments(prev => ({ ...prev, [postId]: !prev[postId] }))
  }

  if (loading) return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {[1, 2, 3].map(i => (
        <div key={i} style={{ height: '140px', background: 'white', borderRadius: '16px', border: '1px solid #edeff1', padding: '1rem', opacity: 0.5 }}>
          <div style={{ width: '100px', height: '10px', background: '#f0f0f0', borderRadius: '4px', marginBottom: '1rem' }} />
          <div style={{ width: '100%', height: '40px', background: '#f0f0f0', borderRadius: '4px' }} />
        </div>
      ))}
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <AnimatePresence>
        {posts.map((post) => {
          const conn = connections.find(c => c.id === post.user_id)
          const isConnected = conn?.status === 'connected'
          const isPending = conn?.status === 'pending'
          const isOwnPost = user?.id === post.user_id

          return (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              style={{
                background: 'white',
                borderRadius: '16px',
                border: '1px solid #edeff1',
                padding: '1.2rem',
                display: 'flex',
                flexDirection: 'column',
                transition: 'all 0.2s',
                boxShadow: '0 4px 12px rgba(0,0,0,0.02)'
              }}
            >
              {/* Post Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1rem' }}>
                <div style={{ 
                  width: '36px', 
                  height: '36px', 
                  borderRadius: '12px', 
                  background: post.is_anonymous ? '#e0f2fe' : '#f3e8ff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {post.is_anonymous ? <Shield size={18} color="var(--muted-blue)" /> : <User size={18} color="var(--kindred-purple)" />}
                </div>
                
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontWeight: '700', fontSize: '0.95rem', color: '#1c1c1c' }}>
                      {post.is_anonymous ? post.alias_name : post.users?.username}
                    </span>
                    {isGlobal && post.campuses && (
                      <span style={{ 
                        fontSize: '0.7rem', 
                        padding: '0.2rem 0.5rem', 
                        background: '#f8f9fa', 
                        borderRadius: '4px',
                        color: 'var(--text-secondary)',
                        fontWeight: '600',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}>
                        <Globe size={10} /> {post.campuses.name}
                      </span>
                    )}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: '#878a8c' }}>
                    u/{post.is_anonymous ? 'kindred' : post.users?.username} • {new Date(post.created_at).toLocaleDateString()}
                  </p>
                </div>
                
                {!isOwnPost && !post.is_anonymous && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleConnect(post.user_id); }}
                    style={{
                      padding: '0.4rem 1rem',
                      borderRadius: '12px',
                      border: isConnected ? '1px solid #edeff1' : 'none',
                      background: isConnected ? 'white' : 'var(--kindred-gradient)',
                      color: isConnected ? 'var(--text-secondary)' : 'white',
                      fontSize: '0.8rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      transition: 'all 0.2s'
                    }}
                  >
                    {isPending ? <><MoreHorizontal size={14} /> Requested</> : isConnected ? (
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleMessageClick(post.user_id); }}
                        style={{ background: 'none', border: 'none', color: 'var(--kindred-purple)', fontWeight: '800', cursor: 'pointer', fontSize: '0.8rem', textDecoration: 'underline' }}
                      >
                        Message
                      </button>
                    ) : <><UserPlus size={14} /> Connect</>}
                  </button>
                )}
              </div>

              {/* Post Content */}
              <div style={{ marginBottom: '1.2rem' }}>
                <p style={{ fontSize: '1rem', color: '#1a1a1b', lineHeight: '1.6', margin: '0 0 1rem 0' }}>
                  {post.content}
                </p>
                {post.media_url && (
                  <div style={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid #edeff1' }}>
                    {post.media_type === 'image' ? (
                      <img src={post.media_url} style={{ width: '100%', display: 'block' }} alt="Resonance" />
                    ) : (
                      <video src={post.media_url} controls style={{ width: '100%', display: 'block' }} />
                    )}
                  </div>
                )}
              </div>

              {/* Interaction Bar */}
              <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid #f8f9fa', paddingTop: '0.8rem' }}>
                <ActionButton 
                  icon={<MessageSquare size={18} />} 
                  label="Join the Resonance" 
                  onClick={() => toggleComments(post.id)}
                  active={expandedComments[post.id]}
                />
                <ActionButton icon={<Share2 size={18} />} label="Vibe Share" onClick={() => {}} />
              </div>

              {/* Nested Comments Section */}
              <AnimatePresence>
                {expandedComments[post.id] && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    style={{ overflow: 'hidden' }}
                  >
                    <CommentSection postId={post.id} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </AnimatePresence>

      {posts.length === 0 && (
        <div style={{ textAlign: 'center', padding: '4rem', background: 'white', borderRadius: '24px', border: '2px dashed #edeff1' }}>
          <Globe size={40} color="#edeff1" style={{ marginBottom: '1rem' }} />
          <p style={{ color: 'var(--text-secondary)', fontWeight: '600' }}>The frequency is silent. Be the first to pulse.</p>
        </div>
      )}
    </div>
  )
}

const ActionButton: React.FC<{ icon: any, label: string, onClick: () => void, active?: boolean }> = ({ icon, label, onClick, active }) => (
  <button
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '0.6rem',
      padding: '0.6rem 1.2rem',
      borderRadius: '12px',
      border: 'none',
      background: active ? 'rgba(123, 45, 142, 0.05)' : '#f8f9fa',
      color: active ? 'var(--kindred-purple)' : '#878a8c',
      cursor: 'pointer',
      fontSize: '0.85rem',
      fontWeight: '700',
      transition: 'all 0.2s'
    }}
    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(123, 45, 142, 0.08)'}
    onMouseLeave={(e) => e.currentTarget.style.background = active ? 'rgba(123, 45, 142, 0.05)' : '#f8f9fa'}
  >
    {icon}
    {label}
  </button>
)

export default PostList
