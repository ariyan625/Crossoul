import React, { useState, useEffect } from 'react'
import ChatSidebar from '../components/ChatSidebar'
import ChatWindow from '../components/ChatWindow'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare } from 'lucide-react'

interface ChatPageProps {
  initialConversationId?: string
}

const ChatPage: React.FC<ChatPageProps> = ({ initialConversationId }) => {
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(initialConversationId || null)

  useEffect(() => {
    if (initialConversationId) {
      setSelectedConversationId(initialConversationId)
    }
  }, [initialConversationId])

  useEffect(() => {
    console.log("ChatPage - Selected Conversation:", selectedConversationId)
  }, [selectedConversationId])

  return (
    <div style={{
      display: 'flex',
      height: '100%',
      background: 'white',
      borderRadius: '32px',
      overflow: 'hidden',
      border: '1px solid #edeff1',
      boxShadow: '0 8px 32px rgba(0,0,0,0.05)'
    }}>
      <ChatSidebar 
        onSelectConversation={setSelectedConversationId} 
        activeConversationId={selectedConversationId || undefined}
      />
      
      <div style={{ flex: 1, position: 'relative', height: '100%', overflow: 'hidden' }}>
        <AnimatePresence mode="wait">
          {selectedConversationId ? (
            <motion.div
              key={selectedConversationId}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              style={{ height: '100%' }}
            >
              <ChatWindow conversationId={selectedConversationId} />
            </motion.div>
          ) : (
            <div style={{ 
              height: '100%', 
              display: 'flex', 
              flexDirection: 'column',
              alignItems: 'center', 
              justifyContent: 'center',
              background: '#f6f7f8',
              padding: '2rem',
              textAlign: 'center'
            }}>
              <div style={{ 
                width: '80px', 
                height: '80px', 
                borderRadius: '50%', 
                background: 'white', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                marginBottom: '2rem',
                color: 'var(--kindred-purple)',
                boxShadow: '0 10px 30px rgba(0,0,0,0.05)'
              }}>
                <MessageSquare size={40} />
              </div>
              <h3 style={{ fontSize: '1.5rem', fontWeight: '900', letterSpacing: '-1px', marginBottom: '0.5rem' }}>Your Kindred Frequency</h3>
              <p style={{ color: '#878a8c', maxWidth: '300px', lineHeight: '1.6', fontWeight: '600' }}>
                Select a connection to start a real-time resonance. Digital-physical bridges start here.
              </p>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default ChatPage
