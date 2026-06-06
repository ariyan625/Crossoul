import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MapPin, Coffee, ArrowRight, Trash2, Users, LogIn, LogOut,
  Search, Star, Clock, SlidersHorizontal, Navigation, X, Percent, Sparkles, Loader2,
  List, Map as MapIcon,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../shared/Toast'
import DealsNearby from './DealsNearby'
import CafeMap from '../cafes/CafeMap'
import CafeDetail from '../cafes/CafeDetail'

interface Cafe {
  id: string
  name: string
  description: string | null
  location: string | null
  image_url: string | null
  cover_url?: string | null
  photos?: string[]
  vibe_tags: string[]
  discount_percent: number
  campus_id: string
  owner_id: string
  lat: number | null
  lng: number | null
  rating_avg: number
  rating_count: number
  operating_hours?: Record<string, string>
}

type SortKey = 'recommended' | 'distance' | 'rating' | 'discount'

const SORTS: { id: SortKey; label: string }[] = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'distance',    label: 'Nearest' },
  { id: 'rating',      label: 'Top rated' },
  { id: 'discount',    label: 'Biggest discount' },
]

// Haversine distance in km between two lat/lng pairs
function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const dLat = (b.lat - a.lat) * Math.PI / 180
  const dLng = (b.lng - a.lng) * Math.PI / 180
  const lat1 = a.lat * Math.PI / 180
  const lat2 = b.lat * Math.PI / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2)
  return 2 * R * Math.asin(Math.sqrt(h))
}

function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)}m`
  if (km < 10) return `${km.toFixed(1)}km`
  return `${Math.round(km)}km`
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
function isOpenNow(hours?: Record<string, string>): boolean | null {
  if (!hours) return null
  const now = new Date()
  const today = DAYS[now.getDay()]
  const range = hours[today]
  if (!range) return null
  // Expect "HH:MM - HH:MM" or "Closed"
  if (/closed/i.test(range)) return false
  const [start, end] = range.split('-').map(s => s.trim())
  const parseHM = (s: string) => {
    const m = s.match(/(\d{1,2}):?(\d{2})?\s*(am|pm)?/i)
    if (!m) return null
    let h = parseInt(m[1], 10)
    const min = m[2] ? parseInt(m[2], 10) : 0
    const ap = m[3]?.toLowerCase()
    if (ap === 'pm' && h < 12) h += 12
    if (ap === 'am' && h === 12) h = 0
    return h * 60 + min
  }
  const s = parseHM(start)
  const e = parseHM(end)
  if (s == null || e == null) return null
  const cur = now.getHours() * 60 + now.getMinutes()
  return s <= e ? cur >= s && cur <= e : cur >= s || cur <= e
}

const CafeDiscovery: React.FC<{ campusId?: string | null; onReserve: (cafe: Cafe) => void }> = ({ campusId, onReserve }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [cafes, setCafes] = useState<Cafe[]>([])
  const [loading, setLoading] = useState(true)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [checkins, setCheckins] = useState<Record<string, { count: number; myCheckinId: string | null }>>({})
  const [checkingInId, setCheckingInId] = useState<string | null>(null)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const checkinDebounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // Discovery state
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('recommended')
  const [chips, setChips] = useState<{ open: boolean; near: boolean; discount: boolean; live: boolean }>({
    open: false, near: false, discount: false, live: false,
  })
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [locDenied, setLocDenied] = useState(false)
  const [showSort, setShowSort] = useState(false)
  const [view, setView] = useState<'list' | 'map'>('list')
  const [detailCafe, setDetailCafe] = useState<Cafe | null>(null)

  // ─── data fetch ────────────────────────────────────────────────
  useEffect(() => { fetchCafes() }, [campusId])

  const fetchCafes = async () => {
    setLoading(true)
    let q = supabase.from('cafes').select('*')
    if (campusId) q = q.eq('campus_id', campusId)
    const { data, error } = await q
    if (!error && data) {
      setCafes(data as Cafe[])
      fetchCheckins(data.map((c: any) => c.id))
    }
    setLoading(false)
  }

  const fetchCheckins = async (cafeIds: string[]) => {
    if (!cafeIds.length) return
    // Counts via aggregate RPC (no per-user identities leave the server); my own
    // checkin via own-row read. (migration 041 locks the raw cafe_checkins table.)
    const [{ data: counts }, mineRes] = await Promise.all([
      supabase.rpc('cafe_checkin_counts', { p_cafe_ids: cafeIds }),
      user ? supabase.from('cafe_checkins').select('id, cafe_id').eq('user_id', user.id).is('checked_out_at', null).in('cafe_id', cafeIds)
           : Promise.resolve({ data: [] as any[] }),
    ])
    const map: Record<string, { count: number; myCheckinId: string | null }> = {}
    cafeIds.forEach(id => { map[id] = { count: 0, myCheckinId: null } })
    ;(counts as any[] ?? []).forEach(c => { if (map[c.cafe_id]) map[c.cafe_id].count = Number(c.count) })
    ;(mineRes.data as any[] ?? []).forEach(c => { if (map[c.cafe_id]) map[c.cafe_id].myCheckinId = c.id })
    setCheckins(map)
    subscribeToCheckins(cafeIds)
  }

  const subscribeToCheckins = (cafeIds: string[]) => {
    if (channelRef.current) supabase.removeChannel(channelRef.current)
    // cafe_checkins is now own-row only (RLS lockdown), so postgres_changes won't
    // deliver OTHER users' check-ins. Broadcast instead: anyone toggling presence
    // announces, everyone refetches the aggregate counts. (See handleCheckin.)
    const ch = supabase
      .channel('cafe-checkins-live')
      .on('broadcast', { event: 'checkin' }, () => {
        // Debounce: a flood of (possibly forged) check-in broadcasts coalesces
        // into one count refetch instead of hammering the RPC.
        clearTimeout(checkinDebounce.current)
        checkinDebounce.current = setTimeout(() => fetchCheckins(cafeIds), 800)
      })
      .subscribe()
    channelRef.current = ch
  }

  useEffect(() => () => { clearTimeout(checkinDebounce.current); if (channelRef.current) supabase.removeChannel(channelRef.current) }, [])

  // ─── geolocation ───────────────────────────────────────────────
  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) { setLocDenied(true); return }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      pos => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLocating(false)
        setLocDenied(false)
      },
      () => { setLocating(false); setLocDenied(true); showToast('Location unavailable.', 'error') },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 },
    )
  }, [showToast])

  // Auto-request when user toggles "near" or chooses sort=distance
  useEffect(() => {
    if ((chips.near || sort === 'distance') && !userCoords && !locating && !locDenied) {
      requestLocation()
    }
  }, [chips.near, sort, userCoords, locating, locDenied, requestLocation])

  // ─── checkin ───────────────────────────────────────────────────
  const handleCheckin = async (cafeId: string) => {
    if (!user || checkingInId === cafeId) return
    const current = checkins[cafeId] ?? { count: 0, myCheckinId: null }
    setCheckingInId(cafeId)
    if (current.myCheckinId) {
      setCheckins(prev => ({ ...prev, [cafeId]: { count: Math.max(0, (prev[cafeId]?.count ?? 1) - 1), myCheckinId: null } }))
      await supabase.from('cafe_checkins').update({ checked_out_at: new Date().toISOString() }).eq('id', current.myCheckinId)
      showToast('Checked out')
    } else {
      setCheckins(prev => ({ ...prev, [cafeId]: { count: (prev[cafeId]?.count ?? 0) + 1, myCheckinId: 'pending' } }))
      const { data, error } = await supabase.from('cafe_checkins').insert({ user_id: user.id, cafe_id: cafeId }).select('id').single()
      if (error) {
        setCheckins(prev => ({ ...prev, [cafeId]: current }))
        showToast('Check-in failed', 'error')
      } else {
        setCheckins(prev => ({ ...prev, [cafeId]: { ...prev[cafeId], myCheckinId: data.id } }))
        showToast('Checked in')
      }
    }
    // Announce presence change so other viewers refresh their live counts.
    channelRef.current?.send({ type: 'broadcast', event: 'checkin', payload: { cafeId } })
    setCheckingInId(null)
  }

  const handleDeleteCafe = async (cafeId: string) => {
    setDeleting(true)
    const { error } = await supabase.from('cafes').delete().eq('id', cafeId).eq('owner_id', user!.id)
    if (error) showToast('Failed to delete cafe', 'error')
    else {
      setCafes(prev => prev.filter(c => c.id !== cafeId))
      showToast('Cafe removed')
    }
    setDeleting(false)
    setConfirmDeleteId(null)
  }

  // ─── derived list ──────────────────────────────────────────────
  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    let arr = cafes.map(c => {
      const dist = (userCoords && c.lat != null && c.lng != null)
        ? haversineKm(userCoords, { lat: c.lat, lng: c.lng })
        : null
      const live = checkins[c.id]?.count ?? 0
      const open = isOpenNow(c.operating_hours)
      return { ...c, _distKm: dist, _live: live, _open: open }
    })

    if (q) {
      arr = arr.filter(c =>
        c.name.toLowerCase().includes(q)
        || (c.location ?? '').toLowerCase().includes(q)
        || c.vibe_tags?.some(t => t.toLowerCase().includes(q))
      )
    }
    if (chips.open) arr = arr.filter(c => c._open !== false) // unknown counts as ok
    if (chips.near) arr = arr.filter(c => c._distKm != null && c._distKm <= 3)
    if (chips.discount) arr = arr.filter(c => c.discount_percent > 0)
    if (chips.live) arr = arr.filter(c => c._live > 0)

    switch (sort) {
      case 'distance':
        arr.sort((a, b) => (a._distKm ?? 9999) - (b._distKm ?? 9999))
        break
      case 'rating':
        arr.sort((a, b) => b.rating_avg - a.rating_avg || b.rating_count - a.rating_count)
        break
      case 'discount':
        arr.sort((a, b) => b.discount_percent - a.discount_percent)
        break
      default:
        // Recommended: blend live + discount + rating
        arr.sort((a, b) => {
          const sa = (a._live * 3) + (a.discount_percent / 10) + (a.rating_avg * 2)
          const sb = (b._live * 3) + (b.discount_percent / 10) + (b.rating_avg * 2)
          return sb - sa
        })
    }
    return arr
  }, [cafes, checkins, query, chips, sort, userCoords])

  const activeChipCount = Object.values(chips).filter(Boolean).length

  // ─── detail page short-circuit ─────────────────────────────────
  if (detailCafe) {
    return (
      <CafeDetail
        cafe={detailCafe}
        userCoords={userCoords}
        onBack={() => setDetailCafe(null)}
        onReserve={() => { onReserve(detailCafe); setDetailCafe(null) }}
      />
    )
  }

  // ─── render ────────────────────────────────────────────────────
  return (
    <div style={{ padding: '0.5rem 0 4rem' }}>
      {/* ── Hero header ── */}
      <div style={{ marginBottom: '1.25rem' }}>
        <p style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
          Places
        </p>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-1)', letterSpacing: '-0.02em', margin: 0 }}>
          Where students hang
        </h1>
        <p style={{ marginTop: '0.4rem', fontSize: '0.88rem', color: 'var(--text-3)', maxWidth: 520 }}>
          Cafes, study spots, and bridges. Filter by what's open, who's there, and what's on offer.
        </p>
      </div>

      {/* ── Location pill ── */}
      <button
        onClick={requestLocation}
        disabled={locating}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
          padding: '0.45rem 0.85rem',
          background: userCoords ? 'rgba(34,197,94,0.12)' : 'var(--bg-2)',
          border: `1px solid ${userCoords ? 'rgba(34,197,94,0.3)' : 'var(--sep-2)'}`,
          color: userCoords ? '#16a34a' : 'var(--text-2)',
          borderRadius: 999, fontSize: '0.78rem', fontWeight: 600,
          cursor: locating ? 'default' : 'pointer', fontFamily: 'var(--font)',
          marginBottom: '1rem',
        }}
      >
        {locating
          ? <><Loader2 size={13} className="animate-spin" strokeWidth={2} /> Locating…</>
          : userCoords
            ? <><Navigation size={13} strokeWidth={2.2} /> Sorted by your location</>
            : locDenied
              ? <><MapPin size={13} strokeWidth={2.2} /> Location denied — tap to retry</>
              : <><MapPin size={13} strokeWidth={2.2} /> Use my location</>}
      </button>

      {/* ── Search bar ── */}
      <div style={{
        position: 'relative', marginBottom: '0.75rem',
      }}>
        <Search size={16} strokeWidth={2.2} color="var(--text-3)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search cafes, vibes, locations"
          style={{
            width: '100%', height: 46,
            padding: '0 2.4rem 0 2.6rem',
            borderRadius: 'var(--r-lg)',
            border: '1px solid var(--sep-2)',
            background: 'var(--bg-2)',
            color: 'var(--text-1)',
            fontSize: '0.92rem', outline: 'none',
            fontFamily: 'var(--font)', boxSizing: 'border-box',
          }}
        />
        {query && (
          <button onClick={() => setQuery('')} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'var(--bg-3)', border: 'none', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-2)' }}>
            <X size={13} strokeWidth={2.2} />
          </button>
        )}
      </div>

      {/* ── List/Map toggle ── */}
      <div style={{
        display: 'flex', gap: 3, padding: 3, marginBottom: '0.75rem',
        background: 'var(--bg-2)', borderRadius: 999, border: '1px solid var(--sep-2)',
        width: 'fit-content',
      }}>
        {([
          ['list', 'List', <List size={13} strokeWidth={2.2} key="l" />],
          ['map',  'Map',  <MapIcon size={13} strokeWidth={2.2} key="m" />],
        ] as const).map(([id, label, icon]) => (
          <button
            key={id}
            onClick={() => setView(id)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              padding: '0.42rem 0.85rem', borderRadius: 999, border: 'none',
              background: view === id ? 'var(--text-1)' : 'transparent',
              color: view === id ? 'var(--bg-1)' : 'var(--text-2)',
              cursor: 'pointer', fontFamily: 'var(--font)',
              fontSize: '0.76rem', fontWeight: 700,
            }}
          >
            {icon} {label}
          </button>
        ))}
      </div>

      {/* ── Filter chips + Sort ── */}
      <div style={{ display: 'flex', gap: 6, marginBottom: '1rem', overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 2 }}>
        <button
          onClick={() => setShowSort(true)}
          style={chipStyle(false, true)}
        >
          <SlidersHorizontal size={13} strokeWidth={2.2} />
          {SORTS.find(s => s.id === sort)?.label}
          {activeChipCount > 0 && <span style={{ background: 'var(--accent)', color: 'var(--accent-fg)', borderRadius: 999, fontSize: '0.62rem', padding: '1px 6px', fontWeight: 800 }}>{activeChipCount}</span>}
        </button>
        <ChipToggle icon={<Clock size={13} strokeWidth={2.2} />} label="Open now" active={chips.open} onClick={() => setChips(p => ({ ...p, open: !p.open }))} />
        <ChipToggle icon={<Navigation size={13} strokeWidth={2.2} />} label="Near me" active={chips.near} onClick={() => setChips(p => ({ ...p, near: !p.near }))} />
        <ChipToggle icon={<Percent size={13} strokeWidth={2.2} />} label="Discount" active={chips.discount} onClick={() => setChips(p => ({ ...p, discount: !p.discount }))} />
        <ChipToggle icon={<Users size={13} strokeWidth={2.2} />} label="People here" active={chips.live} onClick={() => setChips(p => ({ ...p, live: !p.live }))} />
      </div>

      {/* ── List or Map ── */}
      {view === 'map' ? (
        <CafeMap
          cafes={list as any}
          userCoords={userCoords}
          onCafeTap={(c) => setDetailCafe(c as Cafe)}
        />
      ) : loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {[1, 2, 3].map(i => <CafeSkeleton key={i} />)}
        </div>
      ) : list.length === 0 ? (
        <EmptyState hasAnyCafes={cafes.length > 0} onClear={() => { setQuery(''); setChips({ open: false, near: false, discount: false, live: false }) }} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
          <DealsNearby userCoords={userCoords} onOpen={(cafe) => setDetailCafe(cafe)} />
          {list.map((c, i) => (
            <CafeCard
              key={c.id}
              cafe={c}
              distKm={c._distKm}
              live={c._live}
              open={c._open}
              isMine={c.owner_id === user?.id}
              isCheckedIn={!!checkins[c.id]?.myCheckinId && checkins[c.id]?.myCheckinId !== 'pending'}
              isCheckingIn={checkingInId === c.id}
              onReserve={() => onReserve(c)}
              onCheckin={() => handleCheckin(c.id)}
              onDelete={() => setConfirmDeleteId(c.id)}
              onOpen={() => setDetailCafe(c)}
              index={i}
            />
          ))}
        </div>
      )}

      {/* ── Sort sheet ── */}
      <AnimatePresence>
        {showSort && (
          <div onClick={() => setShowSort(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 999, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
            <motion.div
              onClick={e => e.stopPropagation()}
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
              style={{ background: 'var(--bg-1)', width: '100%', maxWidth: 480, borderRadius: 'var(--r-xl) var(--r-xl) 0 0', padding: '1.25rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom))' }}
            >
              <div style={{ width: 36, height: 4, background: 'var(--sep)', borderRadius: 99, margin: '-0.25rem auto 1rem' }} />
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-1)', margin: '0 0 0.875rem' }}>Sort by</h3>
              {SORTS.map(s => (
                <button
                  key={s.id}
                  onClick={() => { setSort(s.id); setShowSort(false) }}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '0.95rem 0.5rem', background: 'none', border: 'none', cursor: 'pointer',
                    borderBottom: '1px solid var(--sep-2)', fontFamily: 'var(--font)',
                    color: 'var(--text-1)', fontSize: '0.95rem', fontWeight: sort === s.id ? 700 : 500,
                    textAlign: 'left',
                  }}
                >
                  {s.label}
                  {sort === s.id && <Sparkles size={15} color="var(--accent)" strokeWidth={2.2} />}
                </button>
              ))}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Delete confirm modal (unchanged) ── */}
      <AnimatePresence>
        {confirmDeleteId && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
              style={{ background: 'var(--glass-modal)', backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', padding: '1.75rem', width: '100%', maxWidth: 360, textAlign: 'center', boxShadow: 'var(--shadow-lg)' }}
            >
              <div style={{ width: 48, height: 48, borderRadius: 'var(--r-lg)', background: 'rgba(239,68,68,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                <Trash2 size={22} strokeWidth={2} color="var(--red)" />
              </div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-1)', marginBottom: '0.4rem' }}>Delete this cafe?</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-3)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                This will remove the listing for everyone. Cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: '0.625rem' }}>
                <button onClick={() => setConfirmDeleteId(null)} style={{ flex: 1, padding: '0.75rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--text-1)', fontWeight: 500, cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.875rem' }}>Cancel</button>
                <button onClick={() => handleDeleteCafe(confirmDeleteId)} disabled={deleting} style={{ flex: 1, padding: '0.75rem', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--red)', color: '#fff', fontWeight: 600, cursor: deleting ? 'default' : 'pointer', fontFamily: 'var(--font)', fontSize: '0.875rem', opacity: deleting ? 0.6 : 1 }}>
                  {deleting ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Chip toggle ────────────────────────────────────────────────
const ChipToggle: React.FC<{ icon: React.ReactNode; label: string; active: boolean; onClick: () => void }> = ({ icon, label, active, onClick }) => (
  <button onClick={onClick} style={chipStyle(active)}>{icon} {label}</button>
)

const chipStyle = (active: boolean, accent = false): React.CSSProperties => ({
  flexShrink: 0,
  display: 'inline-flex', alignItems: 'center', gap: 6,
  height: 36, padding: '0 0.85rem',
  borderRadius: 999,
  border: `1px solid ${active ? 'var(--text-1)' : 'var(--sep-2)'}`,
  background: active ? 'var(--text-1)' : 'var(--bg-2)',
  color: active ? 'var(--bg-1)' : accent ? 'var(--text-1)' : 'var(--text-2)',
  fontFamily: 'var(--font)', fontSize: '0.78rem', fontWeight: 700,
  cursor: 'pointer', whiteSpace: 'nowrap',
})

// ── Cafe card ──────────────────────────────────────────────────
const CafeCard: React.FC<{
  cafe: Cafe
  distKm: number | null
  live: number
  open: boolean | null
  isMine: boolean
  isCheckedIn: boolean
  isCheckingIn: boolean
  onReserve: () => void
  onCheckin: () => void
  onDelete: () => void
  onOpen: () => void
  index: number
}> = ({ cafe, distKm, live, open, isMine, isCheckedIn, isCheckingIn, onReserve, onCheckin, onDelete, onOpen, index }) => {
  const hero = cafe.cover_url || cafe.image_url
  const { theme } = useTheme()
  const retro = theme === 'retro'
  return (
    <motion.div
      className="cx-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
      style={{
        background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
        border: '1px solid var(--sep-2)', overflow: 'hidden',
        boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
      }}
    >
      {/* Hero — tap opens detail (photo-forward; real cafe photos need room) */}
      <div onClick={onOpen} style={{ position: 'relative', height: retro ? 200 : 168, background: 'var(--bg-3)', cursor: 'pointer' }}>
        {hero
          ? <img src={hero} alt={cafe.name} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Coffee size={36} strokeWidth={1} color="var(--text-4)" /></div>}

        {/* Retro: photo-forward — gradient scrim + name overlaid on the photo */}
        {retro && (
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 42%, rgba(0,0,0,0.78))', pointerEvents: 'none' }} />
        )}
        {/* Retro: rating badge on the hero (demo Places) */}
        {retro && cafe.rating_count > 0 && (
          <span className="cx-cafe-rating" style={{
            position: 'absolute', top: 10, right: 10,
            display: 'inline-flex', alignItems: 'center', gap: 3,
            background: 'var(--accent)', color: 'var(--text-1)',
            padding: '4px 9px', borderRadius: 8, fontSize: '0.78rem', fontWeight: 800,
          }}>
            <Star size={11} strokeWidth={3} fill="currentColor" /> {cafe.rating_avg.toFixed(1)}
          </span>
        )}
        {/* Retro: name + location overlaid bottom-left of the photo */}
        {retro && (
          <div style={{ position: 'absolute', left: 14, right: 14, bottom: 12, pointerEvents: 'none' }}>
            <h3 className="cx-cafe-name-ov" style={{
              margin: 0, color: '#fff', fontSize: '1.4rem', lineHeight: 1.05,
              fontFamily: '"Archivo Black", Impact, sans-serif', textTransform: 'uppercase',
              letterSpacing: '-0.01em', textShadow: '0 2px 10px rgba(0,0,0,0.5)',
            }}>{cafe.name}</h3>
          </div>
        )}

        {/* Discount badge top-left */}
        {cafe.discount_percent > 0 && (
          <div style={{
            position: 'absolute', top: 12, left: 12,
            background: 'linear-gradient(135deg, #F59E0B, #EA580C)', color: '#fff',
            padding: '5px 10px', borderRadius: 999, fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.03em',
            display: 'flex', alignItems: 'center', gap: 4,
            boxShadow: '0 2px 8px rgba(234,88,12,0.35)',
          }}>
            <Percent size={11} strokeWidth={2.5} /> {cafe.discount_percent}% OFF
          </div>
        )}

        {/* Open/closed pill bottom-left (hidden in retro — name overlay occupies this area) */}
        {!retro && open !== null && (
          <div style={{
            position: 'absolute', bottom: 12, left: 12,
            background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
            color: '#fff', padding: '4px 9px', borderRadius: 999,
            fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.03em',
            display: 'flex', alignItems: 'center', gap: 4, textTransform: 'uppercase',
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: open ? '#22C55E' : '#EF4444' }} />
            {open ? 'Open now' : 'Closed'}
          </div>
        )}

        {/* Live pill bottom-right (hidden in retro) */}
        {!retro && live > 0 && (
          <div style={{
            position: 'absolute', bottom: 12, right: 12,
            background: 'rgba(34,197,94,0.95)', color: '#fff',
            padding: '4px 9px', borderRadius: 999,
            fontSize: '0.7rem', fontWeight: 700,
            display: 'flex', alignItems: 'center', gap: 4,
            boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
          }}>
            <Users size={10} strokeWidth={2.5} /> {live} here
          </div>
        )}

        {isMine && (
          <button
            onClick={e => { e.stopPropagation(); onDelete() }}
            style={{
              position: 'absolute', top: 12, right: 12,
              width: 30, height: 30, borderRadius: 8,
              background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)',
              border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff',
            }}
          >
            <Trash2 size={14} strokeWidth={2} />
          </button>
        )}
      </div>

      {/* Body — tap on text opens detail; actions row stops propagation */}
      <div onClick={onOpen} style={{ padding: '0.875rem 1rem 1rem', cursor: 'pointer' }}>
        {/* Name + rating row (hidden in retro — name is overlaid on the photo) */}
        {!retro && (
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.4rem' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-1)', letterSpacing: '-0.01em', margin: 0, lineHeight: 1.25 }}>
            {cafe.name}
          </h3>
          {cafe.rating_count > 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0, background: 'rgba(34,197,94,0.12)', color: '#16a34a', padding: '3px 8px', borderRadius: 6, fontSize: '0.78rem', fontWeight: 800 }}>
              <Star size={12} strokeWidth={2.2} fill="currentColor" /> {cafe.rating_avg.toFixed(1)}
            </div>
          ) : (
            <span style={{ fontSize: '0.7rem', color: 'var(--text-4)', fontWeight: 600, flexShrink: 0 }}>New</span>
          )}
        </div>
        )}

        {/* Meta line: distance · area · reviews (shown in both modes) */}
        {(() => {
          const parts: string[] = []
          if (distKm != null) parts.push(formatDistance(distKm))
          if (cafe.location) parts.push(cafe.location)
          if (cafe.rating_count > 0) parts.push(`${cafe.rating_count} ${cafe.rating_count === 1 ? 'review' : 'reviews'}`)
          if (!parts.length) return null
          return (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--text-3)', fontWeight: 600, marginBottom: '0.6rem' }}>
              <MapPin size={12} strokeWidth={2.2} style={{ flexShrink: 0 }} /> {parts.join(' · ')}
            </div>
          )
        })()}

        {/* Vibe tags */}
        {cafe.vibe_tags?.length > 0 && (
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: '0.875rem' }}>
            {cafe.vibe_tags.slice(0, 4).map(tag => (
              <span key={tag} className="cx-cafe-tag" style={{
                fontSize: '0.66rem', fontWeight: 600, color: 'var(--text-2)',
                background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
                padding: '2px 8px', borderRadius: 999, letterSpacing: '0.01em',
              }}>
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Actions — stop click bubbling so they don't also open detail */}
        <div onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={onCheckin}
            disabled={isCheckingIn}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
              padding: '0.65rem',
              borderRadius: 'var(--r-lg)',
              border: isCheckedIn ? 'none' : '1px solid var(--sep-2)',
              background: isCheckedIn ? 'rgba(34,197,94,0.15)' : 'var(--bg-2)',
              color: isCheckedIn ? '#16a34a' : 'var(--text-1)',
              fontWeight: 700, fontSize: '0.82rem', cursor: isCheckingIn ? 'default' : 'pointer',
              fontFamily: 'var(--font)', minHeight: 40, opacity: isCheckingIn ? 0.7 : 1,
            }}
          >
            {isCheckedIn ? <><LogOut size={13} strokeWidth={2.2} /> Check out</> : <><LogIn size={13} strokeWidth={2.2} /> Check in</>}
          </button>
          <button
            onClick={onReserve}
            style={{
              flex: 1.4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
              padding: '0.65rem',
              borderRadius: 'var(--r-lg)',
              border: 'none',
              background: 'var(--accent)', color: 'var(--accent-fg)',
              fontWeight: 800, fontSize: '0.82rem', cursor: 'pointer',
              fontFamily: 'var(--font)', minHeight: 40,
            }}
          >
            Reserve <ArrowRight size={13} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </motion.div>
  )
}

// ── Skeleton ───────────────────────────────────────────────────
const CafeSkeleton: React.FC = () => (
  <div style={{ background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', overflow: 'hidden' }}>
    <div style={{ height: 168, background: 'linear-gradient(90deg, var(--bg-3), var(--bg-4), var(--bg-3))', backgroundSize: '200% 100%', animation: 'shimmer 1.4s linear infinite' }} />
    <div style={{ padding: '1rem' }}>
      <div style={{ height: 16, width: '60%', background: 'var(--bg-3)', borderRadius: 4, marginBottom: 10 }} />
      <div style={{ height: 12, width: '40%', background: 'var(--bg-3)', borderRadius: 4, marginBottom: 14 }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1, height: 36, background: 'var(--bg-3)', borderRadius: 10 }} />
        <div style={{ flex: 1.4, height: 36, background: 'var(--bg-3)', borderRadius: 10 }} />
      </div>
    </div>
  </div>
)

// ── Empty state ────────────────────────────────────────────────
const EmptyState: React.FC<{ hasAnyCafes: boolean; onClear: () => void }> = ({ hasAnyCafes, onClear }) => (
  <div style={{ textAlign: 'center', padding: '3rem 1.5rem', background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '2px dashed var(--sep-2)' }}>
    <Coffee size={36} strokeWidth={1} color="var(--text-4)" style={{ marginBottom: '0.875rem' }} />
    <h4 style={{ color: 'var(--text-1)', fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.4rem' }}>
      {hasAnyCafes ? 'No places match these filters' : 'No partner cafes here yet'}
    </h4>
    <p style={{ color: 'var(--text-3)', fontSize: '0.85rem', maxWidth: 320, margin: '0 auto 1rem' }}>
      {hasAnyCafes ? 'Try clearing filters or widening your search.' : 'Cafes near you are being onboarded. Check back soon.'}
    </p>
    {hasAnyCafes && (
      <button onClick={onClear} style={{ padding: '0.6rem 1.2rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'var(--bg-1)', color: 'var(--text-1)', fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.85rem' }}>
        Clear filters
      </button>
    )}
  </div>
)

export default CafeDiscovery
