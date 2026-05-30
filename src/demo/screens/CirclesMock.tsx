import { CIRCLES } from '../mock'
import { toast } from '../toast'
import { Lock, Users, Plus } from 'lucide-react'

export default function CirclesMock() {
  return (
    <div className="b-content">
      <div className="b-stripe" style={{ marginBottom: 16 }} />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <span className="b-display" style={{ fontSize: '1.5rem' }}>YOUR CIRCLES</span>
        <button className="b-btn yellow" style={{ minHeight: 40, padding: '0 12px' }} onClick={() => toast('Create circle')}><Plus size={16} strokeWidth={3} /> NEW</button>
      </div>

      {CIRCLES.map(c => (
        <div key={c.id} className="b-card">
          <div style={{ height: 10, background: c.color, borderBottom: 'var(--b-edge)' }} />
          <div className="b-card-pad" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 48, height: 48, border: 'var(--b-edge)', background: c.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={20} strokeWidth={2.5} color={c.color === '#FFE600' ? '#050505' : '#fff'} />
            </div>
            <div style={{ flex: 1 }}>
              <strong style={{ fontWeight: 800, fontSize: '1rem' }}>{c.name}</strong>
              <div className="b-muted" style={{ fontSize: '0.8rem' }}>{c.desc}</div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', fontWeight: 700, marginTop: 4 }}>
                <Users size={13} strokeWidth={2.5} /> {c.members} members
              </div>
            </div>
            <button className="b-btn ghost" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => toast(`Open ${c.name}`)}>OPEN</button>
          </div>
        </div>
      ))}
    </div>
  )
}
