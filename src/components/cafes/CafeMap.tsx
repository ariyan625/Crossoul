import React, { useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Coffee, Navigation, Star } from 'lucide-react'

// Default marker icons in leaflet break under bundlers — point to public CDN
// so we don't need to copy asset files into /public.
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

// Custom purple-pink pin matching app accent
const cafePin = L.divIcon({
  className: 'cafe-pin',
  iconSize: [38, 46],
  iconAnchor: [19, 44],
  popupAnchor: [0, -42],
  html: `
    <div style="
      width:38px;height:46px;position:relative;
      filter: drop-shadow(0 4px 6px rgba(0,0,0,0.35));
    ">
      <svg viewBox="0 0 38 46" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%">
        <defs>
          <linearGradient id="cgrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#A78BFA"/><stop offset="100%" stop-color="#EC4899"/>
          </linearGradient>
        </defs>
        <path d="M19 0C9 0 1 8 1 18c0 13 18 28 18 28s18-15 18-28C37 8 29 0 19 0z" fill="url(#cgrad)"/>
        <circle cx="19" cy="18" r="7" fill="#fff"/>
      </svg>
    </div>`,
})

const meIcon = L.divIcon({
  className: 'me-pin',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  html: `<div style="
    width:22px;height:22px;border-radius:50%;
    background:#2563EB;border:3px solid #fff;
    box-shadow:0 0 0 4px rgba(37,99,235,0.25), 0 2px 6px rgba(0,0,0,0.3);
  "></div>`,
})

interface Cafe {
  id: string; name: string; lat: number | null; lng: number | null
  rating_avg?: number; rating_count?: number; discount_percent?: number
  cover_url?: string | null; image_url?: string | null
}

interface CafeMapProps {
  cafes: Cafe[]
  userCoords?: { lat: number; lng: number } | null
  onCafeTap: (cafe: Cafe) => void
}

const DEFAULT_CENTER: [number, number] = [20.5937, 78.9629] // India centroid fallback

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (!points.length) return
    if (points.length === 1) { map.setView(points[0], 15, { animate: true }); return }
    map.fitBounds(points, { padding: [40, 40], maxZoom: 16 })
  }, [points, map])
  return null
}

const CafeMap: React.FC<CafeMapProps> = ({ cafes, userCoords, onCafeTap }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)

  const pinned = useMemo(() => cafes.filter(c => c.lat != null && c.lng != null), [cafes])
  const points = useMemo<[number, number][]>(() => {
    const arr: [number, number][] = pinned.map(c => [c.lat as number, c.lng as number])
    if (userCoords) arr.push([userCoords.lat, userCoords.lng])
    return arr
  }, [pinned, userCoords])

  const center: [number, number] = userCoords
    ? [userCoords.lat, userCoords.lng]
    : pinned[0]?.lat != null
      ? [pinned[0].lat as number, pinned[0].lng as number]
      : DEFAULT_CENTER

  useEffect(() => { setReady(true) }, [])

  return (
    <div ref={containerRef} style={{
      position: 'relative',
      height: '70vh', minHeight: 360,
      borderRadius: 'var(--r-xl)', overflow: 'hidden',
      border: '1px solid var(--sep-2)',
      background: 'var(--bg-3)',
    }}>
      {ready && (
        <MapContainer center={center} zoom={14} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; OpenStreetMap'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds points={points} />
          {userCoords && (
            <Marker position={[userCoords.lat, userCoords.lng]} icon={meIcon}>
              <Popup>You're here</Popup>
            </Marker>
          )}
          {pinned.map(c => (
            <Marker
              key={c.id}
              position={[c.lat as number, c.lng as number]}
              icon={cafePin}
              eventHandlers={{ click: () => onCafeTap(c) }}
            >
              <Popup>
                <div style={{ minWidth: 180, fontFamily: 'var(--font, system-ui)' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.95rem', marginBottom: 4, color: '#111' }}>{c.name}</div>
                  <div style={{ display: 'flex', gap: 6, fontSize: '0.74rem', color: '#555' }}>
                    {(c.rating_count ?? 0) > 0 && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontWeight: 700, color: '#16a34a' }}>
                        <Star size={11} strokeWidth={2.4} fill="#F59E0B" color="#F59E0B" /> {c.rating_avg?.toFixed(1)}
                      </span>
                    )}
                    {(c.discount_percent ?? 0) > 0 && <span style={{ color: '#EA580C', fontWeight: 700 }}>{c.discount_percent}% off</span>}
                  </div>
                  <button
                    onClick={() => onCafeTap(c)}
                    style={{
                      marginTop: 8, width: '100%', padding: '7px 0',
                      background: '#111', color: '#fff', border: 'none',
                      borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontSize: '0.78rem',
                    }}
                  >View details</button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      )}

      {pinned.length === 0 && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: '0.6rem', padding: '1rem', textAlign: 'center',
          background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
        }}>
          <Coffee size={36} strokeWidth={1.2} color="var(--text-4)" />
          <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-1)', margin: 0 }}>No cafes on the map yet</p>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-3)', margin: 0, maxWidth: 280 }}>
            Owners need to pin their location from the dashboard. Once pinned, they'll show up here with distance from you.
          </p>
          {userCoords && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-2)' }}>
              <Navigation size={12} strokeWidth={2.2} /> Your location is set
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export default CafeMap
