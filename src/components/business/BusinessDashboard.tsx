import React, { useState, useEffect, useMemo, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import {
  Coffee, CheckCircle2, AlertCircle, X as XIcon, Sparkles, QrCode, ScanLine,
  Camera, ChevronRight, Plus, Check, Ban, XCircle,
  Trophy, PartyPopper, Settings as SettingsIcon, ChevronDown,
  Calendar, Zap, Users, Percent, Clock, Edit3, ImagePlus, MapPin, Star, Loader2,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import CafeOnboardingModal from './CafeOnboardingModal'
import { compressImage } from '../../lib/imageCompression'
import TimingModal from '../shared/TimingModal'
import CouponModal from '../shared/CouponModal'

interface Cafe {
  id: string; name: string; owner_id: string
  discount_percent: number
  operating_hours: Record<string, string>
  cover_url?: string; photos?: string[]
  lat?: number | null; lng?: number | null
  rating_avg?: number; rating_count?: number
}
interface Reservation {
  id: string; scheduled_at: string; seats: number
  status: 'confirmed' | 'cancelled' | 'completed' | 'no_show'
  user_id: string
  users: { username: string; avatar_url: string | null }
}
interface RedeemedCoupon {
  id: string; user_id: string; redeemed_at: string
  users?: { username: string }
}

// ── helpers ──────────────────────────────────────────────────
const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString()
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
const friendlyTime = (iso: string) => {
  const d = new Date(iso)
  const h = d.getHours(); const m = d.getMinutes()
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`
}
const friendlyDay = (iso: string) => {
  const d = new Date(iso); const today = new Date()
  const tom = new Date(); tom.setDate(today.getDate() + 1)
  const yest = new Date(); yest.setDate(today.getDate() - 1)
  if (sameDay(d, today)) return 'Today'
  if (sameDay(d, tom)) return 'Tomorrow'
  if (sameDay(d, yest)) return 'Yesterday'
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
}

// ── QR scanner modal ─────────────────────────────────────────
const QRScanModal: React.FC<{ onClose: () => void; onCode: (code: string) => void }> = ({ onClose, onCode }) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const stopRef = useRef(false)
  useEffect(() => {
    stopRef.current = false
    const Detector = (window as any).BarcodeDetector
    if (!Detector) { setError("Your browser can't scan QR. Just type the code."); return }
    const detector = new Detector({ formats: ['qr_code'] })
    let stream: MediaStream | null = null
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play() }
        const tick = async () => {
          if (stopRef.current || !videoRef.current) return
          try {
            const codes = await detector.detect(videoRef.current)
            if (codes?.length) { onCode(String(codes[0].rawValue ?? '').trim().toUpperCase()); return }
          } catch { }
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      } catch (e: any) { setError(e?.message || 'Camera access denied.') }
    })()
    return () => { stopRef.current = true; stream?.getTracks().forEach(t => t.stop()) }
  }, [onCode])
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-1)', borderRadius: 'var(--r-xl)', overflow: 'hidden', maxWidth: 400, width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid var(--sep-2)' }}>
          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-1)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <ScanLine size={16} /> Point at the customer's QR
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex' }}><XIcon size={18} /></button>
        </div>
        <div style={{ aspectRatio: '4/5', background: '#000', position: 'relative' }}>
          {error
            ? <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', color: '#fff', textAlign: 'center', fontSize: '0.95rem' }}>{error}</div>
            : <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          }
          {!error && <div style={{ position: 'absolute', inset: '15%', border: '3px solid rgba(255,255,255,0.85)', borderRadius: 18, pointerEvents: 'none' }} />}
        </div>
      </div>
    </div>
  )
}

// ── friendly section ─────────────────────────────────────────
const Section: React.FC<{ icon: React.ReactNode; title: string; subtitle?: string; children: React.ReactNode; pad?: string }> =
  ({ icon, title, subtitle, children, pad = '1.125rem' }) => (
  <section className="cx-card" style={{ background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', padding: pad }}>
    <div style={{ marginBottom: '0.875rem' }}>
      <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-1)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', letterSpacing: '-0.01em' }}>
        <span style={{ display: 'flex', alignItems: 'center', color: 'var(--text-2)' }}>{icon}</span>{title}
      </h3>
      {subtitle && <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', margin: '0.2rem 0 0' }}>{subtitle}</p>}
    </div>
    {children}
  </section>
)

// ── main ─────────────────────────────────────────────────────
const BusinessDashboard: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const { user } = useAuth()
  const [cafe, setCafe] = useState<Cafe | null>(null)
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [redeemed, setRedeemed] = useState<RedeemedCoupon[]>([])
  const [loading, setLoading] = useState(true)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [showTimingModal, setShowTimingModal] = useState(false)
  const [showCouponModal, setShowCouponModal] = useState(false)
  const [showQR, setShowQR] = useState(false)
  const [redemptionCode, setRedemptionCode] = useState('')
  const [isRedeeming, setIsRedeeming] = useState(false)
  const [redeemError, setRedeemError] = useState<string | null>(null)
  const [redeemSuccess, setRedeemSuccess] = useState(false)
  const [redeemInfo, setRedeemInfo] = useState<{ item: string | null; pct: number } | null>(null)
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [locatingPin, setLocatingPin] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showAllBookings, setShowAllBookings] = useState(false)

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // ── fetch ──────────────────────────────────────────────────
  const fetchAll = async () => {
    if (!user) return
    setLoading(true)
    const { data: cafeData } = await supabase.from('cafes').select('*').eq('owner_id', user.id).maybeSingle()
    if (!cafeData) { setLoading(false); return }
    setCafe(cafeData as Cafe)

    const since30 = new Date(); since30.setDate(since30.getDate() - 30)
    const [resRows, coupRows] = await Promise.all([
      supabase.from('reservations')
        .select('id, scheduled_at, seats, status, user_id')
        .eq('cafe_id', cafeData.id)
        .order('scheduled_at', { ascending: true }),
      supabase.from('coupons')
        .select('id, user_id, redeemed_at')
        .eq('cafe_id', cafeData.id)
        .eq('is_redeemed', true)
        .gte('redeemed_at', since30.toISOString())
        .order('redeemed_at', { ascending: false }),
    ])

    const userIds = new Set<string>()
    ;(resRows.data ?? []).forEach((r: any) => userIds.add(r.user_id))
    ;(coupRows.data ?? []).forEach((c: any) => userIds.add(c.user_id))
    let userMap: Record<string, { username: string; avatar_url: string | null }> = {}
    if (userIds.size > 0) {
      const { data: usrRows } = await supabase.from('users').select('id, username, avatar_url').in('id', Array.from(userIds))
      ;(usrRows ?? []).forEach((u: any) => { userMap[u.id] = { username: u.username, avatar_url: u.avatar_url } })
    }

    setReservations(((resRows.data as any[]) ?? []).map(r => ({
      ...r, users: userMap[r.user_id] ?? { username: 'Someone', avatar_url: null },
    })))
    setRedeemed(((coupRows.data as any[]) ?? []).map(c => ({
      ...c, users: userMap[c.user_id] ? { username: userMap[c.user_id].username } : { username: 'Someone' },
    })))
    setLoading(false)
  }

  useEffect(() => {
    if (!user) return
    fetchAll()
    const channel = supabase.channel('biz-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cafes', filter: `owner_id=eq.${user.id}` }, (p: any) => {
        if (p.eventType === 'UPDATE' || p.eventType === 'INSERT') setCafe(p.new as Cafe)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, () => fetchAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'coupons' }, () => fetchAll())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user])

  // ── derived ────────────────────────────────────────────────
  const today = useMemo(() => reservations
    .filter(r => isToday(r.scheduled_at) && r.status !== 'cancelled')
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)),
    [reservations])

  const upcoming = useMemo(() => {
    const now = Date.now()
    return reservations
      .filter(r => new Date(r.scheduled_at).getTime() > now && r.status === 'confirmed')
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
  }, [reservations])

  const stats = useMemo(() => {
    const week = new Date(); week.setDate(week.getDate() - 7)
    const weekRes = reservations.filter(r => new Date(r.scheduled_at) >= week)
    const weekRedeemed = redeemed.filter(r => new Date(r.redeemed_at) >= week)
    // Top fan
    const map: Record<string, { name: string; count: number }> = {}
    redeemed.forEach(c => {
      const k = c.user_id; const name = c.users?.username || 'Someone'
      if (!map[k]) map[k] = { name, count: 0 }
      map[k].count++
    })
    const topFan = Object.values(map).sort((a, b) => b.count - a.count)[0] || null
    return {
      weekBookings: weekRes.length,
      weekRedemptions: weekRedeemed.length,
      todayCount: today.length,
      todayPeople: today.reduce((sum, r) => sum + r.seats, 0),
      topFan,
    }
  }, [reservations, redeemed, today])

  // ── real insights — derived from reservations + redeemed (no extra queries) ──
  const analytics = useMemo(() => {
    const today0 = new Date(); today0.setHours(0, 0, 0, 0)
    const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
    // Reservations per day, last 7 days (excludes cancelled)
    const resByDay = Array(7).fill(0)
    const dayLabels: string[] = []
    for (let i = 6; i >= 0; i--) { const d = new Date(today0); d.setDate(today0.getDate() - i); dayLabels.push(DOW[d.getDay()]) }
    reservations.forEach(r => {
      if (r.status === 'cancelled') return
      const d = new Date(r.scheduled_at); d.setHours(0, 0, 0, 0)
      const diff = Math.round((today0.getTime() - d.getTime()) / 86400000)
      if (diff >= 0 && diff <= 6) resByDay[6 - diff]++
    })
    // Redemptions per week, last 4 weeks
    const redByWeek = Array(4).fill(0)
    redeemed.forEach(c => {
      const diffW = Math.floor((today0.getTime() - new Date(c.redeemed_at).getTime()) / (86400000 * 7))
      if (diffW >= 0 && diffW < 4) redByWeek[3 - diffW]++
    })
    // Peak booking times — 4-hour buckets
    const hourBuckets = Array(6).fill(0)
    const bucketLabels = ['12a', '4a', '8a', '12p', '4p', '8p']
    reservations.forEach(r => {
      if (r.status === 'cancelled') return
      hourBuckets[Math.floor(new Date(r.scheduled_at).getHours() / 4)]++
    })
    const peakMax = Math.max(...hourBuckets)
    const peakLabel = peakMax > 0 ? ['12–4am', '4–8am', '8am–12pm', '12–4pm', '4–8pm', '8pm–12am'][hourBuckets.indexOf(peakMax)] : '—'
    return {
      resByDay, dayLabels, redByWeek, hourBuckets, bucketLabels, peakLabel,
      totalRes7: resByDay.reduce((a, b) => a + b, 0),
      totalRed4: redByWeek.reduce((a, b) => a + b, 0),
    }
  }, [reservations, redeemed])

  // ── reservation status ─────────────────────────────────────
  const setResStatus = async (id: string, status: Reservation['status']) => {
    await supabase.from('reservations').update({ status }).eq('id', id)
    setReservations(prev => prev.map(r => r.id === id ? { ...r, status } : r))
  }

  // ── uploads ────────────────────────────────────────────────
  const uploadFile = async (file: File) => {
    if (!user) return null
    const small = await compressImage(file).catch(() => file)
    const ext = (small.name || file.name).split('.').pop()
    const name = `${user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const { error } = await supabase.storage.from('cafe-media').upload(name, small)
    if (error) return null
    return supabase.storage.from('cafe-media').getPublicUrl(name).data.publicUrl
  }
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file || !cafe) return
    setUploadingCover(true)
    const url = await uploadFile(file)
    if (url) {
      await supabase.from('cafes').update({ cover_url: url }).eq('id', cafe.id)
      setCafe({ ...cafe, cover_url: url })
    }
    setUploadingCover(false)
  }
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files; if (!files || !cafe) return
    setUploadingPhotos(true)
    const urls: string[] = []
    for (let i = 0; i < files.length; i++) {
      const url = await uploadFile(files[i]); if (url) urls.push(url)
    }
    const updated = [...(cafe.photos || []), ...urls]
    await supabase.from('cafes').update({ photos: updated }).eq('id', cafe.id)
    setCafe({ ...cafe, photos: updated })
    setUploadingPhotos(false)
  }
  const removePhoto = async (i: number) => {
    if (!cafe?.photos) return
    const updated = cafe.photos.filter((_: string, idx: number) => idx !== i)
    await supabase.from('cafes').update({ photos: updated }).eq('id', cafe.id)
    setCafe({ ...cafe, photos: updated })
  }

  // ── pin location (sets cafes.lat/lng from device GPS) ──────
  const pinLocation = () => {
    if (!cafe || locatingPin) return
    if (!navigator.geolocation) { alert('Geolocation not supported on this device.'); return }
    setLocatingPin(true)
    navigator.geolocation.getCurrentPosition(
      async pos => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        const { error } = await supabase.from('cafes').update({ lat, lng }).eq('id', cafe.id)
        if (error) alert('Could not save location: ' + error.message)
        else setCafe({ ...cafe, lat, lng })
        setLocatingPin(false)
      },
      () => { alert('Location permission denied.'); setLocatingPin(false) },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    )
  }

  // ── redeem ─────────────────────────────────────────────────
  const handleRedeem = async (codeOverride?: string) => {
    const code = (codeOverride ?? redemptionCode).toUpperCase().trim()
    if (!code || !cafe) return
    setIsRedeeming(true); setRedeemError(null); setRedeemSuccess(false)
    const { data: coupon, error } = await supabase.from('coupons').select('*').eq('code', code).eq('cafe_id', cafe.id).maybeSingle()
    if (error || !coupon) setRedeemError('Hmm, that code doesn\'t match.')
    else if (coupon.is_redeemed) setRedeemError('This one was already used.')
    else if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) setRedeemError('This deal has expired.')
    else {
      const { error: upErr } = await supabase.from('coupons')
        .update({ is_redeemed: true, redeemed_at: new Date().toISOString() }).eq('id', coupon.id)
      if (!upErr) {
        setRedeemInfo(coupon.discount_percent ? { item: coupon.item_name ?? null, pct: coupon.discount_percent } : null)
        setRedeemSuccess(true); setRedemptionCode(''); fetchAll()
        setTimeout(() => setRedeemSuccess(false), 4000)
      } else setRedeemError(upErr.message)
    }
    setIsRedeeming(false)
  }

  // ── render ─────────────────────────────────────────────────
  if (loading) return <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-3)' }}>Just a sec…</div>
  if (!cafe) return (
    <div style={{ padding: '4rem 2rem', textAlign: 'center', background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '2px dashed var(--sep-2)' }}>
      <Coffee size={48} color="var(--text-3)" style={{ marginBottom: '1.5rem', opacity: 0.5 }} />
      <h3 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: '0.5rem', color: 'var(--text-1)' }}>Set up your cafe</h3>
      <p style={{ color: 'var(--text-3)', marginBottom: '1.5rem', fontSize: '0.92rem' }}>One‑time setup. Takes a minute.</p>
      <button onClick={() => setShowOnboarding(true)} style={{ padding: '0.95rem 2rem', background: 'var(--text-1)', color: 'var(--bg-1)', border: 'none', borderRadius: 14, fontWeight: 800, cursor: 'pointer', fontSize: '0.95rem' }}>
        Let's go →
      </button>
      {showOnboarding && <CafeOnboardingModal onClose={() => setShowOnboarding(false)} onSuccess={() => { setShowOnboarding(false); fetchAll() }} />}
    </div>
  )

  const visibleBookings = showAllBookings ? reservations : upcoming.slice(0, 5)

  return (
    <div style={{ padding: isMobile ? '0.5rem 0' : '1rem 0', maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

      {/* ── Hero ── */}
      <div style={{
        position: 'relative', borderRadius: 'var(--r-xl)', overflow: 'hidden',
        height: isMobile ? 170 : 220,
        background: cafe.cover_url ? 'var(--bg-3)' : 'linear-gradient(135deg, #FBBF24, #F472B6)',
      }}>
        {cafe.cover_url && <img src={cafe.cover_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.05) 55%, transparent 100%)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '1.25rem' }}>
          <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#fff', letterSpacing: '0.06em', marginBottom: '0.3rem', opacity: 0.85, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Sparkles size={12} /> WELCOME BACK
          </p>
          <h1 style={{ fontSize: isMobile ? '1.7rem' : '2.1rem', fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>{cafe.name}</h1>
        </div>
        <label style={{ position: 'absolute', top: '0.9rem', right: '0.9rem', background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)', borderRadius: 999, padding: '0.45rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer', color: '#fff', fontSize: '0.75rem', fontWeight: 600 }}>
          <Camera size={13} />{uploadingCover ? 'Uploading…' : 'Cover'}
          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleCoverUpload} />
        </label>
      </div>

      {/* ── Big "Today" headline ── */}
      <div style={{
        background: 'linear-gradient(135deg, #7C3AED, #EC4899)',
        borderRadius: 'var(--r-xl)', padding: '1.4rem 1.4rem 1.25rem', color: '#fff',
        boxShadow: '0 10px 30px rgba(124, 58, 237, 0.25)',
      }}>
        <p style={{ fontSize: '0.78rem', fontWeight: 700, opacity: 0.85, marginBottom: '0.4rem', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <Calendar size={12} strokeWidth={2.4} /> TODAY
        </p>
        {stats.todayCount === 0 ? (
          <>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0 }}>No bookings yet today</h2>
            <p style={{ fontSize: '0.88rem', opacity: 0.85, marginTop: '0.3rem' }}>Quiet day — perfect time to update your menu or hours.</p>
          </>
        ) : (
          <>
            <h2 style={{ fontSize: '1.9rem', fontWeight: 900, margin: 0, letterSpacing: '-0.02em' }}>
              {stats.todayCount} {stats.todayCount === 1 ? 'booking' : 'bookings'} · {stats.todayPeople} {stats.todayPeople === 1 ? 'person' : 'people'}
            </h2>
            <p style={{ fontSize: '0.88rem', opacity: 0.92, marginTop: '0.3rem' }}>Coming through your doors today.</p>
            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {today.slice(0, 4).map(r => (
                <div key={r.id} style={{
                  display: 'flex', alignItems: 'center', gap: '0.65rem',
                  background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)',
                  padding: '0.55rem 0.75rem', borderRadius: 12,
                }}>
                  <span style={{ fontWeight: 700, fontSize: '0.92rem', flex: 1 }}>{r.users.username}</span>
                  <span style={{ fontSize: '0.78rem', opacity: 0.9 }}>{r.seats} {r.seats === 1 ? 'seat' : 'seats'}</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, background: 'rgba(0,0,0,0.18)', padding: '0.2rem 0.55rem', borderRadius: 999 }}>{friendlyTime(r.scheduled_at)}</span>
                </div>
              ))}
              {today.length > 4 && (
                <p style={{ fontSize: '0.78rem', opacity: 0.85, textAlign: 'center', margin: '0.25rem 0 0' }}>+ {today.length - 4} more</p>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Quick redeem ── */}
      <Section icon={<Zap size={16} strokeWidth={2.2} />} title="Got a customer? Redeem their code" subtitle="Type the code or scan their QR — discount applies instantly.">
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <input
            placeholder="ENTER CODE"
            value={redemptionCode}
            onChange={e => setRedemptionCode(e.target.value)}
            style={{
              flex: 1, padding: '0.95rem 1rem', borderRadius: 'var(--r-lg)',
              border: '2px solid var(--sep-2)', background: 'var(--bg-3)',
              color: 'var(--text-1)', fontWeight: 700, fontSize: '1rem',
              outline: 'none', letterSpacing: '0.07em', fontFamily: 'monospace',
            }}
          />
          <button onClick={() => setShowQR(true)} title="Scan QR" style={{
            width: 52, borderRadius: 'var(--r-lg)', border: 'none',
            background: 'var(--text-1)', color: 'var(--bg-1)', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><QrCode size={20} /></button>
        </div>
        {redeemError && <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#DC2626', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.45rem' }}><AlertCircle size={14} />{redeemError}</div>}
        {redeemSuccess && <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#059669', fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.45rem' }}><CheckCircle2 size={16} />{redeemInfo?.item ? `Done — item deal · ${redeemInfo.pct}% off ${redeemInfo.item}.` : redeemInfo ? `Done — ${redeemInfo.pct}% off.` : `Done — booking · ${cafe.discount_percent}% off the whole bill.`}</div>}
        <button
          onClick={() => handleRedeem()}
          disabled={isRedeeming || !redemptionCode}
          style={{
            width: '100%', padding: '0.95rem', background: redemptionCode && !isRedeeming ? 'linear-gradient(135deg, #10B981, #059669)' : 'var(--bg-3)',
            color: redemptionCode && !isRedeeming ? '#fff' : 'var(--text-3)',
            border: 'none', borderRadius: 'var(--r-lg)', fontWeight: 800,
            cursor: redemptionCode && !isRedeeming ? 'pointer' : 'default',
            fontSize: '0.95rem', fontFamily: 'var(--font)',
          }}
        >{isRedeeming ? 'Checking…' : 'Apply discount'}</button>
      </Section>

      {/* ── This week + Top fan ── */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr 1fr', gap: '0.875rem' }}>
        <div className="cx-card" style={{ background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', padding: '1.125rem' }}>
          <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.05em', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <PartyPopper size={13} color="#7C3AED" /> THIS WEEK
          </p>
          <p style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.03em' }}>{stats.weekBookings}</p>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', margin: '0.15rem 0 0', fontWeight: 600 }}>bookings</p>
          <div style={{ height: 1, background: 'var(--sep-2)', margin: '0.7rem 0' }} />
          <p style={{ fontSize: '1.1rem', fontWeight: 800, color: '#10B981', margin: 0 }}>{stats.weekRedemptions} <span style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontWeight: 600 }}>discounts used</span></p>
        </div>

        <div className="cx-card" style={{ background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', padding: '1.125rem' }}>
          <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.05em', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Trophy size={13} color="#F59E0B" /> TOP FAN
          </p>
          {stats.topFan ? (
            <>
              <p style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.02em' }}>{stats.topFan.name}</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-3)', margin: '0.2rem 0 0', fontWeight: 600 }}>{stats.topFan.count} {stats.topFan.count === 1 ? 'visit' : 'visits'}</p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', margin: '0.6rem 0 0', fontWeight: 500, fontStyle: 'italic' }}>Maybe say hi when they walk in?</p>
            </>
          ) : (
            <>
              <p style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-1)', margin: 0 }}>—</p>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', margin: '0.25rem 0 0' }}>Nobody's redeemed yet. First customer gets the throne!</p>
            </>
          )}
          {(cafe.rating_count ?? 0) > 0 && (
            <div style={{
              marginTop: '0.7rem', paddingTop: '0.65rem', borderTop: '1px solid var(--sep-2)',
              display: 'flex', alignItems: 'center', gap: '0.4rem',
            }}>
              <Star size={13} strokeWidth={2.2} fill="#F59E0B" color="#F59E0B" />
              <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-1)' }}>{cafe.rating_avg?.toFixed(1)}</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-3)', fontWeight: 600 }}>
                · {cafe.rating_count} {cafe.rating_count === 1 ? 'rating' : 'ratings'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── Insights (real, monochrome) ── */}
      <Section icon={<Zap size={16} strokeWidth={2.2} />} title="Insights" subtitle="Live from your bookings & redemptions">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Reservations · last 7 days */}
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Reservations · 7 days</span>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--chart-ink)' }}>{analytics.totalRes7}</span>
            </div>
            {(() => {
              const max = Math.max(...analytics.resByDay, 1)
              return (
                <>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', height: 60 }}>
                    {analytics.resByDay.map((c, i) => (
                      <div key={i} title={`${c} booking${c === 1 ? '' : 's'}`}
                        style={{ flex: 1, borderRadius: 3, background: 'var(--chart-ink)', height: `${(c / max) * 100}%`, opacity: c === 0 ? 0.12 : 0.35 + (c / max) * 0.65, minHeight: 3, transition: 'height 0.4s ease' }} />
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '5px', marginTop: 6 }}>
                    {analytics.dayLabels.map((d, i) => <span key={i} style={{ flex: 1, textAlign: 'center', fontSize: '0.58rem', color: 'var(--text-4)', fontWeight: 600 }}>{d}</span>)}
                  </div>
                </>
              )
            })()}
          </div>

          {/* Redemptions · last 4 weeks */}
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Redemptions · 4 weeks</span>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--chart-ink)' }}>{analytics.totalRed4}</span>
            </div>
            {(() => {
              const max = Math.max(...analytics.redByWeek, 1)
              const labels = ['3w', '2w', '1w', 'now']
              return (
                <>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', height: 52 }}>
                    {analytics.redByWeek.map((c, i) => (
                      <div key={i} title={`${c} redeemed`}
                        style={{ flex: 1, borderRadius: 3, background: 'var(--chart-ink)', height: `${(c / max) * 100}%`, opacity: c === 0 ? 0.12 : 0.4 + (c / max) * 0.6, minHeight: 3, transition: 'height 0.4s ease' }} />
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: 6 }}>
                    {labels.map((d, i) => <span key={i} style={{ flex: 1, textAlign: 'center', fontSize: '0.58rem', color: 'var(--text-4)', fontWeight: 600 }}>{d}</span>)}
                  </div>
                </>
              )
            })()}
          </div>

          {/* Peak booking times */}
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Peak times</span>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--chart-ink)' }}>{analytics.peakLabel}</span>
            </div>
            {(() => {
              const max = Math.max(...analytics.hourBuckets, 1)
              return (
                <>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: 48 }}>
                    {analytics.hourBuckets.map((c, i) => (
                      <div key={i} style={{ flex: 1, borderRadius: 3, background: 'var(--chart-ink)', height: `${(c / max) * 100}%`, opacity: c === 0 ? 0.12 : 0.35 + (c / max) * 0.65, minHeight: 3, transition: 'height 0.4s ease' }} />
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', marginTop: 6 }}>
                    {analytics.bucketLabels.map((d, i) => <span key={i} style={{ flex: 1, textAlign: 'center', fontSize: '0.56rem', color: 'var(--text-4)', fontWeight: 600 }}>{d}</span>)}
                  </div>
                </>
              )
            })()}
          </div>
        </div>
      </Section>

      {/* ── Bookings list (hidden in compact — Bookings tab covers it) ── */}
      {!compact && <Section
        icon={<Users size={16} strokeWidth={2.2} />}
        title={showAllBookings ? `All bookings (${reservations.length})` : 'Coming up next'}
        subtitle={showAllBookings ? 'Full history' : `Next ${Math.min(upcoming.length, 5)} on the way`}
      >
        {visibleBookings.length === 0 ? (
          <p style={{ fontSize: '0.9rem', color: 'var(--text-3)', textAlign: 'center', padding: '1.25rem 0', margin: 0 }}>
            No bookings yet. Share your cafe profile to get the ball rolling.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {visibleBookings.map(r => (
              <div key={r.id} style={{
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.75rem 0.9rem', background: 'var(--bg-3)',
                borderRadius: 'var(--r-lg)', flexWrap: 'wrap',
              }}>
                <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'var(--bg-4)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: 'var(--text-1)', fontSize: '0.95rem', flexShrink: 0 }}>
                  {r.users.username[0]?.toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 130 }}>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-1)' }}>{r.users.username}</p>
                  <p style={{ margin: '0.1rem 0 0', fontSize: '0.78rem', color: 'var(--text-3)', fontWeight: 500 }}>
                    {friendlyDay(r.scheduled_at)} at {friendlyTime(r.scheduled_at)} · {r.seats} {r.seats === 1 ? 'seat' : 'seats'}
                  </p>
                </div>
                {r.status === 'confirmed' ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => setResStatus(r.id, 'completed')} title="They came" style={pillBtn('#10B981')}><Check size={14} /></button>
                    <button onClick={() => setResStatus(r.id, 'no_show')} title="No-show" style={pillBtn('#F59E0B')}><Ban size={14} /></button>
                    <button onClick={() => setResStatus(r.id, 'cancelled')} title="Cancel" style={pillBtn('#EF4444')}><XCircle size={14} /></button>
                  </div>
                ) : (
                  <span style={{
                    padding: '0.25rem 0.65rem',
                    background: r.status === 'completed' ? 'rgba(16,185,129,0.15)' : r.status === 'no_show' ? 'rgba(245,158,11,0.15)' : 'rgba(239,68,68,0.15)',
                    color: r.status === 'completed' ? '#059669' : r.status === 'no_show' ? '#D97706' : '#DC2626',
                    borderRadius: 999, fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase',
                  }}>{r.status === 'completed' ? 'done' : r.status === 'no_show' ? 'no show' : 'cancelled'}</span>
                )}
              </div>
            ))}
          </div>
        )}
        {reservations.length > 5 && (
          <button onClick={() => setShowAllBookings(v => !v)} style={{
            width: '100%', marginTop: '0.75rem', padding: '0.7rem',
            background: 'transparent', border: '1px dashed var(--sep-2)',
            borderRadius: 'var(--r-lg)', cursor: 'pointer', fontWeight: 600,
            fontSize: '0.85rem', color: 'var(--text-2)', fontFamily: 'var(--font)',
          }}>{showAllBookings ? 'Show only upcoming' : `See all ${reservations.length} bookings →`}</button>
        )}
      </Section>}

      {/* ── Settings ── */}
      <div style={{ background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', overflow: 'hidden' }}>
        <button onClick={() => setShowSettings(v => !v)} style={{
          width: '100%', padding: '1.1rem 1.25rem', background: 'none', border: 'none', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: 'var(--font)',
        }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-1)' }}>
            <SettingsIcon size={16} /> Settings &amp; cafe info
          </span>
          <ChevronDown size={16} style={{ transform: showSettings ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s', color: 'var(--text-3)' }} />
        </button>
        {showSettings && (
          <div style={{ padding: '0 1.125rem 1.125rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>

            {/* Discount row */}
            <SettingRow
              icon={<Percent size={16} strokeWidth={2.2} color="#10B981" />}
              title="Customer discount"
              value={`${cafe.discount_percent}% off`}
              hint="What customers save when they redeem"
              onClick={() => setShowCouponModal(true)}
            />

            {/* Hours row */}
            <SettingRow
              icon={<Clock size={16} strokeWidth={2.2} color="#7C3AED" />}
              title="Open hours"
              value={`${Object.keys(cafe.operating_hours || {}).length} days set`}
              hint="When you're open for bookings"
              onClick={() => setShowTimingModal(true)}
            />

            {/* Location pin row */}
            <SettingRow
              icon={locatingPin
                ? <Loader2 size={16} strokeWidth={2.2} color="#0EA5E9" className="animate-spin" />
                : <MapPin size={16} strokeWidth={2.2} color="#0EA5E9" />}
              title="Map location"
              value={cafe.lat != null && cafe.lng != null ? 'Pinned' : 'Tap to set'}
              hint="Lets students find you with Near Me"
              onClick={pinLocation}
            />

            {/* Cafe details row */}
            <SettingRow
              icon={<Edit3 size={16} strokeWidth={2.2} color="#F59E0B" />}
              title="Cafe details"
              value="Name, location, vibe"
              hint="Update your listing"
              onClick={() => setShowOnboarding(true)}
            />

            {/* Gallery (hidden in compact — Photos tab covers it) */}
            {!compact && <div style={{ background: 'var(--bg-3)', borderRadius: 'var(--r-lg)', padding: '0.875rem 1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
                <ImagePlus size={16} strokeWidth={2.2} color="#EC4899" />
                <p style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-1)', margin: 0 }}>Photos</p>
                <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--text-3)' }}>{cafe.photos?.length ?? 0} added</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto' }}>
                {(cafe.photos || []).map((url: string, i: number) => (
                  <div key={i} style={{ position: 'relative', flexShrink: 0 }}>
                    <img src={url} alt="" style={{ width: 72, height: 72, borderRadius: 10, objectFit: 'cover', display: 'block' }} />
                    <button onClick={() => removePhoto(i)} style={{ position: 'absolute', top: 3, right: 3, width: 18, height: 18, borderRadius: '50%', background: 'rgba(0,0,0,0.7)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', padding: 0 }}><XIcon size={9} /></button>
                  </div>
                ))}
                <label style={{ width: 72, height: 72, borderRadius: 10, border: '2px dashed var(--sep-2)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.2rem', cursor: 'pointer', color: 'var(--text-3)', flexShrink: 0 }}>
                  <Plus size={16} />
                  <span style={{ fontSize: '0.6rem', fontWeight: 700 }}>{uploadingPhotos ? '…' : 'Add'}</span>
                  <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handleGalleryUpload} />
                </label>
              </div>
            </div>}
          </div>
        )}
      </div>

      {showQR && <QRScanModal onClose={() => setShowQR(false)} onCode={code => { setShowQR(false); setRedemptionCode(code); handleRedeem(code) }} />}
      {showTimingModal && <TimingModal cafeId={cafe.id} initialHours={cafe.operating_hours || {}} onClose={() => setShowTimingModal(false)} onSuccess={(updated: any) => { setCafe({ ...cafe, operating_hours: updated }); setShowTimingModal(false) }} />}
      {showCouponModal && <CouponModal cafeId={cafe.id} currentDiscount={cafe.discount_percent} onClose={() => setShowCouponModal(false)} onSuccess={(updated: any) => { setCafe({ ...cafe, discount_percent: updated }); setShowCouponModal(false) }} />}
      {showOnboarding && <CafeOnboardingModal initialData={cafe} onClose={() => setShowOnboarding(false)} onSuccess={() => { setShowOnboarding(false); fetchAll() }} />}
    </div>
  )
}

// ── Setting row helper ─────────────────────────────────────────
const SettingRow: React.FC<{ icon: React.ReactNode; title: string; value: string; hint: string; onClick: () => void }> = ({ icon, title, value, hint, onClick }) => (
  <button onClick={onClick} style={{
    display: 'flex', alignItems: 'center', gap: '0.75rem',
    background: 'var(--bg-3)', border: 'none', cursor: 'pointer',
    padding: '0.875rem 1rem', borderRadius: 'var(--r-lg)', width: '100%',
    fontFamily: 'var(--font)', textAlign: 'left',
  }}>
    <span style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</span>
    <div style={{ flex: 1, minWidth: 0 }}>
      <p style={{ margin: 0, fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-1)' }}>{title}</p>
      <p style={{ margin: '0.1rem 0 0', fontSize: '0.75rem', color: 'var(--text-3)' }}>{hint}</p>
    </div>
    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-2)' }}>{value}</span>
    <ChevronRight size={14} color="var(--text-3)" />
  </button>
)

const pillBtn = (color: string): React.CSSProperties => ({
  width: 32, height: 32, borderRadius: '50%', border: 'none', cursor: 'pointer',
  background: color + '22', color, display: 'flex', alignItems: 'center', justifyContent: 'center',
})

export default BusinessDashboard
