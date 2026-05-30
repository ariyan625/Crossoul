import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, X, UserCheck, Clock, Calendar, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../shared/Toast'

interface Res {
  id: string; scheduled_at: string; seats: number
  status: 'confirmed' | 'cancelled' | 'completed' | 'no_show'
  user_id: string
  users?: { username: string | null; avatar_url: string | null }
}

const fTime = (iso: string) => { const d = new Date(iso); const h = d.getHours(); return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}` }
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
const fDay = (iso: string) => {
  const d = new Date(iso); const t = new Date(); const tom = new Date(); tom.setDate(t.getDate() + 1)
  if (sameDay(d, t)) return 'Today'; if (sameDay(d, tom)) return 'Tomorrow'
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
}

const MenuTabFilters = ['Upcoming', 'Today', 'Past'] as const

const ReservationsTab: React.FC<{ cafeId: string }> = ({ cafeId }) => {
  const { showToast } = useToast()
  const [rows, setRows] = useState<Res[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<typeof MenuTabFilters[number]>('Upcoming')

  const fetch = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase.from('reservations')
      .select('id, scheduled_at, seats, status, user_id')
      .eq('cafe_id', cafeId).order('scheduled_at', { ascending: true })
    const list = (data ?? []) as Res[]
    const ids = Array.from(new Set(list.map(r => r.user_id)))
    if (ids.length) {
      const { data: us } = await supabase.from('users').select('id, username, avatar_url').in('id', ids)
      const m = new Map((us ?? []).map((u: any) => [u.id, u]))
      list.forEach(r => { r.users = m.get(r.user_id) })
    }
    setRows(list); setLoading(false)
  }, [cafeId])

  useEffect(() => {
    fetch()
    const ch = supabase.channel('cafe-res').on('postgres_changes', { event: '*', schema: 'public', table: 'reservations', filter: `cafe_id=eq.${cafeId}` }, () => fetch()).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [fetch, cafeId])

  const setStatus = async (id: string, status: Res['status']) => {
    setRows(prev => prev.map(r => r.id === id ? { ...r, status } : r))
    const { error } = await supabase.from('reservations').update({ status }).eq('id', id)
    if (error) { showToast('Update failed', 'error'); fetch() }
  }

  const shown = useMemo(() => {
    const now = Date.now(); const today = new Date()
    return rows.filter(r => {
      const t = new Date(r.scheduled_at)
      if (filter === 'Today') return sameDay(t, today) && r.status !== 'cancelled'
      if (filter === 'Past') return t.getTime() < now || r.status === 'completed' || r.status === 'no_show'
      return t.getTime() >= now && r.status === 'confirmed'
    })
  }, [rows, filter])

  return (
    <div className="cx-cafe-pad" style={{ paddingBottom: '6rem' }}>
      <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-1)', letterSpacing: '-0.02em' }}>Reservations</h2>
      <div style={{ display: 'flex', gap: 4, background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)', padding: 3, marginBottom: '1rem' }}>
        {MenuTabFilters.map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{ flex: 1, minHeight: 38, border: 'none', borderRadius: 8, background: filter === f ? 'var(--text-1)' : 'transparent', color: filter === f ? 'var(--bg-1)' : 'var(--text-2)', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}>{f}</button>
        ))}
      </div>

      {loading ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-3)' }}>Loading…</div>
        : shown.length === 0 ? (
          <div className="cx-card" style={{ padding: '2rem 1.25rem', borderRadius: 'var(--r-xl)', textAlign: 'center', color: 'var(--text-3)' }}>No {filter.toLowerCase()} reservations.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {shown.map(r => (
              <div key={r.id} className="cx-card" style={{ borderRadius: 'var(--r-xl)', padding: '0.875rem 1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ width: 42, height: 42, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: r.users?.avatar_url ? '#000' : 'var(--text-1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg-1)', fontWeight: 800 }}>
                    {r.users?.avatar_url ? <img src={r.users.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (r.users?.username ?? '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-1)', fontSize: '0.92rem' }}>@{r.users?.username ?? 'someone'}</div>
                    <div style={{ display: 'flex', gap: '0.7rem', fontSize: '0.76rem', color: 'var(--text-3)', marginTop: 2 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Calendar size={11} /> {fDay(r.scheduled_at)}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Clock size={11} /> {fTime(r.scheduled_at)}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Users size={11} /> {r.seats}</span>
                    </div>
                  </div>
                  {r.status !== 'confirmed' && (
                    <span style={{ fontSize: '0.66rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-3)', background: 'var(--bg-3)', padding: '3px 8px', borderRadius: 999 }}>{r.status.replace('_', ' ')}</span>
                  )}
                </div>
                {r.status === 'confirmed' && new Date(r.scheduled_at).getTime() < Date.now() + 864e5 && (
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.7rem' }}>
                    <button onClick={() => setStatus(r.id, 'completed')} style={{ flex: 1, minHeight: 38, borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--text-1)', color: 'var(--bg-1)', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}><UserCheck size={14} /> Seated</button>
                    <button onClick={() => setStatus(r.id, 'no_show')} style={{ minHeight: 38, padding: '0 0.9rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--text-2)', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}>No-show</button>
                    <button onClick={() => setStatus(r.id, 'cancelled')} title="Cancel" style={{ width: 38, minHeight: 38, borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--red)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><X size={15} /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
    </div>
  )
}

export default ReservationsTab
