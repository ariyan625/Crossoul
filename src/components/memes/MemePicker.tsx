import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Loader2, Plus, TrendingUp, Globe, GraduationCap, User, Clock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import MemeEditor from './MemeEditor'
import type { MemeTemplate } from './MemeEditor'
import MemeUploadModal from './MemeUploadModal'

interface Props {
  campusId: string | null
  onSendImage: (url: string) => void
}

type Tab = 'recent' | 'trending' | 'global' | 'campus' | 'mine'

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'recent',   label: 'Recent',   icon: <Clock          size={12} strokeWidth={2.2} /> },
  { id: 'trending', label: 'Trending', icon: <TrendingUp     size={12} strokeWidth={2.2} /> },
  { id: 'global',   label: 'Classics', icon: <Globe          size={12} strokeWidth={2.2} /> },
  { id: 'campus',   label: 'Campus',   icon: <GraduationCap  size={12} strokeWidth={2.2} /> },
  { id: 'mine',     label: 'Mine',     icon: <User           size={12} strokeWidth={2.2} /> },
]

const RECENT_KEY = 'cx:recent-memes'
const RECENT_MAX = 20

function getRecentIds(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') } catch { return [] }
}
function rememberMeme(id: string) {
  try {
    const next = [id, ...getRecentIds().filter(x => x !== id)].slice(0, RECENT_MAX)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {}
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}

const MemePicker: React.FC<Props> = ({ campusId, onSendImage }) => {
  const { user } = useAuth()
  const initialTab: Tab = getRecentIds().length > 0 ? 'recent' : 'trending'
  const [tab, setTab] = useState<Tab>(initialTab)
  const [templates, setTemplates] = useState<MemeTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<MemeTemplate | null>(null)
  const [showUpload, setShowUpload] = useState(false)
  const [seeding, setSeeding] = useState(false)

  // One-shot: if the global template count is small, pull ~100 legendary
  // templates from imgflip's public /get_memes endpoint and seed via the
  // SECURITY DEFINER RPC. Per-session flag prevents repeat work.
  const bootstrapImgflip = async () => {
    if (sessionStorage.getItem('cx:imgflip-seeded') === '1') return
    const { count } = await supabase
      .from('meme_templates')
      .select('*', { count: 'exact', head: true })
      .eq('scope', 'global')
    if ((count ?? 0) >= 80) {
      sessionStorage.setItem('cx:imgflip-seeded', '1')
      return
    }
    setSeeding(true)
    try {
      const res = await fetch('https://api.imgflip.com/get_memes')
      const json = await res.json()
      const list: { id: string; name: string; url: string }[] = json?.data?.memes ?? []
      // Insert in small parallel batches to avoid burst
      const slices = chunk(list, 10)
      for (const batch of slices) {
        await Promise.all(batch.map(m =>
          supabase.rpc('seed_imgflip_template', { p_name: m.name, p_url: m.url }),
        ))
      }
      sessionStorage.setItem('cx:imgflip-seeded', '1')
    } catch (e) {
      console.warn('[meme] imgflip bootstrap failed', e)
    } finally {
      setSeeding(false)
    }
  }

  const fetchTemplates = async () => {
    setLoading(true)
    if (tab === 'recent') {
      const ids = getRecentIds()
      if (ids.length === 0) { setTemplates([]); setLoading(false); return }
      const { data } = await supabase.from('meme_templates').select('*').in('id', ids)
      // Preserve recency order
      const map = new Map((data ?? []).map((t: any) => [t.id, t]))
      const ordered = ids.map(id => map.get(id)).filter(Boolean) as MemeTemplate[]
      setTemplates(ordered)
      setLoading(false)
      return
    }
    let q = supabase.from('meme_templates').select('*').eq('approved', true)
    if (tab === 'trending') {
      q = q.order('use_count', { ascending: false }).limit(40)
    } else if (tab === 'global') {
      q = q.eq('scope', 'global').order('name', { ascending: true })
    } else if (tab === 'campus') {
      if (!campusId) { setTemplates([]); setLoading(false); return }
      q = q.eq('scope', 'campus').eq('campus_id', campusId).order('use_count', { ascending: false })
    } else if (tab === 'mine') {
      if (!user) { setTemplates([]); setLoading(false); return }
      q = supabase.from('meme_templates').select('*').eq('uploader_id', user.id).order('created_at', { ascending: false })
    }
    const { data } = await q
    setTemplates((data as MemeTemplate[]) ?? [])
    setLoading(false)
  }

  useEffect(() => { fetchTemplates() }, [tab, campusId, user?.id])

  // Bootstrap imgflip templates once per session if pool is small
  useEffect(() => {
    if (!user) return
    bootstrapImgflip().then(() => {
      if (sessionStorage.getItem('cx:imgflip-seeded') === '1') fetchTemplates()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const canUpload = tab === 'campus' || tab === 'mine'
  const showLeader = tab === 'trending'

  const leaderboard = useMemo(() => templates.slice(0, 3).filter(t => (t.use_count ?? 0) > 0), [templates])

  return (
    <div style={{ height: 320, display: 'flex', flexDirection: 'column' }}>
      {/* Tab bar */}
      <div style={{ display: 'flex', gap: 4, padding: '0.4rem 0.5rem', borderBottom: '1px solid var(--sep-2)', overflowX: 'auto' }}>
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4,
              padding: '0.32rem 0.65rem', borderRadius: 999, border: 'none',
              background: tab === t.id ? 'var(--text-1)' : 'transparent',
              color: tab === t.id ? 'var(--bg-1)' : 'var(--text-2)',
              fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer',
              fontFamily: 'var(--font)',
            }}
          >{t.icon}{t.label}</button>
        ))}
        {canUpload && (
          <button
            onClick={() => setShowUpload(true)}
            style={{
              marginLeft: 'auto', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4,
              padding: '0.32rem 0.65rem', borderRadius: 999,
              border: '1px dashed var(--sep-2)', background: 'transparent',
              color: 'var(--text-2)', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer',
              fontFamily: 'var(--font)',
            }}
          ><Plus size={12} strokeWidth={2.2} /> Add</button>
        )}
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem', WebkitOverflowScrolling: 'touch' }}>
        {loading || seeding ? (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Loader2 size={20} className="animate-spin" color="var(--text-3)" />
            {seeding && <p style={{ fontSize: '0.72rem', color: 'var(--text-3)', fontFamily: 'var(--font)', margin: 0 }}>Loading legendary memes…</p>}
          </div>
        ) : templates.length === 0 ? (
          <EmptyState
            tab={tab}
            onAdd={() => setShowUpload(true)}
            canUpload={canUpload}
          />
        ) : (
          <>
            {showLeader && leaderboard.length > 0 && (
              <div style={{ marginBottom: '0.5rem' }}>
                <p style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--text-3)', letterSpacing: '0.06em', textTransform: 'uppercase', margin: '0 0 0.4rem 0.25rem' }}>
                  Top this week
                </p>
                <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '0 0.25rem 0.5rem', WebkitOverflowScrolling: 'touch' }}>
                  {leaderboard.map((t, i) => (
                    <button key={t.id} onClick={() => setEditing(t)} style={leaderBtn}>
                      <img src={t.image_url} alt={t.name} style={{ width: '100%', height: 64, objectFit: 'cover', display: 'block', borderRadius: 8 }} />
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.25rem 0.45rem 0.35rem' }}>
                        <span style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--text-1)' }}>#{i + 1}</span>
                        <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)' }}>{t.use_count}×</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
              {templates.map(t => (
                <button key={t.id} onClick={() => setEditing(t)} style={gridBtn}>
                  <img
                    src={t.image_url}
                    alt={t.name}
                    loading="lazy"
                    style={{ width: '100%', height: 80, objectFit: 'cover', display: 'block', borderRadius: 6 }}
                    onError={e => { (e.currentTarget.closest('button') as HTMLElement | null)?.style.setProperty('display', 'none') }}
                  />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {editing && (
        <MemeEditor
          template={editing}
          onClose={() => setEditing(null)}
          onSend={url => { rememberMeme(editing.id); setEditing(null); onSendImage(url) }}
        />
      )}
      {showUpload && (
        <MemeUploadModal
          campusId={campusId}
          onClose={() => setShowUpload(false)}
          onUploaded={() => { setShowUpload(false); fetchTemplates() }}
        />
      )}
    </div>
  )
}

const EmptyState: React.FC<{ tab: Tab; onAdd: () => void; canUpload: boolean }> = ({ tab, onAdd, canUpload }) => (
  <div style={{ padding: '2rem 1rem', textAlign: 'center', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
    <p style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-1)', margin: 0 }}>
      {tab === 'recent' ? 'No recent memes' : tab === 'campus' ? 'No campus memes yet' : tab === 'mine' ? 'No uploads yet' : 'No memes here'}
    </p>
    <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', margin: 0, maxWidth: 220 }}>
      {tab === 'recent' ? 'Make a meme and it shows up here for quick reuse.' : tab === 'campus' ? 'Be the first to drop a template for your campus.' : tab === 'mine' ? 'Templates you upload show up here.' : 'Try a different tab.'}
    </p>
    {canUpload && (
      <button onClick={onAdd} style={{
        marginTop: '0.4rem', padding: '0.45rem 0.9rem',
        borderRadius: 'var(--r-lg)', border: '1px solid var(--text-1)',
        background: 'var(--text-1)', color: 'var(--bg-1)',
        fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer',
        display: 'inline-flex', alignItems: 'center', gap: 5,
      }}><Plus size={12} strokeWidth={2.2} /> Upload one</button>
    )}
  </div>
)

const gridBtn: React.CSSProperties = {
  padding: 0, border: 'none', background: 'none', cursor: 'pointer',
  borderRadius: 6, overflow: 'hidden',
}
const leaderBtn: React.CSSProperties = {
  flexShrink: 0, width: 96, padding: 0, border: '1px solid var(--sep-2)',
  background: 'var(--bg-2)', cursor: 'pointer', borderRadius: 10, overflow: 'hidden',
}

export default MemePicker
