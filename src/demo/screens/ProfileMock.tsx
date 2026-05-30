import { useState } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { ME, STAMPS } from '../mock'
import { toast } from '../toast'
import { Share2, Settings, Zap } from 'lucide-react'

const TABS = ['Stamps', 'Posts', 'Cards'] as const

export default function ProfileMock() {
  const [tab, setTab] = useState<typeof TABS[number]>('Stamps')
  const { scrollY } = useScroll()
  const coverY = useTransform(scrollY, [0, 300], [0, 50])
  const coverScale = useTransform(scrollY, [-200, 0], [1.35, 1])

  const STATS = [
    { label: 'Posts', val: ME.stats.posts },
    { label: 'Connects', val: ME.stats.connections },
    { label: 'Visits', val: ME.stats.visits },
    { label: 'Stamps', val: ME.stats.stamps },
  ]

  return (
    <div className="b-content" style={{ paddingTop: 14 }}>
      {/* HERO */}
      <div style={{ position: 'relative', marginBottom: 60 }}>
        <div style={{ position: 'relative', height: 190, overflow: 'hidden', border: 'var(--b-edge)', boxShadow: 'var(--b-pop)' }}>
          <motion.img src={ME.cover} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '125%', objectFit: 'cover', y: coverY, scale: coverScale }} />
        </div>

        {/* avatar pops out */}
        <div className="b-avatar" style={{ position: 'absolute', left: 12, bottom: -46, width: 100, height: 100, border: 'var(--b-edge-thick)', boxShadow: 'var(--b-pop)' }}>
          <img src={ME.avatar} alt="" />
        </div>

        <div style={{ position: 'absolute', right: 10, bottom: -22, display: 'flex', gap: 8 }}>
          <button className="b-iconbtn" aria-label="Share" onClick={() => toast('Profile link copied')}><Share2 size={16} strokeWidth={2.5} /></button>
          <button className="b-iconbtn" aria-label="Vibe" onClick={() => toast('Set your vibe')}><Zap size={16} strokeWidth={2.5} /></button>
          <button className="b-iconbtn" aria-label="Settings" onClick={() => toast('Settings')}><Settings size={16} strokeWidth={2.5} /></button>
        </div>
      </div>

      {/* identity */}
      <h1 className="b-display" style={{ fontSize: '1.9rem', margin: '0 0 4px', textTransform: 'uppercase' }}>{ME.name}</h1>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
        <span className="b-muted" style={{ fontWeight: 700 }}>@{ME.username}</span>
        <span className="b-tag">~{ME.alias}</span>
        <span className="b-tag blue">CTO</span>
      </div>
      <p style={{ fontSize: '0.92rem', lineHeight: 1.5, marginBottom: 18, fontWeight: 500 }}>{ME.bio}</p>

      {/* stat strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', border: 'var(--b-edge)', boxShadow: 'var(--b-pop)', marginBottom: 22, background: '#fff' }}>
        {STATS.map((s, i) => (
          <div key={s.label} style={{ padding: '12px 4px', textAlign: 'center', borderRight: i < 3 ? 'var(--b-edge)' : 'none', overflow: 'hidden' }}>
            <div className="b-display" style={{ fontSize: '1.4rem' }}>{s.val}</div>
            <div style={{ fontSize: '0.56rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* tabs */}
      <div style={{ display: 'flex', gap: 0, marginBottom: 16, border: 'var(--b-edge)', boxShadow: 'var(--b-pop-sm)' }}>
        {TABS.map((t, i) => (
          <button key={t} onClick={() => setTab(t)} style={{
            flex: 1, minHeight: 44, border: 'none', borderRight: i < 2 ? 'var(--b-edge)' : 'none',
            background: tab === t ? 'var(--ink)' : '#fff', color: tab === t ? '#fff' : 'var(--ink)',
            fontFamily: 'inherit', fontWeight: 800, fontSize: '0.78rem', textTransform: 'uppercase', cursor: 'pointer',
          }}>{t}</button>
        ))}
      </div>

      {tab === 'Stamps' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 14 }}>
          {STAMPS.map(s => (
            <div key={s.id} className="b-stamp">
              <div className="b-stamp-inner">
                <img src={s.img} alt="" />
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 45%, rgba(0,0,0,0.72))' }} />
                <div style={{ position: 'absolute', left: 7, right: 7, bottom: 7, color: '#fff' }}>
                  <div className="b-display" style={{ fontSize: '1.25rem' }}>{s.label}</div>
                  <div style={{ fontSize: '0.55rem', fontWeight: 700, letterSpacing: '0.08em', opacity: 0.85 }}>CROSSOUL · NO. {s.no}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'Posts' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} style={{ aspectRatio: '1', border: 'var(--b-edge)', background: i % 3 === 0 ? 'var(--b-yellow)' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 800 }}>
              #{i + 1}
            </div>
          ))}
        </div>
      )}

      {tab === 'Cards' && (
        <div className="b-card"><div className="b-card-pad" style={{ textAlign: 'center', padding: 26 }}>
          <span className="b-display" style={{ fontSize: '1.6rem' }}>DIGITAL CARD</span>
          <p className="b-muted" style={{ fontSize: '0.85rem', marginTop: 6 }}>QR · alias · vibe</p>
        </div></div>
      )}
    </div>
  )
}
