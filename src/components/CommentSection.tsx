import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import CommentItem from './CommentItem'

interface CommentSectionProps {
  postId: string
}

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

const CommentSection: React.FC<CommentSectionProps> = ({ postId }) => {
  const { user } = useAuth()
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchTopLevelComments()
    
    // Real-time subscription for new top-level comments
    const channel = supabase
      .channel(`comments:${postId}`)
      .on('postgres_changes', 
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'comments',
          filter: `post_id=eq.${postId}`
        }, 
        (payload) => {
          if (!payload.new.parent_id) {
            fetchTopLevelComments()
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [postId])

  const fetchTopLevelComments = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('comments')
      .select(`
        *,
        users (
          username
        )
      `)
      .eq('post_id', postId)
      .is('parent_id', null)
      .order('created_at', { ascending: false })

    if (!error && data) {
      setComments(data as any[])
    }
    setLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !newComment.trim()) return

    setSubmitting(true)
    const { error } = await supabase
      .from('comments')
      .insert({
        post_id: postId,
        user_id: user.id,
        content: newComment.trim(),
        is_anonymous: false
      })

    if (!error) {
      setNewComment('')
      fetchTopLevelComments()
    }
    setSubmitting(false)
  }

  return (
    <div style={{ padding: '1rem 0' }}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ 
          width: '36px', 
          height: '36px', 
          borderRadius: '50%', 
          background: '#f6f7f8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#878a8c',
          flexShrink: 0
        }}>
          <User size={20} />
        </div>
        <div style={{ flex: 1, position: 'relative' }}>
          <input
            placeholder="Add a comment..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            style={{
              width: '100%',
              padding: '0.8rem 3rem 0.8rem 1rem',
              borderRadius: '24px',
              border: '1px solid #edeff1',
              background: '#f6f7f8',
              outline: 'none',
              fontSize: '0.95rem'
            }}
          />
          <button
            type="submit"
            disabled={submitting || !newComment.trim()}
            style={{
              position: 'absolute',
              right: '8px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'var(--kindred-purple)',
              color: 'white',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: submitting ? 'default' : 'pointer',
              opacity: (submitting || !newComment.trim()) ? 0.6 : 1
            }}
          >
            <Send size={16} />
          </button>
        </div>
      </form>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '1rem', color: '#878a8c', fontSize: '0.9rem' }}>
          Loading resonance...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {comments.map((comment) => (
            <CommentItem 
              key={comment.id} 
              comment={comment} 
              onReplyCreated={fetchTopLevelComments} // Refresh top-level counts
            />
          ))}
          
          {comments.length === 0 && (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#878a8c', fontSize: '0.9rem' }}>
              No comments yet. Start the conversation.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default CommentSection
