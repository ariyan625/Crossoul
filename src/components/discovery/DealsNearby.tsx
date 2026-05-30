import React, { useEffect, useMemo, useState } from 'react'
import { Percent, MapPin, Navigation } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { dealLive } from '../../lib/deals'

interface DealRow {
  id: string; name: string; price: number | null; discount_percent: number
  image_url: string | null; discount_starts_at: string | null; discount_ends_at: string | null
  cafe: any | null
}

const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x))
}
const fmtKm = (d: number) => d < 1 ? `${Math.round(d * 1000)}m` : `${d.toFixed(1)}km`

const DealsNearby: React.FC<{ userCoords?: { lat: number; lng: number } | null; onOpen: (cafe: any) => void }> = ({ userCoords, onOpen }) => {
  const [deals, setDeals] = useState<DealRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data, error } = await supabase
        .from('cafe_menu_items')
        .select('id, name, price, discount_percent, image_url, discount_starts_at, discount_ends_at, cafe:cafes!cafe_id (*)')
        .gt('discount_percent', 0).eq('is_available', true)
        .order('discount_percent', { ascending: false })
        .limit(40)
      if (!cancelled && !error) setDeals((data ?? []) as any[])
      if (!cancelled) setLoading(false)
    })()
    return () => { cancelled = true }
  }, [])

  const live = useMemo(() => {
    const rows = deals.filter(d => d.cafe && dealLive(d)).map(d => {
      const dist = userCoords && d.cafe.lat != null && d.cafe.lng != null
        ? km(userCoords, { lat: d.cafe.lat, lng: d.cafe.lng }) : null
      return { d, dist }
    })
    rows.sort((a, b) => (a.dist != null && b.dist != null) ? a.dist - b.dist : (b.d.discount_percent - a.d.discount_percent))
    return rows
  }, [deals, userCoords])

  if (loading || live.length === 0) return null

  return (
    <div style={{ marginBottom: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '0 0.25rem 0.6rem' }}>
        <Percent size={15} strokeWidth={2.6} color="#16a34a" />
        <span style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--text-1)' }}>Deals nearby</span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-3)', fontWeight: 600 }}>· {live.length}</span>
      </div>
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4, scrollbarWidth: 'none' }}>
        {live.map(({ d, dist }) => (
          <button key={d.id} onClick={() => onOpen(d.cafe)}
            style={{ flexShrink: 0, width: 168, textAlign: 'left', padding: 0, border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)', overflow: 'hidden', background: 'var(--bg-2)', cursor: 'pointer', fontFamily: 'var(--font)' }}>
            <div style={{ position: 'relative', height: 96, background: 'var(--bg-3)' }}>
              {(d.image_url || d.cafe.cover_url) && <img src={d.image_url || d.cafe.cover_url} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
              <span style={{ position: 'absolute', top: 6, left: 6, fontSize: '0.64rem', fontWeight: 800, color: '#fff', background: '#16a34a', padding: '2px 7px', borderRadius: 5 }}>{d.discount_percent}% OFF</span>
            </div>
            <div style={{ padding: '0.55rem 0.65rem' }}>
              <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.name}</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: 3 }}>
                <MapPin size={10} /> {d.cafe.name}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                {d.price != null
                  ? <span style={{ fontWeight: 800, color: '#16a34a', fontSize: '0.86rem' }}>₹{Math.round(Number(d.price) * (1 - d.discount_percent / 100))}</span>
                  : <span />}
                {dist != null && <span style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 2 }}><Navigation size={9} /> {fmtKm(dist)}</span>}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

export default DealsNearby
