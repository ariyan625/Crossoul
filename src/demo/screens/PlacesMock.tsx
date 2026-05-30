import { useState } from 'react'
import { CAFES } from '../mock'
import { toast } from '../toast'
import { Star, MapPin, ArrowLeft, Search, Navigation, Clock } from 'lucide-react'

const FILTERS = ['Near me', 'Open now', 'Wifi', 'Quiet', 'Top rated']

export default function PlacesMock() {
  const [open, setOpen] = useState<string | null>(null)
  const [active, setActive] = useState<string[]>(['Near me'])
  const cafe = CAFES.find(c => c.id === open)
  if (cafe) return <CafeDetail cafe={cafe} onBack={() => setOpen(null)} />

  const toggle = (f: string) => setActive(a => a.includes(f) ? a.filter(x => x !== f) : [...a, f])

  return (
    <div className="b-content">
      {/* search bar */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button onClick={() => toast('Search cafes')} style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, border: 'var(--b-edge)', background: '#fff', padding: '11px 12px', boxShadow: 'var(--b-pop-sm)', cursor: 'pointer', fontFamily: 'inherit' }}>
          <Search size={16} strokeWidth={2.5} />
          <span style={{ color: '#777', fontWeight: 600, fontSize: '0.86rem' }}>Search cafes…</span>
        </button>
        <button className="b-iconbtn solid" onClick={() => toast('Finding near you')} style={{ width: 46, height: 46, boxShadow: 'var(--b-pop-sm)' }}><Navigation size={18} strokeWidth={2.5} /></button>
      </div>

      {/* filter chips */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {FILTERS.map(f => (
          <button key={f} onClick={() => toggle(f)} className={`b-tag ${active.includes(f) ? 'blue' : ''}`} style={{ padding: '7px 11px', cursor: 'pointer', fontFamily: 'inherit' }}>{f}</button>
        ))}
      </div>

      {CAFES.map(c => (
        <button key={c.id} className="b-card" onClick={() => setOpen(c.id)} style={{ display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer', padding: 0 }}>
          <div style={{ position: 'relative', height: 140, overflow: 'hidden', borderBottom: 'var(--b-edge)' }}>
            <img src={c.cover} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <span className="b-tag yellow" style={{ position: 'absolute', top: 8, right: 8, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Star size={11} strokeWidth={3} fill="#050505" /> {c.rating}
            </span>
          </div>
          <div className="b-card-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <strong style={{ fontWeight: 800, fontSize: '1.05rem' }}>{c.name}</strong>
              <span style={{ fontWeight: 800 }}>{c.price}</span>
            </div>
            <div className="b-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', margin: '2px 0 8px' }}>
              <MapPin size={12} strokeWidth={2.5} /> {c.area} · {c.reviews} reviews
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {c.tags.map(t => <span key={t} className="b-tag">{t}</span>)}
            </div>
          </div>
        </button>
      ))}
    </div>
  )
}

function CafeDetail({ cafe, onBack }: { cafe: typeof CAFES[number]; onBack: () => void }) {
  return (
    <div className="b-content" style={{ paddingTop: 0 }}>
      <div style={{ position: 'relative', height: 220, overflow: 'hidden', border: 'var(--b-edge)', boxShadow: 'var(--b-pop)', margin: '14px 0' }}>
        <img src={cafe.cover} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <button className="b-iconbtn" onClick={onBack} style={{ position: 'absolute', top: 10, left: 10 }}><ArrowLeft size={18} strokeWidth={2.5} /></button>
      </div>

      <h1 className="b-display" style={{ fontSize: '1.8rem', textTransform: 'uppercase', margin: '0 0 6px' }}>{cafe.name}</h1>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <span className="b-tag yellow" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Star size={11} strokeWidth={3} fill="#050505" /> {cafe.rating}</span>
        <span className="b-muted" style={{ fontSize: '0.8rem' }}>{cafe.reviews} reviews · {cafe.price}</span>
      </div>
      <div className="b-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem', marginBottom: 16 }}>
        <MapPin size={14} strokeWidth={2.5} /> {cafe.area}
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 }}>
        {cafe.tags.map(t => <span key={t} className="b-tag">{t}</span>)}
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
        <button className="b-btn blue" style={{ flex: 1 }} onClick={() => toast('Reservation requested')}><Clock size={16} strokeWidth={2.5} /> RESERVE</button>
        <button className="b-btn ghost" style={{ flex: 1 }} onClick={() => toast('Opening maps')}><Navigation size={16} strokeWidth={2.5} /> DIRECTIONS</button>
      </div>

      <div className="b-section-label">Map</div>
      <div className="b-card" style={{ height: 150, background: 'repeating-linear-gradient(45deg, #E5E5DA 0 12px, #fff 12px 24px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span className="b-tag blue" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MapPin size={12} strokeWidth={3} /> {cafe.name}</span>
      </div>
    </div>
  )
}
