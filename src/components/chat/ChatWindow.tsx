import React, { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { motion } from 'framer-motion'
import { Send, Image, Video, MoreVertical, ChevronLeft, Check, CheckCheck, AlertCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getCached, setCached } from '../../hooks/useCache'
import { compressImage } from '../../lib/imageCompression'
import { messagePop } from '../../lib/motion'
import ProgressiveImage from '../shared/ProgressiveImage'

type MsgStatus = 'sending' | 'sent' | 'failed'

interface Message {
  id: string
  sender_id: string
  content: string | null
  media_url: string | null
  media_type: 'image' | 'video' | null
  created_at: string
  sender: { username: string }
  _status?: MsgStatus
}

const CACHE_KEY = (id: string) => `messages:${id}`

const ChatWindow: React.FC<{ conversationId: string; onClose?: () => void; onBack?: () => void }> = ({ conversationId, onBack }) => {
  const { user } = useAuth()
  const [messages, setMessages] = useState<Message[]>(() => getCached<Message[]>(CACHE_KEY(conversationId)) ?? [])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [typingUsers, setTypingUsers] = useState<string[]>([])
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const presenceChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)

  useEffect(() => {
    if (!conversationId) return

    fetchMessages()

    /* Realtime: new messages */
    const msgChannel = supabase.channel(`conv-${conversationId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      }, (payload: any) => fetchNewMessage(payload.new.id))
      .subscribe()

    /* Realtime Presence: typing indicators */
    presenceChannel.current = supabase.channel(`typing:${conversationId}`, {
      config: { presence: { key: user?.id ?? '' } },
    })
    presenceChannel.current
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.current!.presenceState()
        const typing = Object.values(state)
          .flat()
          .filter((p: any) => p.typing && p.user_id !== user?.id)
          .map((p: any) => p.username as string)
        setTypingUsers(typing)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(msgChannel)
      if (presenceChannel.current) supabase.removeChannel(presenceChannel.current)
      clearTimeout(typingTimeout.current)
    }
  }, [conversationId])

  useEffect(() => { scrollToBottom() }, [messages])

  /* Keyboard: scroll to bottom when soft keyboard opens */
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const onResize = () => scrollToBottom()
    vv.addEventListener('resize', onResize)
    return () => vv.removeEventListener('resize', onResize)
  }, [])

  const fetchMessages = async () => {
    const { data, error } = await supabase
      .from('messages').select('*, sender:sender_id ( username )')
      .eq('conversation_id', conversationId).order('created_at', { ascending: true })
    if (!error && data) {
      setMessages(data)
      setCached(CACHE_KEY(conversationId), data)
    }
    setLoading(false)
  }

  const fetchNewMessage = async (messageId: string) => {
    const { data, error } = await supabase
      .from('messages').select('*, sender:sender_id ( username )')
      .eq('id', messageId).single()
    if (!error && data) {
      setMessages(prev => {
        const without = prev.filter(m => !m._status || m._status === 'sent')
        const exists = without.some(m => m.id === data.id)
        const updated = exists ? without : [...without, data]
        setCached(CACHE_KEY(conversationId), updated)
        return updated
      })
    }
  }

  const broadcastTyping = (typing: boolean) => {
    presenceChannel.current?.track({ user_id: user?.id, username: user?.email?.split('@')[0], typing })
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value)
    broadcastTyping(true)
    clearTimeout(typingTimeout.current)
    typingTimeout.current = setTimeout(() => broadcastTyping(false), 2000)
  }

  const handleSendMessage = async (e?: React.FormEvent<HTMLFormElement>, mediaInfo?: { url: string; type: 'image' | 'video' }) => {
    if (e) e.preventDefault()
    const content = newMessage.trim()
    if (!user || (!content && !mediaInfo)) return

    broadcastTyping(false)
    clearTimeout(typingTimeout.current)
    setNewMessage('')

    const tempId = `temp-${Date.now()}`
    const optimistic: Message = {
      id: tempId,
      sender_id: user.id,
      content: content || null,
      media_url: mediaInfo?.url ?? null,
      media_type: mediaInfo?.type ?? null,
      created_at: new Date().toISOString(),
      sender: { username: 'You' },
      _status: 'sending',
    }

    setMessages(prev => [...prev, optimistic])

    const { error } = await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content: content || null,
      media_url: mediaInfo?.url ?? null,
      media_type: mediaInfo?.type ?? null,
    })

    if (error) {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, _status: 'failed' } : m))
    } else {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, _status: 'sent' } : m))
    }
  }

  const retryMessage = async (msg: Message) => {
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, _status: 'sending' } : m))
    const { error } = await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: user!.id,
      content: msg.content,
      media_url: msg.media_url,
      media_type: msg.media_type,
    })
    if (error) {
      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, _status: 'failed' } : m))
    } else {
      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, _status: 'sent' } : m))
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setUploadingMedia(true)
    try {
      const compressed = await compressImage(file)
      const filePath = `${user.id}/${Date.now()}.${compressed.name.split('.').pop()}`
      const { error } = await supabase.storage.from('chat-media').upload(filePath, compressed)
      if (!error) {
        const { data: { publicUrl } } = supabase.storage.from('chat-media').getPublicUrl(filePath)
        await handleSendMessage(undefined, { url: publicUrl, type: file.type.startsWith('image/') ? 'image' : 'video' })
      }
    } finally { setUploadingMedia(false) }
  }

  const scrollToBottom = () => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }

  const hasCached = messages.length > 0

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--bg)', height: '100%' }}>

      {/* Header */}
      <div style={{
        padding: '0 1.5rem', height: 52, flexShrink: 0,
        borderBottom: '1px solid var(--sep-2)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--glass-nav)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {onBack && (
            <button onClick={onBack} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-2)', display: 'flex', padding: '0.4rem', borderRadius: 'var(--r-sm)', marginLeft: '-0.4rem' }}>
              <ChevronLeft size={20} strokeWidth={2} />
            </button>
          )}
          <div style={{ width: 30, height: 30, borderRadius: 'var(--r-sm)', background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.85rem', color: 'var(--text-1)' }}>
            K
          </div>
          <div>
            <p style={{ margin: 0, fontWeight: '600', fontSize: '0.9rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>Kindred Pulse</p>
            {typingUsers.length > 0 && (
              <p style={{ margin: 0, fontSize: '0.68rem', color: 'var(--text-3)', letterSpacing: '0.01em' }}>
                {typingUsers[0]} is typing…
              </p>
            )}
          </div>
        </div>
        <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', padding: '0.4rem', borderRadius: 'var(--r-sm)' }}>
          <MoreVertical size={16} strokeWidth={2} />
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        {loading && !hasCached && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <div className="loading-spinner" />
          </div>
        )}

        {messages.map((msg, idx) => {
          const isMe = msg.sender_id === user?.id
          const showSender = idx === 0 || messages[idx - 1].sender_id !== msg.sender_id
          const isFailed = msg._status === 'failed'

          return (
            <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', marginBottom: '0.2rem' }}>
              {!isMe && showSender && (
                <span style={{ fontSize: '0.7rem', fontWeight: '600', color: 'var(--text-3)', marginBottom: '0.2rem', marginLeft: '0.25rem' }}>
                  {msg.sender.username}
                </span>
              )}
              <motion.div {...messagePop} style={{
                maxWidth: '72%', padding: '0.6rem 0.9rem',
                borderRadius: isMe ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                background: isFailed ? 'transparent' : isMe ? 'var(--bg-4)' : 'var(--bg-2)',
                color: 'var(--text-1)',
                fontSize: '0.9rem', lineHeight: '1.5', fontWeight: '400',
                border: isFailed ? '1px solid var(--red)' : isMe ? 'none' : '1px solid var(--sep-2)',
                opacity: msg._status === 'sending' ? 0.65 : 1,
                transition: 'opacity 0.2s ease',
              }}>
                {msg.media_url && (
                  <div style={{ marginBottom: msg.content ? '0.5rem' : 0, borderRadius: 10, overflow: 'hidden' }}>
                    {msg.media_type === 'image'
                      ? <ProgressiveImage src={msg.media_url} borderRadius={10} />
                      : <video src={msg.media_url} controls style={{ width: '100%', display: 'block' }} />}
                  </div>
                )}
                {msg.content}

                {/* Timestamp + status */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.3rem', marginTop: '0.2rem' }}>
                  <span style={{ fontSize: '0.6rem', opacity: 0.4, fontWeight: '500' }}>
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {isMe && (
                    isFailed
                      ? <AlertCircle size={11} color="var(--red)" style={{ cursor: 'pointer' }} onClick={() => retryMessage(msg)} />
                      : msg._status === 'sending'
                        ? <Check size={11} color="var(--text-4)" />
                        : <CheckCheck size={11} color="var(--text-3)" />
                  )}
                </div>
              </motion.div>

              {isFailed && (
                <button onClick={() => retryMessage(msg)} style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--red)', fontSize: '0.7rem', marginTop: '0.2rem',
                  fontFamily: 'var(--font)', display: 'flex', alignItems: 'center', gap: '0.25rem',
                }}>
                  <AlertCircle size={11} /> Tap to retry
                </button>
              )}
            </div>
          )
        })}
      </div>

      {/* Input */}
      <div style={{ padding: '1rem 1.5rem 1.25rem', background: 'var(--bg)', borderTop: '1px solid var(--sep-2)', flexShrink: 0 }}>
        <form
          onSubmit={handleSendMessage}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            background: 'var(--bg-2)', padding: '0.5rem 0.5rem 0.5rem 1rem',
            borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)',
            transition: 'border-color var(--t-fast)',
          }}
          onFocus={e => e.currentTarget.style.borderColor = 'var(--sep)'}
          onBlur={e => e.currentTarget.style.borderColor = 'var(--sep-2)'}
        >
          <div style={{ display: 'flex', gap: '0.125rem', flexShrink: 0 }}>
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,video/*" style={{ display: 'none' }} />
            <MediaBtn onClick={() => fileInputRef.current?.click()} disabled={uploadingMedia} aria-label="Attach">
              {uploadingMedia ? <div className="loading-spinner" style={{ width: 14, height: 14, borderWidth: 1.5 }} /> : <Image size={16} strokeWidth={2} />}
            </MediaBtn>
            <MediaBtn onClick={() => fileInputRef.current?.click()} disabled={uploadingMedia} aria-label="Video">
              <Video size={16} strokeWidth={2} />
            </MediaBtn>
          </div>

          <input
            placeholder="Message…"
            value={newMessage}
            onChange={handleInputChange}
            style={{
              flex: 1, background: 'none', border: 'none', padding: '0.5rem 0',
              fontSize: '0.9rem', fontWeight: '400', outline: 'none',
              color: 'var(--text-1)', fontFamily: 'var(--font)',
              letterSpacing: 'var(--tracking)',
            }}
          />

          <button
            type="submit"
            disabled={!newMessage.trim()}
            style={{
              width: 38, height: 38, borderRadius: 'var(--r-pill)', flexShrink: 0,
              background: newMessage.trim() ? 'var(--accent)' : 'var(--bg-3)',
              color: newMessage.trim() ? 'var(--accent-fg)' : 'var(--text-3)',
              border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: !newMessage.trim() ? 'default' : 'pointer',
              transition: 'background var(--t-fast)',
            }}
          >
            <Send size={16} strokeWidth={2} />
          </button>
        </form>
      </div>
    </div>
  )
}

const MediaBtn: React.FC<{ onClick: () => void; disabled: boolean; children: React.ReactNode; 'aria-label'?: string }> = ({ onClick, disabled, children, ...props }) => (
  <button
    type="button" onClick={onClick} disabled={disabled} {...props}
    style={{
      background: 'none', border: 'none', cursor: disabled ? 'default' : 'pointer',
      padding: '0.4rem', borderRadius: 'var(--r-sm)',
      color: 'var(--text-3)', display: 'flex', alignItems: 'center',
      opacity: disabled ? 0.3 : 1, transition: 'color var(--t-fast)',
    }}
    onMouseEnter={e => { if (!disabled) e.currentTarget.style.color = 'var(--text-2)' }}
    onMouseLeave={e => e.currentTarget.style.color = 'var(--text-3)'}
  >
    {children}
  </button>
)

export default ChatWindow
