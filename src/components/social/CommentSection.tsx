import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { Send, User } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import CommentItem from './CommentItem'

interface CommentSectionProps { postId: string; onCountChange?: (n: number) => void }
interface Comment {
  id: string; post_id: string; user_id: string; parent_id: string | null
  content: string; is_anonymous: boolean; alias_name: string | null
  reply_count: number; depth_level: number; created_at: string
  users: { username: string }
}

const CommentSection: React.FC<CommentSectionProps> = ({ postId, onCountChange }) => {
  const { user } = useAuth()
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchTopLevelComments()
    const channel = supabase
      .channel(`comments:${postId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments', filter: `post_id=eq.${postId}` },
        (payload: any) => { if (!payload.new.parent_id) fetchTopLevelComments() })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [postId])

  const fetchTopLevelComments = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('comments').select('*, users ( username )')
      .eq('post_id', postId).is('parent_id', null).order('created_at', { ascending: false })
    if (!error && data) { setComments(data as any[]); onCountChange?.(data.length) }
    setLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !newComment.trim()) return
    setSubmitting(true)
    const { error } = await supabase.from('comments').insert({ post_id: postId, user_id: user.id, content: newComment.trim(), is_anonymous: false })
    if (!error) { setNewComment(''); fetchTopLevelComments() }
    setSubmitting(false)
  }

  return (
    <div style={{ paddingTop: '1rem' }}>
      {/* Input */}
      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.625rem', marginBottom: '1.25rem', alignItems: 'center' }}>
        <div style={{ width: 28, height: 28, borderRadius: 'var(--r-pill)', background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <User size={14} strokeWidth={2} color="var(--text-3)" />
        </div>
        <div style={{ flex: 1, position: 'relative' }}>
          <input
            placeholder="Add a comment…"
            value={newComment}
            onChange={e => setNewComment(e.target.value)}
            style={{
              width: '100%', padding: '0.6rem 2.75rem 0.6rem 0.875rem',
              borderRadius: 'var(--r-pill)', border: '1px solid var(--sep-2)',
              background: 'var(--bg-3)', color: 'var(--text-1)',
              outline: 'none', fontSize: '0.875rem',
              fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
              transition: 'border-color var(--t-fast)',
            }}
            onFocus={e => e.target.style.borderColor = 'var(--sep)'}
            onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
          />
          <button
            type="submit"
            disabled={submitting || !newComment.trim()}
            style={{
              position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
              background: newComment.trim() ? 'var(--accent)' : 'var(--bg-4)',
              color: newComment.trim() ? 'var(--accent-fg)' : 'var(--text-3)',
              border: 'none', borderRadius: 'var(--r-pill)',
              width: 26, height: 26,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: (submitting || !newComment.trim()) ? 'default' : 'pointer',
              transition: 'background var(--t-fast)',
            }}
          >
            <Send size={12} strokeWidth={2} />
          </button>
        </div>
      </form>

      {/* Comments */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-3)', fontSize: '0.82rem' }}>
          Loading…
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {comments.map(comment => (
            <CommentItem key={comment.id} comment={comment} onReplyCreated={fetchTopLevelComments} />
          ))}
          {comments.length === 0 && (
            <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-3)', fontSize: '0.85rem' }}>
              No comments yet.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default CommentSection
