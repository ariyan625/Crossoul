import { useState } from 'react'
import { NOTIFS } from '../mock'
import { toast } from '../toast'
import { Heart, UserPlus, AtSign, Coffee, BarChart2, X } from 'lucide-react'

const ICON: Record<string, { el: React.ReactNode; bg: string }> = {
  like: { el: <Heart size={16} strokeWidth={2.5} />, bg: '#FF5CA8' },
  connect: { el: <UserPlus size={16} strokeWidth={2.5} />, bg: '#2B4FFF' },
  mention: { el: <AtSign size={16} strokeWidth={2.5} />, bg: '#FFE600' },
  cafe: { el: <Coffee size={16} strokeWidth={2.5} />, bg: '#16A34A' },
  poll: { el: <BarChart2 size={16} strokeWidth={2.5} />, bg: '#FFE600' },
}

export default function NotificationsMock({ onClose }: { onClose: () => void }) {
  const [accepted, setAccepted] = useState<string[]>([])
  return (
    <div className="b-sheet-scrim" style={{ alignItems: 'flex-start' }} onClick={onClose}>
      <div className="b-sheet" onClick={e => e.stopPropagation()} style={{ marginTop: 0, borderTop: 'none', minHeight: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <span className="b-display" style={{ fontSize: '1.6rem' }}>ALERTS</span>
          <button className="b-iconbtn" onClick={onClose}><X size={18} strokeWidth={2.5} /></button>
        </div>

        <div className="b-section-label">Today</div>
        {NOTIFS.map(n => {
          const ic = ICON[n.type]
          const yellowFg = ic.bg === '#FFE600'
          return (
            <div key={n.id} className="b-row" style={{ cursor: 'default' }}>
              <div style={{ width: 40, height: 40, border: 'var(--b-edge)', background: ic.bg, color: yellowFg ? '#050505' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {ic.el}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '0.88rem' }}><strong style={{ fontWeight: 800 }}>{n.name}</strong> {n.text}</div>
                <span className="b-muted" style={{ fontSize: '0.7rem' }}>{n.time}</span>
              </div>
              {n.type === 'connect' && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {accepted.includes(n.id)
                    ? <span className="b-tag green">ADDED</span>
                    : <button className="b-btn blue" style={{ minHeight: 34, padding: '0 10px', fontSize: '0.68rem' }} onClick={() => { setAccepted(a => [...a, n.id]); toast(`Connected with ${n.name}`) }}>ACCEPT</button>}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
