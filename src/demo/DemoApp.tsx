import { useEffect, useState } from 'react'
import { Globe, Lock, Coffee, MessageSquare, User, Menu, Search, Bell, X, Compass, Briefcase } from 'lucide-react'
import FeedMock from './screens/FeedMock'
import ProfileMock from './screens/ProfileMock'
import ChatsMock from './screens/ChatsMock'
import CirclesMock from './screens/CirclesMock'
import PlacesMock from './screens/PlacesMock'
import NotificationsMock from './screens/NotificationsMock'
import { onToast, toast } from './toast'
import { CONNECTIONS, CAFES } from './mock'

type Tab = 'feed' | 'circles' | 'places' | 'chats' | 'profile'

const TABS: { id: Tab; label: string; icon: typeof Globe }[] = [
  { id: 'feed', label: 'Feed', icon: Globe },
  { id: 'circles', label: 'Circles', icon: Lock },
  { id: 'places', label: 'Places', icon: Coffee },
  { id: 'chats', label: 'Chats', icon: MessageSquare },
  { id: 'profile', label: 'Profile', icon: User },
]

export default function DemoApp() {
  const [tab, setTab] = useState<Tab>('feed')
  const [menu, setMenu] = useState(false)
  const [notifs, setNotifs] = useState(false)
  const [search, setSearch] = useState(false)
  const [lite, setLite] = useState(false)

  useEffect(() => { document.documentElement.dataset.vibe = 'brutal' }, [])

  const TITLE: Record<Tab, string> = {
    feed: 'CROSSOUL', circles: 'CIRCLES', places: 'PLACES', chats: 'CHATS', profile: 'PROFILE',
  }

  return (
    <div className={`b-app${lite ? ' b-lite' : ''}`}>
      <header className="b-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="b-iconbtn" onClick={() => setMenu(true)} aria-label="Menu"><Menu size={18} strokeWidth={2.5} /></button>
          <span className="b-logo">{TITLE[tab]}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div className="b-toggle" style={{ marginRight: 4 }}>
            <button className={lite ? '' : 'on'} onClick={() => setLite(false)}>Loud</button>
            <button className={lite ? 'on' : ''} onClick={() => setLite(true)}>Lite</button>
          </div>
          <button className="b-iconbtn" onClick={() => setSearch(true)} aria-label="Search"><Search size={17} strokeWidth={2.5} /></button>
          <button className="b-iconbtn" onClick={() => setNotifs(true)} aria-label="Notifications"><Bell size={17} strokeWidth={2.5} /></button>
        </div>
      </header>

      {tab === 'feed' && <FeedMock />}
      {tab === 'circles' && <CirclesMock />}
      {tab === 'places' && <PlacesMock />}
      {tab === 'chats' && <ChatsMock />}
      {tab === 'profile' && <ProfileMock />}

      <nav className="b-tabbar">
        {TABS.map(t => {
          const Icon = t.icon
          return (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              <Icon size={20} strokeWidth={tab === t.id ? 2.6 : 2} />
              {t.label}
            </button>
          )
        })}
      </nav>

      {menu && <FeedSheet onClose={() => setMenu(false)} go={(t) => { setTab(t); setMenu(false) }} />}
      {notifs && <NotificationsMock onClose={() => setNotifs(false)} />}
      {search && <SearchOverlay onClose={() => setSearch(false)} />}
      <Toaster />
    </div>
  )
}

function Toaster() {
  const [msgs, setMsgs] = useState<{ id: number; msg: string }[]>([])
  useEffect(() => onToast((msg) => {
    const id = Date.now() + Math.random()
    setMsgs(m => [...m, { id, msg }])
    setTimeout(() => setMsgs(m => m.filter(x => x.id !== id)), 1800)
  }), [])
  if (!msgs.length) return null
  return <div className="b-toast-wrap">{msgs.map(m => <div key={m.id} className="b-toast">{m.msg}</div>)}</div>
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('')
  const people = CONNECTIONS.filter(c => (c.name + c.user).toLowerCase().includes(q.toLowerCase()))
  const cafes = CAFES.filter(c => c.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="b-sheet-scrim" style={{ alignItems: 'flex-start' }} onClick={onClose}>
      <div className="b-sheet" onClick={e => e.stopPropagation()} style={{ borderTop: 'none', minHeight: '100%' }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <input autoFocus className="b-input" placeholder="Search people, cafes…" value={q} onChange={e => setQ(e.target.value)} />
          <button className="b-iconbtn" onClick={onClose}><X size={18} strokeWidth={2.5} /></button>
        </div>
        {(q ? people : CONNECTIONS).length > 0 && <div className="b-section-label">People</div>}
        {(q ? people : CONNECTIONS).map(p => (
          <button key={p.id} className="b-row" onClick={() => { toast(`Open @${p.user}`); onClose() }}>
            <div className="b-avatar" style={{ width: 40, height: 40 }}><img src={p.avatar} alt="" /></div>
            <div><strong style={{ fontWeight: 800 }}>{p.name}</strong><div className="b-muted" style={{ fontSize: '0.75rem' }}>@{p.user}</div></div>
          </button>
        ))}
        {(q ? cafes : CAFES).length > 0 && <div className="b-section-label" style={{ marginTop: 10 }}>Cafes</div>}
        {(q ? cafes : CAFES).map(c => (
          <button key={c.id} className="b-row" onClick={() => { toast(`Open ${c.name}`); onClose() }}>
            <div className="b-avatar" style={{ width: 40, height: 40 }}><img src={c.cover} alt="" /></div>
            <div><strong style={{ fontWeight: 800 }}>{c.name}</strong><div className="b-muted" style={{ fontSize: '0.75rem' }}>{c.area}</div></div>
          </button>
        ))}
        {q && people.length === 0 && cafes.length === 0 && (
          <div className="b-muted" style={{ textAlign: 'center', padding: 30, fontWeight: 700 }}>No matches for "{q}"</div>
        )}
      </div>
    </div>
  )
}

function FeedSheet({ onClose, go }: { onClose: () => void; go: (t: Tab) => void }) {
  const modes = [
    { name: 'Whisper', desc: 'Close circle only', tag: 'red' },
    { name: 'Pulse', desc: 'Your campus rhythm', tag: 'blue', active: true },
    { name: 'Global', desc: 'See everything', tag: 'yellow' },
    { name: 'Learning Curve', desc: 'Study groups · soon', tag: 'pink', soon: true },
  ]
  return (
    <div className="b-sheet-scrim" onClick={onClose}>
      <div className="b-sheet" onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="b-display" style={{ fontSize: '1.5rem' }}>SWITCH FEED</span>
          <button className="b-iconbtn" onClick={onClose}><X size={18} strokeWidth={2.5} /></button>
        </div>

        <div className="b-section-label">Feed Mode</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
          {modes.map(m => (
            <button key={m.name} className="b-card" onClick={() => { m.soon ? toast(`${m.name} coming soon`) : (toast(`${m.name} feed`), onClose()) }}
              style={{ marginBottom: 0, display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer', padding: 0 }}>
              <div className="b-card-pad" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className={`b-tag ${m.tag}`}>{m.name[0]}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontWeight: 800 }}>{m.name}</strong>
                    {m.active && <span className="b-tag blue">Active</span>}
                    {m.soon && <span className="b-tag pink">Soon</span>}
                  </div>
                  <span className="b-muted" style={{ fontSize: '0.78rem' }}>{m.desc}</span>
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="b-section-label">More</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="b-btn ghost" onClick={() => go('places')}><Compass size={15} /> Discover</button>
          <button className="b-btn ghost" onClick={() => go('chats')}><MessageSquare size={15} /> Chats</button>
          <button className="b-btn ghost" onClick={() => go('profile')}><User size={15} /> Profile</button>
          <button className="b-btn ghost" onClick={() => toast('Cafe dashboard')}><Briefcase size={15} /> Cafe Dashboard</button>
        </div>
      </div>
    </div>
  )
}
