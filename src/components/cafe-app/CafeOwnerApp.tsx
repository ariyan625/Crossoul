import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { BookOpen, CalendarCheck, Image as ImageIcon, LayoutDashboard, ArrowLeftRight, Coffee, Loader2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import MenuTab from './MenuTab'
import ReservationsTab from './ReservationsTab'
import PhotosTab, { type OwnedCafe } from './PhotosTab'

const BusinessDashboard = lazy(() => import('../business/BusinessDashboard'))

type Tab = 'menu' | 'reservations' | 'photos' | 'dashboard'
const TABS: { id: Tab; label: string; icon: typeof BookOpen }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'menu', label: 'Menu', icon: BookOpen },
  { id: 'reservations', label: 'Bookings', icon: CalendarCheck },
  { id: 'photos', label: 'Photos', icon: ImageIcon },
]

const CafeOwnerApp: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const { user } = useAuth()
  const [cafe, setCafe] = useState<OwnedCafe | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('dashboard')

  const load = useCallback(async () => {
    if (!user) return
    const { data } = await supabase.from('cafes').select('id, name, cover_url, photos').eq('owner_id', user.id).maybeSingle()
    setCafe((data as OwnedCafe) ?? null); setLoading(false)
  }, [user])
  useEffect(() => { load() }, [load])

  const patchCafe = (patch: Partial<OwnedCafe>) => setCafe(c => c ? { ...c, ...patch } : c)

  return (
    <div style={{ minHeight: '100svh', background: 'var(--bg-1)', maxWidth: 600, margin: '0 auto', position: 'relative' }}>
      {/* Header */}
      <header style={{ position: 'sticky', top: 0, zIndex: 30, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', background: 'var(--glass-nav)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderBottom: '1px solid var(--sep-2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--text-1)', color: 'var(--bg-1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Coffee size={16} strokeWidth={2.4} /></div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1 }}>Cafe</div>
            <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cafe?.name ?? 'My Cafe'}</div>
          </div>
        </div>
        <button onClick={onExit} title="Switch to social app"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 38, padding: '0 0.85rem', borderRadius: 999, border: '1px solid var(--sep-2)', background: 'var(--bg-2)', color: 'var(--text-1)', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}>
          <ArrowLeftRight size={14} strokeWidth={2.2} /> App
        </button>
      </header>

      {/* Body */}
      {loading ? (
        <div style={{ padding: 80, display: 'flex', justifyContent: 'center' }}><Loader2 size={22} className="animate-spin" color="var(--text-3)" /></div>
      ) : !cafe ? (
        <div className="cx-cafe-pad" style={{ paddingTop: '3rem', textAlign: 'center' }}>
          <Coffee size={32} strokeWidth={1.5} color="var(--text-3)" />
          <p style={{ fontWeight: 800, color: 'var(--text-1)', margin: '0.75rem 0 0.3rem' }}>No cafe linked</p>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-3)', margin: 0 }}>Set up your cafe from the social app first, then come back.</p>
        </div>
      ) : (
        <>
          {tab === 'dashboard' && <Suspense fallback={<div style={{ padding: 60, textAlign: 'center' }}><Loader2 size={20} className="animate-spin" /></div>}><div className="cx-cafe-pad" style={{ paddingBottom: '6rem' }}><BusinessDashboard compact /></div></Suspense>}
          {tab === 'menu' && <MenuTab cafeId={cafe.id} />}
          {tab === 'reservations' && <ReservationsTab cafeId={cafe.id} />}
          {tab === 'photos' && <PhotosTab cafe={cafe} onChange={patchCafe} />}
        </>
      )}

      {/* Bottom nav */}
      <nav style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 600, height: 64, zIndex: 40, display: 'flex', background: 'var(--glass-nav)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderTop: '1px solid var(--sep-2)' }}>
        {TABS.map(t => {
          const Icon = t.icon; const on = tab === t.id
          return (
            <button key={t.id} onClick={() => setTab(t.id)} style={{ flex: 1, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, color: on ? 'var(--text-1)' : 'var(--text-3)', fontFamily: 'var(--font)', fontSize: '0.62rem', fontWeight: on ? 800 : 600 }}>
              <Icon size={20} strokeWidth={on ? 2.4 : 2} />
              {t.label}
            </button>
          )
        })}
      </nav>
    </div>
  )
}

export default CafeOwnerApp
