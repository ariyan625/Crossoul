import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Shield, User, ChevronDown, ChevronUp, Send, CornerDownRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface Comment {
  id: string
  post_id: string
  user_id: string
  parent_id: string | null
  content: string
  is_anonymous: boolean
  alias_name: string | null
  reply_count: number
  depth_level: number
  created_at: string
  users: {
    username: string
  }
}

interface CommentItemProps {
  comment: Comment
  onReplyCreated: () => void
}

const CommentItem: React.FC<CommentItemProps> = ({ comment, onReplyCreated }) => {
  const { user, profile } = useAuth()
  const [isReplying, setIsReplying] = useState(false)
  const [replyContent, setReplyContent] = useState('')
  const [showReplies, setShowReplies] = useState(false)
  const [replies, setReplies] = useState<Comment[]>([])
  const [loadingReplies, setLoadingReplies] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchReplies = async () => {
    if (loadingReplies) return
    setLoadingReplies(true)
    const { data, error } = await supabase
      .from('comments')
      .select(`
        *,
        users (
          username
        )
      `)
      .eq('parent_id', comment.id)
      .order('created_at', { ascending: true })

    if (!error && data) {
      setReplies(data as any[])
    }
    setLoadingReplies(false)
  }

  const handleToggleReplies = () => {
    if (!showReplies && replies.length === 0) {
      fetchReplies()
    }
    setShowReplies(!showReplies)
  }

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !replyContent.trim()) return

    setIsSubmitting(true)
    const { error } = await supabase
      .from('comments')
      .insert({
        post_id: comment.post_id,
        user_id: user.id,
        parent_id: comment.id,
        content: replyContent.trim(),
        is_anonymous: false, // Defaulting to false for now
        alias_name: null
      })

    if (!error) {
      setReplyContent('')
      setIsReplying(false)
      fetchReplies() // Refresh replies
      if (!showReplies) setShowReplies(true)
      onReplyCreated()
    }
    setIsSubmitting(false)
  }

  return (
    <div style={{ 
      marginTop: '1rem', 
      paddingLeft: comment.depth_level > 0 ? '1.5rem' : '0',
      borderLeft: comment.depth_level > 0 ? '2px solid #edeff1' : 'none'
    }}>
      <div style={{ display: 'flex', gap: '0.8rem' }}>
        <div style={{ 
          width: '32px', 
          height: '32px', 
          borderRadius: '50%', 
          background: comment.is_anonymous ? '#e0f2fe' : '#f3e8ff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}>
          {comment.is_anonymous ? <Shield size={16} color="var(--muted-blue)" /> : <User size={16} color="var(--kindred-purple)" />}
        </div>
        
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
            <span style={{ fontWeight: '700', fontSize: '0.85rem' }}>
              {comment.is_anonymous ? comment.alias_name : comment.users?.username}
            </span>
            <span style={{ fontSize: '0.75rem', color: '#878a8c' }}>
              {new Date(comment.created_at).toLocaleDateString()}
            </span>
          </div>
          
          <p style={{ margin: 0, fontSize: '0.95rem', color: '#1c1c1c', lineHeight: '1.5' }}>
            {comment.content}
          </p>
          
          <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
            <button 
              onClick={() => setIsReplying(!isReplying)}
              style={{ background: 'none', border: 'none', padding: 0, color: '#878a8c', fontSize: '0.8rem', fontWeight: '700', cursor: 'pointer' }}
            >
              Reply
            </button>
          </div>

          {/* Reply Input */}
          <AnimatePresence>
            {isReplying && (
              <motion.form 
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                onSubmit={handleReply}
                style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}
              >
                <input 
                  autoFocus
                  placeholder="Add a reply..."
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  style={{ 
                    flex: 1, 
                    padding: '0.5rem 1rem', 
                    borderRadius: '20px', 
                    border: '1px solid #edeff1',
                    fontSize: '0.9rem',
                    outline: 'none'
                  }}
                />
                <button 
                  disabled={isSubmitting || !replyContent.trim()}
                  style={{ 
                    background: 'var(--kindred-purple)', 
                    color: 'white', 
                    border: 'none', 
                    borderRadius: '20px', 
                    padding: '0.5rem 1.2rem',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    fontWeight: '700',
                    opacity: (isSubmitting || !replyContent.trim()) ? 0.6 : 1
                  }}
                >
                  {isSubmitting ? '...' : 'Reply'}
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {/* View Replies Toggle */}
          {comment.reply_count > 0 && (
            <button
              onClick={handleToggleReplies}
              style={{ 
                marginTop: '0.5rem', 
                background: 'none', 
                border: 'none', 
                padding: 0, 
                color: 'var(--kindred-purple)', 
                fontSize: '0.85rem', 
                fontWeight: '700', 
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              {showReplies ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              {showReplies ? 'Hide replies' : `View ${comment.reply_count} ${comment.reply_count === 1 ? 'reply' : 'replies'}`}
            </button>
          )}

          {/* Nested Replies Rendering */}
          <AnimatePresence>
            {showReplies && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ overflow: 'hidden' }}
              >
                {loadingReplies && <div style={{ fontSize: '0.8rem', color: '#878a8c', marginTop: '0.5rem' }}>Loading replies...</div>}
                {replies.map(reply => (
                  <CommentItem 
                    key={reply.id} 
                    comment={reply} 
                    onReplyCreated={fetchReplies}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

export default CommentItem
