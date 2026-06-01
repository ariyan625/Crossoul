import React, { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Star, MapPin, Navigation, Clock, Coffee, Users, Percent,
  ChevronLeft, ChevronRight, LogIn, LogOut,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'
import { dealLive, countHeldSlots } from '../../lib/deals'

interface MenuRow {
  id: string; section: string; name: string; description: string | null
  price: number | null; discount_percent: number; image_url: string | null
  max_claims: number | null; discount_starts_at: string | null; discount_ends_at: string | null
}

// Global held-claim counts per item. Prefers the SECURITY DEFINER RPC (sees
// everyone's coupons → true cap); falls back to a direct count when migration
// 039 isn't applied yet (RLS limits that to the viewer's own coupons).
const fetchHeldCounts = async (ids: string[]): Promise<Record<string, number>> => {
  const out: Record<string, number> = {}
  for (const id of ids) out[id] = 0
  if (!ids.length) return out
  const { data, error } = await supabase.rpc('item_held_claims_bulk', { p_items: ids })
  if (!error && data) {
    ;(data as any[]).forEach(r => { out[r.menu_item_id] = Number(r.held) })
    return out
  }
  const { data: cs } = await supabase.from('coupons').select('menu_item_id, is_redeemed, expires_at').in('menu_item_id', ids)
  const byItem: Record<string, any[]> = {}
  ;(cs ?? []).forEach((c: any) => { if (c.menu_item_id) (byItem[c.menu_item_id] ??= []).push(c) })
  for (const id of ids) out[id] = countHeldSlots(byItem[id] ?? [])
  return out
}

interface CafeDetailProps {
  cafe: any                       // full cafes row
  userCoords?: { lat: number; lng: number } | null
  onBack: () => void
  onReserve: () => void
}

interface Review {
  id: string
  user_id: string
  stars: number
  comment: string | null
  created_at: string
  users?: { username: string; avatar_url: string | null }
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const dLat = (b.lat - a.lat) * Math.PI / 180
  const dLng = (b.lng - a.lng) * Math.PI / 180
  const lat1 = a.lat * Math.PI / 180
  const lat2 = b.lat * Math.PI / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2)
  return 2 * R * Math.asin(Math.sqrt(h))
}

const CafeDetail: React.FC<CafeDetailProps> = ({ cafe, userCoords, onBack, onReserve }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [tab, setTab] = useState<'about' | 'menu' | 'reviews' | 'hours' | 'photos'>('about')
  const [menu, setMenu] = useState<MenuRow[]>([])
  const [claimCounts, setClaimCounts] = useState<Record<string, number>>({})
  const [reviews, setReviews] = useState<Review[]>([])
  const [loadingReviews, setLoadingReviews] = useState(true)
  const [photoIdx, setPhotoIdx] = useState(0)
  const [liveCount, setLiveCount] = useState(0)
  const [myCheckinId, setMyCheckinId] = useState<string | null>(null)
  const [checkingIn, setCheckingIn] = useState(false)

  const photos = useMemo<string[]>(() => {
    const all: string[] = []
    if (cafe.cover_url) all.push(cafe.cover_url)
    if (cafe.photos?.length) all.push(...cafe.photos)
    return Array.from(new Set(all))
  }, [cafe])

  const distKm = userCoords && cafe.lat != null && cafe.lng != null
    ? haversineKm(userCoords, { lat: cafe.lat, lng: cafe.lng })
    : null

  // Fetch reviews
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoadingReviews(true)
      const { data: rows } = await supabase
        .from('cafe_ratings')
        .select('id, user_id, stars, comment, created_at')
        .eq('cafe_id', cafe.id)
        .order('created_at', { ascending: false })
        .limit(50)
      if (cancelled) return
      const userIds = Array.from(new Set((rows ?? []).map((r: any) => r.user_id)))
      let usrMap: Record<string, { username: string; avatar_url: string | null }> = {}
      if (userIds.length) {
        const { data: usrs } = await supabase.from('users').select('id, username, avatar_url').in('id', userIds)
        ;(usrs ?? []).forEach((u: any) => { usrMap[u.id] = { username: u.username, avatar_url: u.avatar_url } })
      }
      setReviews(((rows ?? []) as any[]).map(r => ({
        ...r, users: usrMap[r.user_id] ?? { username: 'Anonymous', avatar_url: null },
      })))
      setLoadingReviews(false)
    })()
    return () => { cancelled = true }
  }, [cafe.id])

  // Fetch the cafe's menu (public). Silently empty if table not set up yet.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data, error } = await supabase
        .from('cafe_menu_items')
        .select('id, section, name, description, price, discount_percent, image_url, max_claims, discount_starts_at, discount_ends_at')
        .eq('cafe_id', cafe.id).eq('is_available', true)
        .order('sort', { ascending: true })
      if (cancelled || error) return
      const rows = (data ?? []) as MenuRow[]
      setMenu(rows)
      // claim counts for capped deals
      const capped = rows.filter(r => r.max_claims != null).map(r => r.id)
      if (capped.length) {
        const m = await fetchHeldCounts(capped)
        if (!cancelled) setClaimCounts(m)
      }
    })()
    return () => { cancelled = true }
  }, [cafe.id])

  const menuSections = useMemo(() => {
    const m = new Map<string, typeof menu>()
    for (const it of menu) { if (!m.has(it.section)) m.set(it.section, []); m.get(it.section)!.push(it) }
    return Array.from(m.entries())
  }, [menu])
  const dealCount = useMemo(() => menu.filter(i => dealLive(i)).length, [menu])
  const soldOut = (it: MenuRow) => it.max_claims != null && (claimCounts[it.id] ?? 0) >= it.max_claims
  const remaining = (it: MenuRow) => it.max_claims != null ? Math.max(0, it.max_claims - (claimCounts[it.id] ?? 0)) : null
  const [claiming, setClaiming] = useState<string | null>(null)
  const [claimed, setClaimed] = useState<{ code: string; item: string; pct: number; price: number | null } | null>(null)


  const claimDeal = async (it: MenuRow) => {
    if (!user || claiming) return
    if (soldOut(it)) { showToast('Sold out — claims maxed', 'error'); return }
    setClaiming(it.id)

    // Fresh global stock check (local count can be stale → tighter than soldOut()).
    // The DB trigger is the real guard; this just avoids a doomed round-trip.
    if (it.max_claims != null) {
      const held = (await fetchHeldCounts([it.id]))[it.id] ?? 0
      if (held >= it.max_claims) {
        setClaiming(null); setClaimCounts(p => ({ ...p, [it.id]: held }))
        showToast('Sold out — claims maxed', 'error'); return
      }
    }

    // Stack freely — every tap mints a fresh coupon. Retry on a (rare) code collision.
    const expires_at = new Date(Date.now() + 24 * 3600 * 1000).toISOString() // 24h
    let code = '', err: any = null
    for (let attempt = 0; attempt < 3; attempt++) {
      code = `CROSSOUL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
      const { error } = await supabase.from('coupons').insert({
        user_id: user.id, cafe_id: cafe.id, code,
        menu_item_id: it.id, discount_percent: it.discount_percent, item_name: it.name, expires_at,
      })
      if (!error) { err = null; break }
      err = error
      if (error.code !== '23505') break  // not a unique-code collision → stop retrying
    }
    setClaiming(null)
    if (err) {
      // Migration 039's cap trigger rejects over-cap inserts with check_violation.
      const isSoldOut = err.code === '23514' || /sold_out/i.test(err.message ?? '')
      if (isSoldOut) {
        setClaimCounts(p => ({ ...p, [it.id]: it.max_claims ?? (p[it.id] ?? 0) }))
        showToast('Sold out — claims maxed', 'error')
      } else {
        showToast('Could not claim — try again', 'error')
      }
      return
    }
    setClaimCounts(p => ({ ...p, [it.id]: (p[it.id] ?? 0) + 1 }))  // reflect cap live
    setClaimed({ code, item: it.name, pct: it.discount_percent, price: it.price })
  }

  // Fetch checkin state
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      // Live count via aggregate RPC (others' identities never leave the server);
      // my own checkin via own-row read. (migration 041 locks the raw table.)
      const [{ data: counts }, mineRes] = await Promise.all([
        supabase.rpc('cafe_checkin_counts', { p_cafe_ids: [cafe.id] }),
        user ? supabase.from('cafe_checkins').select('id').eq('cafe_id', cafe.id).eq('user_id', user.id).is('checked_out_at', null)
             : Promise.resolve({ data: [] as any[] }),
      ])
      if (cancelled) return
      setLiveCount(Array.isArray(counts) && counts[0] ? Number(counts[0].count) : 0)
      setMyCheckinId((mineRes.data as any[])?.[0]?.id ?? null)
    })()
    return () => { cancelled = true }
  }, [cafe.id, user])

  const toggleCheckin = async () => {
    if (!user || checkingIn) return
    setCheckingIn(true)
    if (myCheckinId) {
      await supabase.from('cafe_checkins').update({ checked_out_at: new Date().toISOString() }).eq('id', myCheckinId)
      setMyCheckinId(null); setLiveCount(c => Math.max(0, c - 1))
      showToast('Checked out')
    } else {
      const { data, error } = await supabase.from('cafe_checkins').insert({ user_id: user.id, cafe_id: cafe.id }).select('id').single()
      if (error) showToast('Check-in failed', 'error')
      else { setMyCheckinId(data.id); setLiveCount(c => c + 1); showToast('Checked in') }
    }
    setCheckingIn(false)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
      style={{ minHeight: '100%', paddingBottom: '6rem' }}
    >
      {/* Hero w/ carousel */}
      <div style={{ position: 'relative', borderRadius: 'var(--r-xl)', overflow: 'hidden', height: 260, background: 'var(--bg-3)' }}>
        {photos.length === 0 ? (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Coffee size={42} color="var(--text-4)" strokeWidth={1} />
          </div>
        ) : (
          <>
            <img src={photos[photoIdx]} alt={cafe.name} decoding="async" fetchPriority="high" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            {photos.length > 1 && (
              <>
                <button
                  onClick={() => setPhotoIdx(i => (i - 1 + photos.length) % photos.length)}
                  style={carouselBtn('left')}
                ><ChevronLeft size={20} strokeWidth={2.4} /></button>
                <button
                  onClick={() => setPhotoIdx(i => (i + 1) % photos.length)}
                  style={carouselBtn('right')}
                ><ChevronRight size={20} strokeWidth={2.4} /></button>
                <div style={{
                  position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)',
                  display: 'flex', gap: 4,
                }}>
                  {photos.map((_, i) => (
                    <span key={i} style={{
                      width: i === photoIdx ? 18 : 6, height: 6,
                      borderRadius: 999, background: i === photoIdx ? '#fff' : 'rgba(255,255,255,0.55)',
                      transition: 'width 0.2s',
                    }} />
                  ))}
                </div>
              </>
            )}
          </>
        )}

        <button
          onClick={onBack}
          style={{
            position: 'absolute', top: 14, left: 14,
            width: 38, height: 38, borderRadius: '50%',
            background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)',
            border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff',
          }}
        ><ArrowLeft size={18} strokeWidth={2.2} /></button>

        {cafe.discount_percent > 0 && (
          <div style={{
            position: 'absolute', top: 14, right: 14,
            background: 'linear-gradient(135deg, #F59E0B, #EA580C)', color: '#fff',
            padding: '6px 12px', borderRadius: 999, fontSize: '0.78rem', fontWeight: 800,
            display: 'flex', alignItems: 'center', gap: 4,
            boxShadow: '0 2px 10px rgba(234,88,12,0.4)',
          }}>
            <Percent size={12} strokeWidth={2.5} /> {cafe.discount_percent}% OFF
          </div>
        )}
      </div>

      {/* Title + meta */}
      <div style={{ padding: '1rem 0.25rem 0' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--text-1)', letterSpacing: '-0.02em', margin: 0 }}>
          {cafe.name}
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.4rem' }}>
          {cafe.rating_count > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'rgba(34,197,94,0.12)', color: '#16a34a', padding: '3px 9px', borderRadius: 6, fontSize: '0.82rem', fontWeight: 800 }}>
              <Star size={13} strokeWidth={2.2} fill="currentColor" /> {cafe.rating_avg.toFixed(1)} <span style={{ fontWeight: 600, opacity: 0.85 }}>({cafe.rating_count})</span>
            </span>
          )}
          {distKm != null && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.82rem', color: 'var(--text-2)', fontWeight: 600 }}>
              <Navigation size={12} strokeWidth={2.2} /> {distKm < 1 ? `${Math.round(distKm * 1000)}m away` : `${distKm.toFixed(1)}km away`}
            </span>
          )}
          {liveCount > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.82rem', color: '#16a34a', fontWeight: 700 }}>
              <Users size={12} strokeWidth={2.2} /> {liveCount} here
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex', gap: 4, marginTop: '1.25rem', marginBottom: '1rem',
        borderBottom: '1px solid var(--sep-2)',
      }}>
        {(['about', ...(menu.length ? ['menu' as const] : []), 'reviews', 'hours', 'photos'] as (typeof tab)[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              flex: 1, padding: '0.7rem 0',
              background: 'none', border: 'none', cursor: 'pointer',
              fontFamily: 'var(--font)', fontSize: '0.85rem',
              fontWeight: tab === t ? 800 : 600,
              color: tab === t ? 'var(--text-1)' : 'var(--text-3)',
              borderBottom: `2px solid ${tab === t ? 'var(--text-1)' : 'transparent'}`,
              textTransform: 'capitalize',
              transition: 'color 0.15s, border-color 0.15s',
            }}
          >{t}</button>
        ))}
      </div>

      {/* Tab body */}
      {tab === 'about' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0 0.25rem' }}>
          {cafe.description && (
            <p style={{ fontSize: '0.92rem', color: 'var(--text-2)', lineHeight: 1.55, margin: 0 }}>
              {cafe.description}
            </p>
          )}
          {cafe.location && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: 'var(--bg-2)', padding: '0.85rem 1rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)' }}>
              <MapPin size={16} strokeWidth={2.2} color="var(--text-2)" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.04em', textTransform: 'uppercase', margin: 0 }}>Location</p>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-1)', margin: '0.15rem 0 0', fontWeight: 600 }}>{cafe.location}</p>
              </div>
            </div>
          )}
          {cafe.vibe_tags?.length > 0 && (
            <div>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.04em', textTransform: 'uppercase', margin: '0 0 0.5rem' }}>Vibes</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {cafe.vibe_tags.map((t: string) => (
                  <span key={t} style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-2)', background: 'var(--bg-2)', border: '1px solid var(--sep-2)', padding: '5px 11px', borderRadius: 999 }}>{t}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'menu' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '5rem' }}>
          {dealCount > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(34,197,94,0.10)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 'var(--r-lg)', padding: '0.7rem 0.9rem' }}>
              <Percent size={16} strokeWidth={2.4} color="#16a34a" />
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#16a34a' }}>{dealCount} item{dealCount === 1 ? '' : 's'} on discount today</span>
            </div>
          )}
          {menuSections.map(([section, rows]) => (
            <div key={section}>
              <p style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-3)', margin: '0 0 0.5rem 0.25rem' }}>{section}</p>
              <div style={{ background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', overflow: 'hidden' }}>
                {rows.map((it, i) => {
                  const deal = dealLive(it) && it.price != null
                  const out = soldOut(it)
                  const left = remaining(it)
                  return (
                    <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 0.9rem', borderTop: i ? '1px solid var(--sep-2)' : 'none', background: deal && !out ? 'rgba(34,197,94,0.05)' : 'transparent' }}>
                      {it.image_url && <img src={it.image_url} alt="" loading="lazy" decoding="async" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-1)' }}>{it.name}</span>
                          {deal && !out && <span style={{ fontSize: '0.6rem', fontWeight: 800, color: '#fff', background: '#16a34a', padding: '2px 6px', borderRadius: 5 }}>{it.discount_percent}% OFF</span>}
                          {deal && out && <span style={{ fontSize: '0.6rem', fontWeight: 800, color: 'var(--text-3)', background: 'var(--bg-3)', padding: '2px 6px', borderRadius: 5 }}>SOLD OUT</span>}
                          {deal && !out && left != null && left <= 10 && <span style={{ fontSize: '0.62rem', fontWeight: 700, color: '#16a34a' }}>{left} left</span>}
                        </div>
                        {it.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', marginTop: 2 }}>{it.description}</div>}
                      </div>
                      {it.price != null && (
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          {deal && !out ? (
                            <>
                              <div style={{ fontWeight: 800, color: '#16a34a', fontSize: '0.95rem' }}>₹{Math.round(Number(it.price) * (1 - it.discount_percent / 100))}</div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-4)', textDecoration: 'line-through' }}>₹{Number(it.price).toFixed(0)}</div>
                            </>
                          ) : <div style={{ fontWeight: 800, color: 'var(--text-1)', fontSize: '0.92rem' }}>₹{Number(it.price).toFixed(0)}</div>}
                        </div>
                      )}
                      {deal && !out && (
                        <button onClick={() => claimDeal(it)} disabled={claiming === it.id} title="Claim this discount — show at billing"
                          style={{ flexShrink: 0, minHeight: 36, padding: '0 0.85rem', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--text-1)', color: 'var(--bg-1)', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', opacity: claiming === it.id ? 0.6 : 1 }}>
                          {claiming === it.id ? '…' : 'Claim'}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'reviews' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0 0.25rem' }}>
          {loadingReviews ? (
            <p style={{ color: 'var(--text-3)', fontSize: '0.88rem', textAlign: 'center', padding: '2rem 0' }}>Loading…</p>
          ) : reviews.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'var(--bg-2)', borderRadius: 'var(--r-xl)', border: '2px dashed var(--sep-2)' }}>
              <Star size={32} color="var(--text-4)" strokeWidth={1} />
              <p style={{ fontSize: '0.95rem', color: 'var(--text-1)', fontWeight: 700, marginTop: '0.75rem', marginBottom: '0.3rem' }}>No reviews yet</p>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-3)' }}>Be the first to share what this place feels like.</p>
            </div>
          ) : reviews.map(r => (
            <div key={r.id} style={{ background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)', padding: '0.875rem 1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.4rem' }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--text-1)', fontSize: '0.85rem', flexShrink: 0 }}>
                  {r.users?.username?.[0]?.toUpperCase() ?? '?'}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-1)' }}>{r.users?.username ?? 'Anonymous'}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    {[1, 2, 3, 4, 5].map(n => (
                      <Star key={n} size={11} strokeWidth={2.2}
                        color={n <= r.stars ? '#F59E0B' : 'var(--text-4)'}
                        fill={n <= r.stars ? '#F59E0B' : 'none'} />
                    ))}
                  </div>
                </div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-3)' }}>
                  {timeAgo(r.created_at)}
                </span>
              </div>
              {r.comment && <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem', color: 'var(--text-2)', lineHeight: 1.5 }}>{r.comment}</p>}
            </div>
          ))}
        </div>
      )}

      {tab === 'hours' && (
        <div style={{ background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', overflow: 'hidden' }}>
          {DAYS.map(day => {
            const isToday = DAYS[new Date().getDay()] === day
            const range = cafe.operating_hours?.[day]
            return (
              <div key={day} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '0.85rem 1rem',
                borderBottom: '1px solid var(--sep-2)',
                background: isToday ? 'rgba(124,58,237,0.05)' : 'transparent',
              }}>
                <span style={{
                  fontWeight: isToday ? 800 : 600,
                  color: isToday ? 'var(--text-1)' : 'var(--text-2)',
                  fontSize: '0.9rem',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}>
                  {isToday && <Clock size={13} strokeWidth={2.4} color="#7C3AED" />}
                  {day}
                  {isToday && <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#7C3AED', background: 'rgba(124,58,237,0.12)', padding: '2px 6px', borderRadius: 999, marginLeft: 4 }}>TODAY</span>}
                </span>
                <span style={{ fontSize: '0.88rem', color: range ? 'var(--text-1)' : 'var(--text-4)', fontWeight: 600 }}>
                  {range ?? 'Closed'}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'photos' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
          {photos.length === 0
            ? <p style={{ gridColumn: '1/-1', textAlign: 'center', color: 'var(--text-3)', padding: '2rem 0' }}>No photos yet.</p>
            : photos.map((url, i) => (
              <button key={i} onClick={() => { setPhotoIdx(i); setTab('about'); window.scrollTo({ top: 0, behavior: 'smooth' }) }} style={{ padding: 0, border: 'none', background: 'none', cursor: 'pointer', aspectRatio: '1 / 1', borderRadius: 10, overflow: 'hidden' }}>
                <img src={url} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </button>
            ))}
        </div>
      )}

      {/* Sticky action bar */}
      <div style={{
        position: 'fixed', left: 0, right: 0, bottom: 0,
        background: 'var(--glass-modal)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        borderTop: '1px solid var(--sep-2)',
        padding: '0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom))',
        display: 'flex', gap: '0.55rem', zIndex: 50,
      }}>
        <button
          onClick={toggleCheckin}
          disabled={checkingIn}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
            padding: '0.85rem',
            borderRadius: 'var(--r-lg)',
            border: myCheckinId ? 'none' : '1px solid var(--sep-2)',
            background: myCheckinId ? 'rgba(34,197,94,0.18)' : 'var(--bg-2)',
            color: myCheckinId ? '#16a34a' : 'var(--text-1)',
            fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'var(--font)',
            opacity: checkingIn ? 0.7 : 1,
          }}
        >
          {myCheckinId ? <><LogOut size={14} strokeWidth={2.2} /> Check out</> : <><LogIn size={14} strokeWidth={2.2} /> Check in</>}
        </button>
        <button
          onClick={onReserve}
          style={{
            flex: 1.6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
            padding: '0.85rem',
            borderRadius: 'var(--r-lg)',
            border: 'none',
            background: 'var(--accent)', color: 'var(--accent-fg)',
            fontWeight: 800, fontSize: '0.92rem', cursor: 'pointer', fontFamily: 'var(--font)',
          }}
        >Reserve a spot</button>
      </div>

      {/* Per-item deal claim → coupon code + QR for counter redemption */}
      {claimed && (
        <div onClick={() => setClaimed(null)} style={{ position: 'fixed', inset: 0, zIndex: 600, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-1)', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', maxWidth: 340, width: '100%', padding: '1.5rem', textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(34,197,94,0.12)', color: '#16a34a', padding: '4px 10px', borderRadius: 999, fontSize: '0.74rem', fontWeight: 800 }}><Percent size={12} strokeWidth={2.6} /> {claimed.pct}% OFF claimed</div>
            <h3 style={{ margin: '0.75rem 0 0.15rem', fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-1)' }}>{claimed.item}</h3>
            {claimed.price != null && <p style={{ margin: 0, color: 'var(--text-3)', fontSize: '0.85rem' }}>Pay <strong style={{ color: '#16a34a' }}>₹{Math.round(claimed.price * (1 - claimed.pct / 100))}</strong> <span style={{ textDecoration: 'line-through' }}>₹{claimed.price.toFixed(0)}</span></p>}
            <div style={{ margin: '1rem auto', width: 176, height: 176, background: '#fff', borderRadius: 12, padding: 8, boxSizing: 'border-box' }}>
              <img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=0&data=${encodeURIComponent(claimed.code)}`} alt="Coupon QR" style={{ width: '100%', height: '100%', display: 'block' }} />
            </div>
            <p style={{ margin: 0, fontFamily: 'monospace', fontWeight: 700, fontSize: '1.05rem', letterSpacing: '0.08em', color: 'var(--text-1)' }}>{claimed.code}</p>
            <p style={{ margin: '0.5rem 0 1rem', fontSize: '0.8rem', color: 'var(--text-3)', lineHeight: 1.5 }}>Show this at the counter — the cafe scans it to apply your discount. <strong>Valid 24h.</strong></p>
            <button onClick={() => setClaimed(null)} style={{ width: '100%', minHeight: 44, borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--text-1)', color: 'var(--bg-1)', fontFamily: 'var(--font)', fontWeight: 700, cursor: 'pointer' }}>Done</button>
          </div>
        </div>
      )}

    </motion.div>
  )
}

const carouselBtn = (side: 'left' | 'right'): React.CSSProperties => ({
  position: 'absolute', top: '50%', transform: 'translateY(-50%)',
  [side]: 10,
  width: 36, height: 36, borderRadius: '50%',
  background: 'rgba(0,0,0,0.55)', border: 'none', cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  color: '#fff',
})

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  if (diff < 60000) return 'now'
  if (diff < 3.6e6) return `${Math.floor(diff / 60000)}m`
  if (diff < 8.64e7) return `${Math.floor(diff / 3.6e6)}h`
  if (diff < 6.048e8) return `${Math.floor(diff / 8.64e7)}d`
  return `${Math.floor(diff / 6.048e8)}w`
}

export default CafeDetail
