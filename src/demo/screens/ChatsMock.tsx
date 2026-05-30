import { useState, useRef, useEffect } from 'react'
import { CONVERSATIONS, CHATS } from '../mock'
import { EMOJIS } from '../toast'
import { ArrowLeft, Send, Paperclip, Smile } from 'lucide-react'

type Msg = { id: string; mine: boolean; text?: string; stamp?: any; time: string }

export default function ChatsMock() {
  const [open, setOpen] = useState<string | null>(null)
  const conv = CONVERSATIONS.find(c => c.id === open)
  if (conv) return <Thread conv={conv} onBack={() => setOpen(null)} />

  return (
    <div className="b-content">
      <div className="b-section-label">Inbox</div>
      {CONVERSATIONS.map(c => (
        <button key={c.id} className="b-row" onClick={() => setOpen(c.id)}>
          <div className="b-avatar" style={{ width: 48, height: 48 }}><img src={c.avatar} alt="" /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <strong style={{ fontWeight: 800 }}>{c.name}</strong>
              <span className="b-muted" style={{ fontSize: '0.7rem' }}>{c.time}</span>
            </div>
            <div className="b-muted" style={{ fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.last}</div>
          </div>
          {c.unread > 0 && <span className="b-tag blue" style={{ minWidth: 22, textAlign: 'center' }}>{c.unread}</span>}
        </button>
      ))}
    </div>
  )
}

function Thread({ conv, onBack }: { conv: typeof CONVERSATIONS[number]; onBack: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>(CHATS as Msg[])
  const [draft, setDraft] = useState('')
  const [emoji, setEmoji] = useState(false)
  const [burst, setBurst] = useState<string[]>([])
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs])

  const send = () => {
    const t = draft.trim()
    if (!t) return
    setMsgs(m => [...m, { id: 'x' + Date.now(), mine: true, text: t, time: 'now' }])
    setDraft(''); setEmoji(false)
    // emoji-only message → fire a little particle burst (like the real app)
    const onlyEmoji = /^\p{Extended_Pictographic}+$/u.test(t)
    if (onlyEmoji) fireBurst(t)
  }

  const fireBurst = (e: string) => {
    const id = Date.now()
    setBurst(b => [...b, ...Array.from({ length: 10 }, (_, i) => `${id}-${i}-${e}`)])
    setTimeout(() => setBurst([]), 1400)
  }

  const addEmoji = (e: string) => setDraft(d => d + e)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(var(--vh, 1vh) * 100 - 56px - 70px)', position: 'relative' }}>
      <div className="b-thread-head" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderBottom: 'var(--b-edge)', background: 'var(--paper)' }}>
        <button className="b-iconbtn" onClick={onBack}><ArrowLeft size={18} strokeWidth={2.5} /></button>
        <div className="b-avatar" style={{ width: 36, height: 36 }}><img src={conv.avatar} alt="" /></div>
        <strong style={{ fontWeight: 800, flex: 1 }}>{conv.name}</strong>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {msgs.map(m => (
          <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: m.mine ? 'flex-end' : 'flex-start' }}>
            {m.stamp ? (
              <div className="b-stamp" style={{ width: 150 }}>
                <div className="b-stamp-inner">
                  <img src={m.stamp.img} alt="" />
                  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 45%, rgba(0,0,0,0.72))' }} />
                  <div style={{ position: 'absolute', left: 6, right: 6, bottom: 6, color: '#fff' }}>
                    <div className="b-display" style={{ fontSize: '1.1rem' }}>{m.stamp.label}</div>
                    <div style={{ fontSize: '0.5rem', fontWeight: 700, letterSpacing: '0.08em', opacity: 0.85 }}>CROSSOUL · NO. {m.stamp.no}</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className={`b-bubble ${m.mine ? 'out' : 'in'}`}>{m.text}</div>
            )}
            <span className="b-muted" style={{ fontSize: '0.62rem', marginTop: 3 }}>{m.time}</span>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* emoji popover */}
      {emoji && (
        <div className="b-emoji-pop">
          {EMOJIS.map(e => <button key={e} onClick={() => addEmoji(e)}>{e}</button>)}
        </div>
      )}

      <div className="b-thread-foot" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 12, borderTop: 'var(--b-edge)', background: 'var(--paper)' }}>
        <button className={`b-iconbtn${emoji ? ' solid' : ''}`} onClick={() => setEmoji(v => !v)}><Smile size={17} strokeWidth={2.5} /></button>
        <input className="b-input" placeholder="Message…" value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') send() }} />
        <button className="b-iconbtn"><Paperclip size={17} strokeWidth={2.5} /></button>
        <button className="b-iconbtn solid" onClick={send}><Send size={17} strokeWidth={2.5} /></button>
      </div>

      {/* emoji-only burst */}
      {burst.length > 0 && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 50 }}>
          {burst.map((b, i) => {
            const e = b.split('-')[2]
            return <span key={b} style={{ position: 'absolute', left: `${8 + (i * 9) % 84}%`, bottom: 60, fontSize: '2rem', animation: 'b-rise 1.4s ease forwards', animationDelay: `${(i % 5) * 0.06}s` }}>{e}</span>
          })}
        </div>
      )}
    </div>
  )
}
