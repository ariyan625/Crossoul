import React, { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { motion } from 'framer-motion'
import { Send, Image, Video, MoreVertical, Shield } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface Message {
  id: string
  sender_id: string
  content: string | null
  media_url: string | null
  media_type: 'image' | 'video' | null
  created_at: string
  sender: {
    username: string
  }
}

interface ChatWindowProps {
  conversationId: string
  onClose?: () => void
}

const ChatWindow: React.FC<ChatWindowProps> = ({ conversationId }) => {
  const { user } = useAuth()
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (conversationId) {
      fetchMessages()

      const channel = supabase
        .channel(`conv-${conversationId}`)
        .on('postgres_changes', { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'messages', 
          filter: `conversation_id=eq.${conversationId}` 
        }, (payload: any) => {
          fetchNewMessage(payload.new.id)
        })
        .subscribe()

      return () => { supabase.removeChannel(channel) }
    }
  }, [conversationId])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const fetchMessages = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('messages')
      .select(`
        *,
        sender:sender_id (
          username
        )
      `)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })

    if (!error && data) {
      console.log(`ChatWindow - Pulse Retrieved [${data.length} messages]`)
      setMessages(data)
    } else if (error) {
      console.error("ChatWindow - Pulse Muffled:", error.message, error.details)
    }
    setLoading(false)
  }

  const fetchNewMessage = async (messageId: string) => {
    const { data, error } = await supabase
      .from('messages')
      .select(`
        *,
        sender:sender_id (
          username
        )
      `)
      .eq('id', messageId)
      .single()

    if (!error && data) {
      console.log("ChatWindow - New Pulse Received")
      setMessages(prev => [...prev, data])
    } else if (error) {
      console.error("ChatWindow - New Pulse Lost:", error.message)
    }
  }

  const handleSendMessage = async (e?: React.FormEvent, mediaInfo?: { url: string, type: 'image' | 'video' }) => {
    if (e) e.preventDefault()
    if (!user || (!newMessage.trim() && !mediaInfo)) return

    setIsSubmitting(true)
    const { error } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: newMessage.trim() || null,
        media_url: mediaInfo?.url || null,
        media_type: mediaInfo?.type || null
      })

    if (!error) {
      setNewMessage('')
      await supabase
        .from('conversations')
        .update({ last_message_at: new Date().toISOString() })
        .eq('id', conversationId)
    }
    setIsSubmitting(false)
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    console.log("ChatWindow - Visual Pulse Initiated:", file.name)
    setUploadingMedia(true)

    const fileExt = file.name.split('.').pop()
    const fileName = `${Math.random()}.${fileExt}`
    const filePath = `${user.id}/${fileName}` // Uniform folder structure: userId/fileName

    try {
      const { error: uploadError } = await supabase.storage
        .from('chat-media')
        .upload(filePath, file)

      if (uploadError) {
        console.error('ChatWindow - Visual Pulse Lost (Upload Error):', uploadError)
        setUploadingMedia(false)
        return
      }

      console.log("ChatWindow - Visual Pulse Captured, retrieving URL...")
      const { data: { publicUrl } } = supabase.storage
        .from('chat-media')
        .getPublicUrl(filePath)

      const type = file.type.startsWith('image/') ? 'image' : 'video'
      console.log("ChatWindow - Dispatching Visual Resonance:", publicUrl)
      
      await handleSendMessage(undefined, { url: publicUrl, type })
      console.log('ChatWindow - Visual Pulse Resonance Success!')
    } catch (err) {
      console.error('ChatWindow - Visual Pulse Crashed:', err)
    } finally {
      setUploadingMedia(false)
    }
  }

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }

  if (loading) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f6f7f8' }}>
      <p style={{ color: '#878a8c', fontWeight: '800', letterSpacing: '1px' }}>SYNCING PULSE...</p>
    </div>
  )

  return (
    <div style={{ 
      flex: 1, 
      display: 'flex', 
      flexDirection: 'column', 
      background: 'white',
      height: '100%',
      position: 'relative'
    }}>
      {/* Chat Header */}
      <div style={{ 
        padding: '1.2rem 2rem', 
        borderBottom: '1px solid #f0f0f0', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        background: 'rgba(255,255,255,0.8)',
        backdropFilter: 'blur(10px)',
        zIndex: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ 
            width: '40px', 
            height: '40px', 
            borderRadius: '14px', 
            background: 'var(--kindred-gradient)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            color: 'white',
            fontWeight: '950',
            fontSize: '1rem'
          }}>
            {conversationId ? '?' : 'K'}
          </div>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '900', margin: 0, letterSpacing: '-0.5px' }}>Kindred Pulse</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.1rem' }}>
              <div style={{ width: '8px', height: '8px', background: '#22c55e', borderRadius: '50%' }} />
              <span style={{ fontSize: '0.75rem', color: '#878a8c', fontWeight: '700' }}>Active Now</span>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.8rem' }}>
          <button style={{ padding: '0.6rem', borderRadius: '50%', background: '#f6f7f8', border: 'none', cursor: 'pointer' }}><Shield size={20} color="#878a8c" /></button>
          <button style={{ padding: '0.6rem', borderRadius: '50%', background: '#f6f7f8', border: 'none', cursor: 'pointer' }}><MoreVertical size={20} color="#878a8c" /></button>
        </div>
      </div>
      {/* Messages Area */}
      <div 
        ref={scrollRef}
        style={{ 
          flex: 1, 
          overflowY: 'auto', 
          padding: '2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          background: '#fafafa'
        }}
      >
        {messages.map((msg, idx) => {
          const isMe = msg.sender_id === user?.id
          const showHeader = idx === 0 || messages[idx - 1].sender_id !== msg.sender_id

          return (
            <div key={msg.id} style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: isMe ? 'flex-end' : 'flex-start',
              marginBottom: '0.5rem'
            }}>
              {!isMe && showHeader && (
                <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#878a8c', marginBottom: '0.4rem', marginLeft: '0.5rem' }}>
                  {msg.sender.username}
                </span>
              )}
              <motion.div
                initial={{ scale: 0.95, opacity: 0, y: 10 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                style={{
                  maxWidth: '75%',
                  padding: '1rem 1.4rem',
                  borderRadius: isMe ? '28px 28px 4px 28px' : '48px 28px 28px 28px',
                  background: isMe ? 'var(--kindred-gradient)' : '#f0f2f5',
                  color: isMe ? 'white' : '#1c1c1c',
                  fontSize: '0.98rem',
                  fontWeight: '600',
                  lineHeight: '1.4',
                  boxShadow: isMe ? '0 10px 25px rgba(123, 45, 142, 0.2)' : 'none',
                  position: 'relative',
                  border: isMe ? 'none' : '1px solid #e1e4e8'
                }}
              >
                {msg.media_url && (
                  <div style={{ marginBottom: '0.8rem', borderRadius: '12px', overflow: 'hidden' }}>
                    {msg.media_type === 'image' ? (
                      <img src={msg.media_url} style={{ width: '100%', display: 'block' }} alt="Shared pulse" />
                    ) : (
                      <video src={msg.media_url} controls style={{ width: '100%', display: 'block' }} />
                    )}
                  </div>
                )}
                {msg.content}
                <div style={{ 
                  fontSize: '0.65rem', 
                  marginTop: '0.4rem', 
                  opacity: 0.5, 
                  textAlign: 'right',
                  fontWeight: '700'
                }}>
                  {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </motion.div>
            </div>
          )
        })}
      </div>

      {/* Input Area */}
      <div style={{ padding: '1.5rem 2rem 2rem', background: 'white' }}>
        <form 
          onSubmit={handleSendMessage}
          style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.8rem',
            background: 'white',
            padding: '0.6rem 0.6rem 0.6rem 1.8rem',
            borderRadius: '35px',
            border: '1.5px solid #edeff1',
            boxShadow: '0 4px 15px rgba(0,0,0,0.03)',
            transition: 'all 0.3s ease'
          }}
          onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--kindred-purple)'; e.currentTarget.style.boxShadow = '0 8px 25px rgba(123, 45, 142, 0.1)'; }}
          onBlur={(e) => { e.currentTarget.style.borderColor = '#edeff1'; e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,0,0,0.03)'; }}
        >
          <div style={{ display: 'flex', gap: '0.3rem' }}>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              accept="image/*,video/*" 
              style={{ display: 'none' }} 
            />
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              type="button" 
              disabled={uploadingMedia}
              onClick={() => fileInputRef.current?.click()}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.6rem', borderRadius: '50%', color: '#1a1a1b', opacity: uploadingMedia ? 0.3 : 1 }}
            >
              {uploadingMedia ? <div className="loading-spinner" style={{ width: '20px', height: '20px' }}></div> : <Image size={24} strokeWidth={2.5} />}
            </motion.button>
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              type="button" 
              disabled={uploadingMedia}
              onClick={() => fileInputRef.current?.click()}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.6rem', borderRadius: '50%', color: '#1a1a1b', opacity: uploadingMedia ? 0.3 : 1 }}
            >
              <Video size={24} strokeWidth={2.5} />
            </motion.button>
          </div>
          
          <input 
            placeholder="Pulse a thought..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            disabled={isSubmitting}
            style={{
              flex: 1,
              background: 'none',
              border: 'none',
              padding: '0.8rem 0',
              fontSize: '1.1rem',
              fontWeight: '600',
              outline: 'none',
              color: '#1c1c1c'
            }}
          />

          <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="submit"
            disabled={!newMessage.trim() || isSubmitting}
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '50%',
              background: 'var(--kindred-gradient)',
              color: 'white',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s',
              opacity: (!newMessage.trim() || isSubmitting) ? 0.3 : 1,
              boxShadow: '0 8px 16px rgba(123, 45, 142, 0.2)'
            }}
          >
            <Send size={22} fill="white" />
          </motion.button>
        </form>
      </div>
    </div>
  )
}

export default ChatWindow
