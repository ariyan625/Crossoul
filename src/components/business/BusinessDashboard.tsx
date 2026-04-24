import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { 
  BarChart3, Users, Ticket, 
  Sparkles, Coffee, ExternalLink, Zap, CheckCircle2, AlertCircle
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

  return (
    <div style={{ padding: '1rem 0' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '3rem' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 0.8rem', background: 'rgba(123, 45, 142, 0.05)', borderRadius: '20px', color: 'var(--kindred-purple)', fontWeight: '700', fontSize: '0.8rem', marginBottom: '1rem' }}>
            <Sparkles size={14} /> <span>BUSINESS SUITE</span>
          </div>
          <h2 style={{ fontSize: '2.5rem', fontWeight: '900', letterSpacing: '-1.5px' }}>{cafe.name}</h2>
        </div>
        <button style={{ padding: '0.8rem 1.5rem', background: '#f6f7f8', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ExternalLink size={18} /> View Public Pulse
        </button>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem', marginBottom: '3rem' }}>
        <StatCard icon={<Users size={24} />} label="Live Circles" value={stats.activeReservations.toString()} />
        <StatCard icon={<Ticket size={24} />} label="Total Redemptions" value={stats.totalRedemptions.toString()} />
        <StatCard icon={<BarChart3 size={24} />} label="Community Resonance" value="Peak" color="#22c55e" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '2rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Reservation Manager */}
          <section style={{ background: 'white', padding: '2rem', borderRadius: '24px', border: '1px solid #edeff1' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Users size={20} color="var(--kindred-purple)" /> Active Circles
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {reservations.map(res => (
                <div key={res.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: '#f6f7f8', borderRadius: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800' }}>
                      {res.users?.username[0].toUpperCase()}
                    </div>
                    <div>
                      <p style={{ fontWeight: '800' }}>{res.users?.username}</p>
                      <p style={{ fontSize: '0.8rem', color: '#878a8c', fontWeight: '600' }}>{new Date(res.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {res.seats} Seats</p>
                    </div>
                  </div>
                  <div style={{ padding: '0.4rem 0.8rem', background: 'white', borderRadius: '10px', fontSize: '0.75rem', fontWeight: '800', border: '1px solid #edeff1' }}>
                    {res.status.toUpperCase()}
                  </div>
                </div>
              ))}
              {reservations.length === 0 && <p style={{ textAlign: 'center', color: '#878a8c', padding: '2rem' }}>Quiet at the moment. Pulse a new offer?</p>}
            </div>
          </section>

          {/* Timing Section from previously */}
          <section style={{ background: 'white', padding: '2rem', borderRadius: '24px', border: '1px solid #edeff1' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '800' }}>Operating Hours</h3>
              <button onClick={() => setShowTimingModal(true)} style={{ color: 'var(--kindred-purple)', fontWeight: '800', background: 'none', border: 'none', cursor: 'pointer' }}>Edit</button>
            </div>
            {Object.keys(cafe.operating_hours || {}).slice(0, 3).map(day => (
              <div key={day} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}>
                <span style={{ fontWeight: '700' }}>{day}</span>
                <span style={{ color: '#878a8c', fontWeight: '600' }}>{cafe.operating_hours[day]}</span>
              </div>
            ))}
          </section>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Redemption Tool */}
          <section style={{ background: 'black', padding: '2rem', borderRadius: '24px', color: 'white' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Zap size={20} color="#22c55e" /> Pulse Redemption
            </h3>
            <div style={{ marginBottom: '1.5rem' }}>
              <input 
                placeholder="ENTER CODE (KINDRED-XXXX)"
                value={redemptionCode}
                onChange={(e) => setRedemptionCode(e.target.value)}
                style={{ width: '100%', padding: '1.2rem', borderRadius: '16px', border: 'none', background: 'rgba(255,255,255,0.1)', color: 'white', fontWeight: '900', fontSize: '1.1rem', outline: 'none', letterSpacing: '1px' }}
              />
            </div>
            {redeemError && <p style={{ color: '#ef4444', fontSize: '0.8rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><AlertCircle size={14}/> {redeemError}</p>}
            {redeemSuccess && <p style={{ color: '#22c55e', fontSize: '0.8rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><CheckCircle2 size={14}/> Pulse captured successfully!</p>}
            <button 
              disabled={isRedeeming || !redemptionCode}
              onClick={handleRedeem}
              style={{ width: '100%', padding: '1.2rem', background: 'white', color: 'black', border: 'none', borderRadius: '16px', fontWeight: '900', cursor: 'pointer', opacity: (isRedeeming || !redemptionCode) ? 0.6 : 1 }}
            >
              {isRedeeming ? 'Validating...' : 'Capture Pulse'}
            </button>
          </section>

          <section style={{ background: 'var(--kindred-gradient)', padding: '2rem', borderRadius: '24px', color: 'white' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '1.5rem' }}>Active Reward</h3>
            <p style={{ fontSize: '2rem', fontWeight: '900' }}>{cafe.discount_percent}%</p>
            <button onClick={() => setShowCouponModal(true)} style={{ width: '100%', padding: '1rem', marginTop: '1rem', background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '12px', color: 'white', fontWeight: '800', cursor: 'pointer' }}>Update Reward</button>
          </section>
        </div>
      </div>

      {showTimingModal && <TimingModal cafeId={cafe.id} initialHours={cafe.operating_hours || {}} onClose={() => setShowTimingModal(false)} onSuccess={(updated: any) => { setCafe({ ...cafe, operating_hours: updated }); setShowTimingModal(false); }} />}
      {showCouponModal && <CouponModal cafeId={cafe.id} currentDiscount={cafe.discount_percent} onClose={() => setShowCouponModal(false)} onSuccess={(updated: any) => { setCafe({ ...cafe, discount_percent: updated }); setShowCouponModal(false); }} />}
      {showOnboarding && <CafeOnboardingModal initialData={cafe} onClose={() => setShowOnboarding(false)} onSuccess={() => { setShowOnboarding(false); fetchBusinessData(); }} />}
    </div>
  )
}

const StatCard = ({ icon, label, value, color }: { icon: any, label: string, value: string, color?: string }) => (
  <div style={{ background: 'white', padding: '1.5rem', borderRadius: '24px', border: '1px solid #edeff1', display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
    <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(123, 45, 142, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--kindred-purple)' }}>{icon}</div>
    <div>
      <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#878a8c', textTransform: 'uppercase' }}>{label}</p>
      <p style={{ fontSize: '1.5rem', fontWeight: '900', color: color || '#1c1c1c' }}>{value}</p>
    </div>
  </div>
)

export default BusinessDashboard
