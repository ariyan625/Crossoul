import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'

import { 
  BarChart3, Users, Ticket, 
  Sparkles, Coffee, Zap, CheckCircle2, AlertCircle,
  ImagePlus, Camera, Edit3, X as XIcon, Plus
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import CafeOnboardingModal from './CafeOnboardingModal'
import TimingModal from '../shared/TimingModal'
import CouponModal from '../shared/CouponModal'

interface Cafe {
  id: string
  name: string
  owner_id: string
  discount_percent: number
  operating_hours: Record<string, string>
  cover_url?: string
  photos?: string[]
}

interface Reservation {
  id: string
  scheduled_at: string
  seats: number
  status: string
  users: {
    username: string
    avatar_url: string | null
  }
}

const BusinessDashboard: React.FC = () => {
  const { user } = useAuth()
  const [cafe, setCafe] = useState<Cafe | null>(null)
  const [stats, setStats] = useState({ activeReservations: 0, totalRedemptions: 0 })
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [showTimingModal, setShowTimingModal] = useState(false)
  const [showCouponModal, setShowCouponModal] = useState(false)
  const [redemptionCode, setRedemptionCode] = useState('')
  const [isRedeeming, setIsRedeeming] = useState(false)
  const [redeemError, setRedeemError] = useState<string | null>(null)
  const [redeemSuccess, setRedeemSuccess] = useState(false)
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [uploadingPhotos, setUploadingPhotos] = useState(false)

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const uploadFile = async (file: File) => {
    if (!user) return null
    const ext = file.name.split('.').pop()
    const name = `${user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const { error } = await supabase.storage.from('cafe-media').upload(name, file)
    if (error) { console.warn('Upload error', error); return null }
    return supabase.storage.from('cafe-media').getPublicUrl(name).data.publicUrl
  }

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !cafe) return
    setUploadingCover(true)
    const url = await uploadFile(file)
    if (url) {
      await supabase.from('cafes').update({ cover_url: url }).eq('id', cafe.id)
      setCafe({ ...cafe, cover_url: url })
    }
    setUploadingCover(false)
  }

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || !cafe) return
    setUploadingPhotos(true)
    const urls: string[] = []
    for (let i = 0; i < files.length; i++) {
      const url = await uploadFile(files[i])
      if (url) urls.push(url)
    }
    const updated = [...(cafe.photos || []), ...urls]
    await supabase.from('cafes').update({ photos: updated }).eq('id', cafe.id)
    setCafe({ ...cafe, photos: updated })
    setUploadingPhotos(false)
  }

  const removePhoto = async (index: number) => {
    if (!cafe?.photos) return
    const updated = cafe.photos.filter((_: string, i: number) => i !== index)
    await supabase.from('cafes').update({ photos: updated }).eq('id', cafe.id)
    setCafe({ ...cafe, photos: updated })
  }

  useEffect(() => {
    if (user) {
      fetchBusinessData()
      
      const channel = supabase
        .channel('business-updates')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cafes', filter: `owner_id=eq.${user.id}` }, (payload: any) => {
          if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') setCafe(payload.new as Cafe)
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, () => fetchBusinessData())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'coupons' }, () => fetchBusinessData())
        .subscribe()

      return () => { supabase.removeChannel(channel) }
    }
  }, [user])

  const fetchBusinessData = async () => {
    setLoading(true)
    const { data: cafeData } = await supabase.from('cafes').select('*').eq('owner_id', user?.id).maybeSingle()

    if (cafeData) {
      setCafe(cafeData as Cafe)
      
      // Fetch Reservations
      const { data: resData } = await supabase
        .from('reservations')
        .select(`
          id, scheduled_at, seats, status,
          users ( username, avatar_url )
        `)
        .eq('cafe_id', cafeData.id)
        .order('scheduled_at', { ascending: true })
      
      if (resData) {
        const typedReservations = (resData as any[]).map(res => ({
          ...res,
          users: Array.isArray(res.users) ? res.users[0] : res.users
        }))
        setReservations(typedReservations)
      }

      // Stats
      const { count: resCount } = await supabase.from('reservations').select('*', { count: 'exact', head: true }).eq('cafe_id', cafeData.id).eq('status', 'confirmed')
      const { count: coupCount } = await supabase.from('coupons').select('*', { count: 'exact', head: true }).eq('cafe_id', cafeData.id).eq('is_redeemed', true)
      setStats({ activeReservations: resCount || 0, totalRedemptions: coupCount || 0 })
    }
    setLoading(false)
  }

  const handleRedeem = async () => {
    if (!redemptionCode || !cafe) return
    setIsRedeeming(true)
    setRedeemError(null)
    setRedeemSuccess(false)

    const { data: coupon, error: fetchError } = await supabase
      .from('coupons')
      .select('*')
      .eq('code', redemptionCode.toUpperCase())
      .eq('cafe_id', cafe.id)
      .maybeSingle()

    if (fetchError || !coupon) {
      setRedeemError('Invalid coupon code sequence.')
    } else if (coupon.is_redeemed) {
      setRedeemError('This pulse has already been captured.')
    } else {
      const { error: updateError } = await supabase
        .from('coupons')
        .update({ is_redeemed: true })
        .eq('id', coupon.id)

      if (!updateError) {
        setRedeemSuccess(true)
        setRedemptionCode('')
        fetchBusinessData()
        setTimeout(() => setRedeemSuccess(false), 3000)
      } else {
        setRedeemError(updateError.message)
      }
    }
    setIsRedeeming(false)
  }

  if (loading) return <div style={{ padding: '4rem', textAlign: 'center', color: '#878a8c' }}>Syncing Pulse Node...</div>

  if (!cafe) return (
    <div style={{ padding: '4rem', textAlign: 'center', background: '#f6f7f8', borderRadius: '32px', border: '2px dashed #edeff1' }}>
      <Coffee size={48} color="#878a8c" style={{ marginBottom: '1.5rem', opacity: 0.5 }} />
      <h3 style={{ fontSize: '1.5rem', fontWeight: '900', marginBottom: '1rem' }}>No Active Cafe Listing</h3>
      <button onClick={() => setShowOnboarding(true)} style={{ padding: '1rem 2rem', background: 'black', color: 'white', border: 'none', borderRadius: '16px', fontWeight: '800', cursor: 'pointer' }}>
        Create Initial Cafe Listing
      </button>
      {showOnboarding && <CafeOnboardingModal onClose={() => setShowOnboarding(false)} onSuccess={() => { setShowOnboarding(false); fetchBusinessData(); }} />}
    </div>
  )

  const cardStyle: React.CSSProperties = {
    background: 'var(--bg-2)', borderRadius: 'var(--r-xl)',
    border: '1px solid var(--sep-2)', overflow: 'hidden',
  }
  const sectionTitle: React.CSSProperties = {
    fontSize: '0.9rem', fontWeight: '700', color: 'var(--text-1)',
    letterSpacing: 'var(--tracking)', display: 'flex', alignItems: 'center', gap: '0.5rem',
    marginBottom: '1rem',
  }

  return (
    <div style={{ padding: isMobile ? '0.5rem 0' : '1rem 0', maxWidth: 960, margin: '0 auto' }}>

      {/* ── Hero Header ── */}
      <div style={{
        position: 'relative', borderRadius: 'var(--r-xl)', overflow: 'hidden',
        height: isMobile ? 200 : 260, marginBottom: '1.5rem',
        background: cafe.cover_url ? 'var(--bg-3)' : 'linear-gradient(135deg, var(--bg-3) 0%, var(--bg-4) 100%)',
      }}>
        {cafe.cover_url && <img src={cafe.cover_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.1) 60%, transparent 100%)',
          display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
          padding: isMobile ? '1rem' : '1.5rem',
        }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.25rem 0.6rem', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)', borderRadius: 'var(--r-pill)', marginBottom: '0.5rem', width: 'fit-content' }}>
            <Sparkles size={12} color="#fff" /><span style={{ fontSize: '0.65rem', fontWeight: '700', color: '#fff', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Business Suite</span>
          </div>
          <h2 style={{ fontSize: isMobile ? '1.5rem' : '2rem', fontWeight: '800', color: '#fff', letterSpacing: '-0.5px', margin: 0 }}>{cafe.name}</h2>
        </div>
        <label style={{
          position: 'absolute', top: isMobile ? '0.75rem' : '1rem', right: isMobile ? '0.75rem' : '1rem',
          background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(8px)', borderRadius: 'var(--r-pill)',
          padding: '0.4rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.35rem',
          cursor: 'pointer', color: '#fff', fontSize: '0.75rem', fontWeight: '600',
          border: '1px solid rgba(255,255,255,0.15)', transition: 'background 0.2s',
        }}>
          <Camera size={14} />{uploadingCover ? 'Uploading…' : 'Update Cover'}
          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleCoverUpload} />
        </label>
      </div>

      {/* ── Gallery Strip ── */}
      <div style={{ ...cardStyle, padding: '1rem', marginBottom: '1.5rem' }}>
        <div style={{ ...sectionTitle, marginBottom: '0.75rem' }}><ImagePlus size={16} /> Gallery</div>
        <div style={{ display: 'flex', gap: '0.625rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
          {(cafe.photos || []).map((url: string, i: number) => (
            <div key={i} style={{ position: 'relative', flexShrink: 0 }}>
              <img src={url} alt="" style={{ width: isMobile ? 80 : 100, height: isMobile ? 80 : 100, borderRadius: 'var(--r-lg)', objectFit: 'cover', display: 'block' }} />
              <button onClick={() => removePhoto(i)} style={{
                position: 'absolute', top: 4, right: 4, width: 20, height: 20,
                borderRadius: '50%', background: 'rgba(0,0,0,0.6)', border: 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', padding: 0,
              }}><XIcon size={10} /></button>
            </div>
          ))}
          <label style={{
            width: isMobile ? 80 : 100, height: isMobile ? 80 : 100, borderRadius: 'var(--r-lg)',
            border: '2px dashed var(--sep-2)', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: '0.25rem', cursor: 'pointer',
            color: 'var(--text-3)', flexShrink: 0, transition: 'border-color 0.2s',
          }}>
            <Plus size={18} />
            <span style={{ fontSize: '0.65rem', fontWeight: '600' }}>{uploadingPhotos ? 'Adding…' : 'Add'}</span>
            <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handleGalleryUpload} />
          </label>
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: '0.875rem', marginBottom: '1.5rem' }}>
        {[
          { icon: <Users size={20} />, label: 'Live Circles', value: stats.activeReservations.toString() },
          { icon: <Ticket size={20} />, label: 'Redemptions', value: stats.totalRedemptions.toString() },
          { icon: <BarChart3 size={20} />, label: 'Resonance', value: 'Peak', color: 'var(--green)' },
        ].map((s, i) => (
          <div key={i} style={{ ...cardStyle, padding: '1.125rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: 40, height: 40, borderRadius: 'var(--r-lg)', background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)', flexShrink: 0 }}>{s.icon}</div>
            <div>
              <p style={{ fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.15rem' }}>{s.label}</p>
              <p style={{ fontSize: '1.25rem', fontWeight: '800', color: s.color || 'var(--text-1)', letterSpacing: '-0.5px' }}>{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Main Grid ── */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.5fr 1fr', gap: '1rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          {/* Reservations */}
          <section style={{ ...cardStyle, padding: '1.25rem' }}>
            <div style={sectionTitle}><Users size={16} color="var(--text-2)" /> Active Circles</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              {reservations.map(res => (
                <div key={res.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', background: 'var(--bg-3)', borderRadius: 'var(--r-lg)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--bg-4)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.85rem', color: 'var(--text-1)' }}>{res.users?.username?.[0]?.toUpperCase()}</div>
                    <div>
                      <p style={{ fontWeight: '600', fontSize: '0.875rem', color: 'var(--text-1)' }}>{res.users?.username}</p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontWeight: '500' }}>{new Date(res.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {res.seats} Seats</p>
                    </div>
                  </div>
                  <span style={{ padding: '0.25rem 0.6rem', background: 'var(--bg-2)', borderRadius: 'var(--r-pill)', fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-2)', border: '1px solid var(--sep-2)' }}>{res.status.toUpperCase()}</span>
                </div>
              ))}
              {reservations.length === 0 && <p style={{ textAlign: 'center', color: 'var(--text-3)', padding: '2rem', fontSize: '0.85rem' }}>No active circles at the moment.</p>}
            </div>
          </section>

          {/* Operating Hours */}
          <section style={{ ...cardStyle, padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={sectionTitle}><Edit3 size={15} color="var(--text-2)" /> Operating Hours</div>
              <button onClick={() => setShowTimingModal(true)} style={{ color: 'var(--accent)', fontWeight: '600', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.8rem', fontFamily: 'var(--font)' }}>Edit</button>
            </div>
            {Object.keys(cafe.operating_hours || {}).slice(0, 5).map(day => (
              <div key={day} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0', borderBottom: '1px solid var(--sep-2)' }}>
                <span style={{ fontWeight: '600', fontSize: '0.82rem', color: 'var(--text-1)' }}>{day}</span>
                <span style={{ color: 'var(--text-3)', fontSize: '0.82rem', fontWeight: '500' }}>{cafe.operating_hours[day]}</span>
              </div>
            ))}
          </section>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          {/* Redemption */}
          <section style={{ background: 'var(--accent)', padding: '1.25rem', borderRadius: 'var(--r-xl)', color: 'var(--accent-fg)' }}>
            <div style={{ ...sectionTitle, color: 'var(--accent-fg)', marginBottom: '1rem' }}><Zap size={16} /> Pulse Redemption</div>
            <input placeholder="ENTER CODE" value={redemptionCode} onChange={e => setRedemptionCode(e.target.value)} style={{
              width: '100%', padding: '0.875rem', borderRadius: 'var(--r-lg)', border: 'none',
              background: 'rgba(255,255,255,0.12)', color: 'var(--accent-fg)', fontWeight: '700',
              fontSize: '0.95rem', outline: 'none', letterSpacing: '0.5px', fontFamily: 'var(--font)', marginBottom: '0.75rem',
            }} />
            {redeemError && <p style={{ color: '#fca5a5', fontSize: '0.78rem', fontWeight: '600', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}><AlertCircle size={13} />{redeemError}</p>}
            {redeemSuccess && <p style={{ color: '#86efac', fontSize: '0.78rem', fontWeight: '600', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}><CheckCircle2 size={13} />Captured!</p>}
            <button disabled={isRedeeming || !redemptionCode} onClick={handleRedeem} style={{
              width: '100%', padding: '0.875rem', background: 'var(--accent-fg)', color: 'var(--accent)',
              border: 'none', borderRadius: 'var(--r-lg)', fontWeight: '700', cursor: 'pointer',
              opacity: (isRedeeming || !redemptionCode) ? 0.5 : 1, fontFamily: 'var(--font)', fontSize: '0.875rem',
            }}>{isRedeeming ? 'Validating…' : 'Capture Pulse'}</button>
          </section>

          {/* Active Reward */}
          <section style={{ ...cardStyle, padding: '1.25rem', textAlign: 'center' }}>
            <p style={{ fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>Active Reward</p>
            <p style={{ fontSize: '2.5rem', fontWeight: '900', color: 'var(--text-1)', letterSpacing: '-1px' }}>{cafe.discount_percent}%</p>
            <button onClick={() => setShowCouponModal(true)} style={{
              width: '100%', padding: '0.75rem', marginTop: '0.75rem',
              background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
              borderRadius: 'var(--r-lg)', color: 'var(--text-1)', fontWeight: '600',
              cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.82rem',
              transition: 'background 0.2s',
            }}>Update Reward</button>
          </section>

          {/* Edit Listing */}
          <button onClick={() => setShowOnboarding(true)} style={{
            width: '100%', padding: '0.875rem', background: 'var(--bg-2)', color: 'var(--text-1)',
            border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)', fontWeight: '600',
            cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.85rem',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
          }}><Edit3 size={15} />Edit Cafe Details</button>
        </div>
      </div>

      {showTimingModal && <TimingModal cafeId={cafe.id} initialHours={cafe.operating_hours || {}} onClose={() => setShowTimingModal(false)} onSuccess={(updated: any) => { setCafe({ ...cafe, operating_hours: updated }); setShowTimingModal(false); }} />}
      {showCouponModal && <CouponModal cafeId={cafe.id} currentDiscount={cafe.discount_percent} onClose={() => setShowCouponModal(false)} onSuccess={(updated: any) => { setCafe({ ...cafe, discount_percent: updated }); setShowCouponModal(false); }} />}
      {showOnboarding && <CafeOnboardingModal initialData={cafe} onClose={() => setShowOnboarding(false)} onSuccess={() => { setShowOnboarding(false); fetchBusinessData(); }} />}
    </div>
  )
}

export default BusinessDashboard
