import React, { useState, useEffect } from 'react'
import ChatSidebar from '../components/chat/ChatSidebar'
import ChatWindow from '../components/chat/ChatWindow'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare } from 'lucide-react'

const ChatPage: React.FC<{ initialConversationId?: string }> = ({ initialConversationId }) => {
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(initialConversationId || null)
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768)

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (initialConversationId) setSelectedConversationId(initialConversationId)
  }, [initialConversationId])

  const handleSelectConversation = (id: string) => {
    setSelectedConversationId(id)
  }

  const handleBack = () => {
    setSelectedConversationId(null)
  }

  if (isMobile) {
    return (
      <div style={{ height: '100%', background: 'var(--bg)', overflow: 'hidden' }}>
        <AnimatePresence mode="wait" initial={false}>
          {selectedConversationId ? (
            <motion.div
              key={selectedConversationId}
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
              style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
            >
              <ChatWindow conversationId={selectedConversationId} onBack={handleBack} />
            </motion.div>
          ) : (
            <motion.div
              key="sidebar"
              initial={{ x: '-100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
              style={{ height: '100%' }}
            >
              <ChatSidebar
                onSelectConversation={handleSelectConversation}
                activeConversationId={selectedConversationId || undefined}
                fullWidth
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    )
  }

  return (
    <div style={{
      display: 'flex', height: '100%',
      background: 'var(--bg-1)',
      borderRadius: 'var(--r-xl)',
      overflow: 'hidden',
      border: '1px solid var(--sep-2)',
    }}>
      <ChatSidebar
        onSelectConversation={handleSelectConversation}
        activeConversationId={selectedConversationId || undefined}
      />

      <div style={{ flex: 1, position: 'relative', height: '100%', overflow: 'hidden' }}>
        <AnimatePresence mode="wait">
          {selectedConversationId ? (
            <motion.div
              key={selectedConversationId}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
              style={{ height: '100%', display: 'flex' }}
            >
              <ChatWindow conversationId={selectedConversationId} />
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                height: '100%', display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center',
                background: 'var(--bg)', padding: '2rem', textAlign: 'center',
              }}
            >
              <div style={{
                width: 56, height: 56, borderRadius: 'var(--r-xl)',
                background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: '1.25rem', color: 'var(--text-3)',
              }}>
                <MessageSquare size={24} strokeWidth={2} />
              </div>
              <h3 style={{ fontSize: '1rem', fontWeight: '600', letterSpacing: 'var(--tracking-tight)', marginBottom: '0.4rem', color: 'var(--text-1)' }}>
                Select a conversation
              </h3>
              <p style={{ color: 'var(--text-3)', maxWidth: 260, lineHeight: '1.6', fontSize: '0.85rem', fontWeight: '400' }}>
                Choose a conversation from the left to start messaging.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default ChatPage
