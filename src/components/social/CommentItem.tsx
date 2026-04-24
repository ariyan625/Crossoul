import React, { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { Shield, User, ChevronDown, ChevronUp } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

interface Comment {
  id: string; post_id: string; user_id: string; parent_id: string | null
  content: string; is_anonymous: boolean; alias_name: string | null
  reply_count: number; depth_level: number; created_at: string
  users: { username: string }
}

const CommentItem: React.FC<{ comment: Comment; onReplyCreated: () => void }> = ({ comment, onReplyCreated }) => {
  const { user } = useAuth()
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
      .from('comments').select('*, users ( username )')
      .eq('parent_id', comment.id).order('created_at', { ascending: true })
    if (!error && data) setReplies(data as any[])
    setLoadingReplies(false)
  }

  const handleToggleReplies = () => {
    if (!showReplies && replies.length === 0) fetchReplies()
    setShowReplies(v => !v)
  }

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !replyContent.trim()) return
    setIsSubmitting(true)
    const { error } = await supabase.from('comments').insert({
      post_id: comment.post_id, user_id: user.id,
      parent_id: comment.id, content: replyContent.trim(), is_anonymous: false,
    })
    if (!error) {
      setReplyContent(''); setIsReplying(false)
      fetchReplies()
      if (!showReplies) setShowReplies(true)
      onReplyCreated()
    }
    setIsSubmitting(false)
  }

  return (
    <div style={{
      marginTop: '0.875rem',
      paddingLeft: comment.depth_level > 0 ? '1.25rem' : 0,
      borderLeft: comment.depth_level > 0 ? '1px solid var(--sep-2)' : 'none',
    }}>
      <div style={{ display: 'flex', gap: '0.625rem' }}>
        {/* Avatar */}
        <div style={{
          width: 26, height: 26, borderRadius: 'var(--r-pill)',
          background: 'var(--bg-3)', flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {comment.is_anonymous
            ? <Shield size={12} strokeWidth={2} color="var(--text-3)" />
            : <User size={12} strokeWidth={2} color="var(--text-3)" />}
        </div>

        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginBottom: '0.2rem' }}>
            <span style={{ fontWeight: '600', fontSize: '0.82rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>
              {comment.is_anonymous ? comment.alias_name : comment.users?.username}
            </span>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-3)' }}>
              {new Date(comment.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          </div>

          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-1)', lineHeight: '1.55', fontWeight: '400' }}>
            {comment.content}
          </p>

          {/* Reply + toggle row */}
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.4rem', alignItems: 'center' }}>
            <button
              onClick={() => setIsReplying(v => !v)}
              style={{ background: 'none', border: 'none', padding: 0, color: 'var(--text-3)', fontSize: '0.75rem', fontWeight: '500', cursor: 'pointer', fontFamily: 'var(--font)', transition: 'color var(--t-fast)' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-3)'}
            >
              Reply
            </button>
            {comment.reply_count > 0 && (
              <button
                onClick={handleToggleReplies}
                style={{
                  background: 'none', border: 'none', padding: 0,
                  color: 'var(--text-3)', fontSize: '0.75rem', fontWeight: '500',
                  cursor: 'pointer', fontFamily: 'var(--font)',
                  display: 'flex', alignItems: 'center', gap: '0.2rem',
                  transition: 'color var(--t-fast)',
                }}
                onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
                onMouseLeave={e => e.currentTarget.style.color = 'var(--text-3)'}
              >
                {showReplies ? <ChevronUp size={12} strokeWidth={2} /> : <ChevronDown size={12} strokeWidth={2} />}
                {showReplies ? 'Hide' : `${comment.reply_count} ${comment.reply_count === 1 ? 'reply' : 'replies'}`}
              </button>
            )}
          </div>

          {/* Reply input */}
          <AnimatePresence>
            {isReplying && (
              <motion.form
                initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                onSubmit={handleReply}
                style={{ marginTop: '0.625rem', display: 'flex', gap: '0.4rem' }}
              >
                <input
                  autoFocus placeholder="Reply…" value={replyContent}
                  onChange={e => setReplyContent(e.target.value)}
                  style={{
                    flex: 1, padding: '0.5rem 0.75rem', borderRadius: 'var(--r-pill)',
                    border: '1px solid var(--sep-2)', background: 'var(--bg-3)',
                    color: 'var(--text-1)', fontSize: '0.82rem',
                    fontFamily: 'var(--font)', outline: 'none',
                    transition: 'border-color var(--t-fast)',
                  }}
                  onFocus={e => e.target.style.borderColor = 'var(--sep)'}
                  onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
                />
                <button
                  disabled={isSubmitting || !replyContent.trim()}
                  style={{
                    background: replyContent.trim() ? 'var(--accent)' : 'var(--bg-4)',
                    color: replyContent.trim() ? 'var(--accent-fg)' : 'var(--text-3)',
                    border: 'none', borderRadius: 'var(--r-pill)',
                    padding: '0.5rem 0.875rem', cursor: 'pointer',
                    fontSize: '0.78rem', fontWeight: '600', fontFamily: 'var(--font)',
                    transition: 'background var(--t-fast)',
                  }}
                >
                  {isSubmitting ? '…' : 'Reply'}
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Nested replies */}
          <AnimatePresence>
            {showReplies && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
                {loadingReplies && <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginTop: '0.5rem' }}>Loading…</div>}
                {replies.map(reply => <CommentItem key={reply.id} comment={reply} onReplyCreated={fetchReplies} />)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

export default CommentItem
