import React, { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { Search, X, Check, Send, Link2, Loader2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'
import { buildShareUrl } from '../../lib/deepLink'
import { postMessageBody } from '../../lib/postEmbed'

interface Conv {
  id: string
  type: string | null
  name: string | null
  members: { user_id: string; users: { username: string | null; avatar_url: string | null } | null }[]
}

interface Props {
  post: { id: string; excerpt: string }
  onClose: () => void
}

// Forward a post into the user's existing conversations (DMs + groups),
// the way you forward a reel to people you already chat with.
const ForwardSheet: React.FC<Props> = ({ post, onClose }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [convs, setConvs] = useState<Conv[] | null>(null)
  const [q, setQ] = useState('')
  const [sending, setSending] = useState<string | null>(null)
  const [sent, setSent] = useState<Set<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data } = await supabase
        .from('conversations')
        .select('id, type, name, members:conversation_members ( user_id, users:user_id ( username, avatar_url ) )')
        .order('last_message_at', { ascending: false })
      if (!cancelled) setConvs((data as any[] ?? []) as Conv[])
    })()
    return () => { cancelled = true }
  }, [])

  const display = (c: Conv) => {
    if (c.type === 'group') return { name: c.name || 'Group', avatar: null as string | null }
    const other = c.members?.find(m => m.user_id !== user?.id)?.users
    return { name: other?.username || 'Direct chat', avatar: other?.avatar_url ?? null }
  }

  const list = useMemo(() => {
    if (!convs) return []
    const n = q.trim().toLowerCase()
    const withName = convs.map(c => ({ c, d: display(c) }))
    return n ? withName.filter(x => x.d.name.toLowerCase().includes(n)) : withName
  }, [convs, q, user?.id])

  const sendTo = async (c: Conv) => {
    if (!user || sending || sent.has(c.id)) return
    setSending(c.id)
    const { error } = await supabase.from('messages').insert({
      conversation_id: c.id,
      sender_id: user.id,
      content: postMessageBody(post.id, post.excerpt),
    })
    setSending(null)
    if (error) { showToast('Couldn’t send', 'error'); return }
    setSent(prev => new Set(prev).add(c.id))
    showToast(`Sent to ${display(c).name}`, 'success')
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(buildShareUrl('communal', post.id))
      showToast('Link copied', 'success')
    } catch { showToast('Copy failed', 'error') }
  }

  return createPortal(
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <motion.div
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 480, maxHeight: '82vh', background: 'var(--bg-1)',
          borderTopLeftRadius: 'var(--r-xl)', borderTopRightRadius: 'var(--r-xl)',
          border: '1px solid var(--sep-2)', borderBottom: 'none',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}
      >
        {/* grabber + header */}
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 8 }}>
          <span style={{ width: 36, height: 4, borderRadius: 99, background: 'var(--sep)' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px 6px' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-1)' }}>Forward to…</h3>
          <button onClick={onClose} aria-label="Close" style={{ width: 36, height: 36, borderRadius: '50%', border: 'none', background: 'var(--bg-3)', color: 'var(--text-1)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18} /></button>
        </div>

        {/* search + copy link */}
        <div style={{ padding: '6px 16px 10px', display: 'flex', gap: 8 }}>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg-3)', border: '1px solid var(--sep-2)', borderRadius: 999, padding: '8px 12px' }}>
            <Search size={14} strokeWidth={2.2} color="var(--text-3)" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search chats"
              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-1)', fontFamily: 'var(--font)', fontSize: '0.88rem' }} />
          </div>
          <button onClick={copyLink} title="Copy link" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 14px', borderRadius: 999, border: '1px solid var(--sep-2)', background: 'var(--bg-2)', color: 'var(--text-1)', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.8rem', fontWeight: 600 }}>
            <Link2 size={15} strokeWidth={2.2} /> Link
          </button>
        </div>

        {/* list */}
        <div style={{ overflow: 'auto', padding: '0 8px 18px', flex: 1 }}>
          {convs === null ? (
            <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}><Loader2 size={20} className="animate-spin" color="var(--text-3)" /></div>
          ) : list.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-3)', fontSize: '0.85rem' }}>
              {q ? 'No chats match.' : 'No conversations yet. Start a chat first, then forward here.'}
            </div>
          ) : list.map(({ c, d }) => {
            const done = sent.has(c.id)
            const busy = sending === c.id
            return (
              <button key={c.id} onClick={() => sendTo(c)} disabled={done}
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 'var(--r-lg)', background: 'transparent', border: 'none', cursor: done ? 'default' : 'pointer', fontFamily: 'var(--font)', textAlign: 'left' }}>
                <div style={{ width: 44, height: 44, borderRadius: c.type === 'group' ? 'var(--r-sm)' : '50%', overflow: 'hidden', flexShrink: 0, background: d.avatar ? '#000' : 'var(--text-1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg-1)', fontWeight: 800 }}>
                  {d.avatar ? <img src={d.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : d.name.slice(0, 1).toUpperCase()}
                </div>
                <span style={{ flex: 1, minWidth: 0, fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.name}</span>
                <span style={{
                  minWidth: 76, height: 34, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                  fontSize: '0.78rem', fontWeight: 700,
                  background: done ? 'var(--bg-3)' : 'var(--accent)', color: done ? 'var(--text-2)' : 'var(--accent-fg)',
                }}>
                  {busy ? <Loader2 size={14} className="animate-spin" /> : done ? <><Check size={14} strokeWidth={2.6} /> Sent</> : <><Send size={13} strokeWidth={2.4} /> Send</>}
                </span>
              </button>
            )
          })}
        </div>
      </motion.div>
    </div>,
    document.body,
  )
}

export default ForwardSheet
