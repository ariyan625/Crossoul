import { useState } from 'react'
import { POSTS } from '../mock'
import { toast } from '../toast'
import { Heart, MessageCircle, Share2, Plus, Shield, X } from 'lucide-react'

type Post = typeof POSTS[number] & { liked?: boolean }

export default function FeedMock() {
  const [posts, setPosts] = useState<Post[]>(POSTS as Post[])
  const [compose, setCompose] = useState(false)
  const [likes, setLikes] = useState<Record<string, boolean>>({})

  const toggleLike = (id: string, base: number) => {
    setLikes(l => ({ ...l, [id]: !l[id] }))
    return base
  }

  const addPost = (text: string) => {
    setPosts(p => [{ id: 'new' + Date.now(), name: 'Aditya', user: 'aditya', avatar: 'https://i.pravatar.cc/100?img=12', time: 'now', text, likes: 0, comments: 0 } as Post, ...p])
    setCompose(false); toast('Posted')
  }

  return (
    <div className="b-content">
      <div className="b-stripe" style={{ marginBottom: 16 }} />

      {posts.map(p => {
        const liked = !!likes[p.id]
        return (
          <article key={p.id} className="b-card">
            <div className="b-card-pad">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <div className="b-avatar" style={{ width: 40, height: 40 }}>
                  {p.anon ? <Shield size={18} /> : <img src={p.avatar} alt="" />}
                </div>
                <div style={{ flex: 1 }}>
                  <strong style={{ fontWeight: 800, fontSize: '0.92rem' }}>{p.name}</strong>
                  <div className="b-muted" style={{ fontSize: '0.72rem' }}>@{p.user} · {p.time}</div>
                </div>
                {p.tag && <span className={`b-tag ${p.tag === 'CONFESSION' ? 'red' : 'blue'}`}>{p.tag}</span>}
              </div>

              <p style={{ fontSize: '0.96rem', lineHeight: 1.5, marginBottom: 12, fontWeight: 500 }}>{p.text}</p>

              {p.media && <img src={p.media} alt="" style={{ width: '100%', display: 'block', marginBottom: 12, border: 'var(--b-edge)' }} />}

              {p.poll && <Poll poll={p.poll} />}

              <div style={{ display: 'flex', gap: 16, fontSize: '0.8rem', fontWeight: 800 }}>
                <button onClick={() => toggleLike(p.id, p.likes)} style={btn(liked)}>
                  <Heart size={16} strokeWidth={2.5} fill={liked ? '#FF4438' : 'none'} color={liked ? '#FF4438' : 'currentColor'} /> {p.likes + (liked ? 1 : 0)}
                </button>
                <button onClick={() => toast('Comments')} style={btn(false)}><MessageCircle size={16} strokeWidth={2.5} /> {p.comments}</button>
                <button onClick={() => toast('Shared')} style={btn(false)}><Share2 size={16} strokeWidth={2.5} /></button>
              </div>
            </div>
          </article>
        )
      })}

      <button className="b-iconbtn solid" onClick={() => setCompose(true)} style={{ position: 'fixed', right: 'max(16px, calc(50% - 240px + 16px))', bottom: 84, width: 58, height: 58, zIndex: 35, boxShadow: 'var(--b-pop)' }} aria-label="New post">
        <Plus size={26} strokeWidth={3} />
      </button>

      {compose && <Compose onClose={() => setCompose(false)} onPost={addPost} />}
    </div>
  )
}

function Poll({ poll }: { poll: { t: string; v: number }[] }) {
  const [voted, setVoted] = useState<number | null>(null)
  const total = poll.reduce((a, o) => a + o.v, 0) + (voted !== null ? 1 : 0)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
      {poll.map((opt, i) => {
        const v = opt.v + (voted === i ? 1 : 0)
        const pct = Math.round((v / total) * 100)
        return (
          <button key={i} onClick={() => setVoted(i)} style={{ position: 'relative', overflow: 'hidden', border: 'var(--b-edge)', padding: '9px 12px', fontSize: '0.84rem', fontWeight: 700, background: '#fff', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}>
            <div style={{ position: 'absolute', inset: 0, width: `${pct}%`, background: voted === i ? 'var(--b-blue)' : 'var(--b-yellow)', opacity: voted === i ? 0.3 : 1 }} />
            <span style={{ position: 'relative', display: 'flex', justifyContent: 'space-between' }}>
              <span>{opt.t}</span><span>{pct}%</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Compose({ onClose, onPost }: { onClose: () => void; onPost: (t: string) => void }) {
  const [text, setText] = useState('')
  return (
    <div className="b-sheet-scrim" onClick={onClose}>
      <div className="b-sheet" onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="b-display" style={{ fontSize: '1.5rem' }}>NEW POST</span>
          <button className="b-iconbtn" onClick={onClose}><X size={18} strokeWidth={2.5} /></button>
        </div>
        <textarea autoFocus value={text} onChange={e => setText(e.target.value)} rows={4}
          placeholder="Share a thought…"
          style={{ width: '100%', border: 'var(--b-edge)', background: '#fff', padding: 12, fontSize: '0.95rem', fontFamily: 'inherit', resize: 'none', outline: 'none', marginBottom: 14, boxSizing: 'border-box' }} />
        <button className="b-btn blue" style={{ width: '100%' }} onClick={() => text.trim() && onPost(text.trim())}>POST IT</button>
      </div>
    </div>
  )
}

const btn = (active: boolean): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: 5, background: 'none', border: 'none',
  cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800, fontSize: '0.8rem',
  color: active ? '#FF4438' : 'var(--ink)', padding: 0,
})
