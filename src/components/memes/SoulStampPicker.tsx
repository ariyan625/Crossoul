import React, { useEffect, useState } from 'react'
import { Pencil, Plus, BookmarkPlus, BookmarkCheck, Loader2, Trash2, Clock } from 'lucide-react'
import { SOUL_STAMPS, stampMessageBody, communityStampMessageBody } from '../../lib/soulStamps'
import type { SoulStamp } from '../../lib/soulStamps'
import ChatStampCard from './ChatStampCard'
import StampEditModal from './StampEditModal'
import StampBuilder from './StampBuilder'
import {
  useSavedStamps, toggleSavedStamp, isStampSaved, toSoulStamp, fetchCommunityStamp,
  type CommunityStampRow,
} from '../../hooks/useCommunityStamps'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import {
  getRecentStamps, rememberStamp, RECENT_STAMPS_EVENT,
  type StampRef,
} from '../../lib/stampRecents'

interface Props {
  onSend: (textPayload: string) => void
}

type TabKey = 'recent' | 'builtin' | 'community' | 'mine'
const TABS: { id: TabKey; label: string; icon?: React.ReactNode }[] = [
  { id: 'recent',    label: 'Recent',    icon: <Clock size={12} strokeWidth={2.2} /> },
  { id: 'builtin',   label: 'Built-in'  },
  { id: 'community', label: 'Community' },
  { id: 'mine',      label: 'Mine'      },
]

const CATEGORIES: { id: SoulStamp['category']; label: string }[] = [
  { id: 'mood',   label: 'Mood' },   { id: 'energy', label: 'Energy' },
  { id: 'study',  label: 'Study' },  { id: 'campus', label: 'Campus' },
  { id: 'social', label: 'Social' }, { id: 'love',   label: 'Love' },
  { id: 'drama',  label: 'Drama' },  { id: 'wins',   label: 'Wins' },
  { id: 'broke',  label: 'Money' },  { id: 'food',   label: 'Food' },
]

const SoulStampPicker: React.FC<Props> = ({ onSend }) => {
  const { user } = useAuth()
  // Default to Recent if user has history, else Built-in
  const [tab, setTab] = useState<TabKey>(() => getRecentStamps().length > 0 ? 'recent' : 'builtin')
  const [cat, setCat] = useState<SoulStamp['category']>('mood')

  // Wrap onSend so every dispatch is recorded for the Recent tab.
  const sendBuiltin = (s: SoulStamp, payload: string) => {
    rememberStamp({ kind: 'builtin', id: s.id })
    onSend(payload)
  }
  const sendCommunityRef = (id: string, payload: string) => {
    rememberStamp({ kind: 'community', id })
    onSend(payload)
  }
  const [editing, setEditing] = useState<SoulStamp | null>(null)
  const [building, setBuilding] = useState(false)
  const [editingCommunity, setEditingCommunity] = useState<{ id: string; stamp: SoulStamp } | null>(null)

  // Built-in filtered by category
  const builtIns = SOUL_STAMPS.filter(s => s.category === cat)

  // Community tab data
  const [communityRows, setCommunityRows] = useState<CommunityStampRow[]>([])
  const [loadingCommunity, setLoadingCommunity] = useState(false)
  useEffect(() => {
    if (tab !== 'community') return
    setLoadingCommunity(true)
    supabase.from('community_stamps')
      .select('*').eq('is_public', true).eq('category', cat)
      .order('use_count', { ascending: false }).limit(60)
      .then(({ data }) => { setCommunityRows((data as CommunityStampRow[]) ?? []); setLoadingCommunity(false) })
  }, [tab, cat])

  // Recent tab data: resolve refs to live stamps (built-ins inline, community via cache)
  const [recents, setRecents] = useState<Array<{ ref: StampRef; stamp: SoulStamp | null; row?: CommunityStampRow }>>([])
  useEffect(() => {
    const load = async () => {
      const refs = getRecentStamps()
      const resolved = await Promise.all(refs.map(async ref => {
        if (ref.kind === 'builtin') {
          const stamp = SOUL_STAMPS.find(s => s.id === ref.id) ?? null
          return { ref, stamp }
        }
        const row = await fetchCommunityStamp(ref.id)
        return { ref, stamp: row ? toSoulStamp(row) : null, row: row ?? undefined }
      }))
      setRecents(resolved.filter(r => !!r.stamp) as any)
    }
    load()
    window.addEventListener(RECENT_STAMPS_EVENT, load)
    window.addEventListener('storage', load)
    return () => {
      window.removeEventListener(RECENT_STAMPS_EVENT, load)
      window.removeEventListener('storage', load)
    }
  }, [tab])

  // Mine tab data: saved + own creations merged (unique)
  const { rows: savedRows, refresh: refreshSaved } = useSavedStamps()
  const [myCreations, setMyCreations] = useState<CommunityStampRow[]>([])
  useEffect(() => {
    if (tab !== 'mine' || !user) return
    supabase.from('community_stamps').select('*').eq('creator_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setMyCreations((data as CommunityStampRow[]) ?? []))
  }, [tab, user?.id, building])
  const mineRows: CommunityStampRow[] = (() => {
    const map = new Map<string, CommunityStampRow>()
    myCreations.forEach(r => map.set(r.id, r))
    savedRows.forEach(r => map.set(r.id, r))
    return Array.from(map.values())
  })()

  const sendCommunity = async (row: CommunityStampRow) => {
    supabase.rpc('bump_community_stamp_use', { p_id: row.id }).then(() => {})
    sendCommunityRef(row.id, communityStampMessageBody(row.id))
  }

  const deleteMyStamp = async (id: string) => {
    if (!confirm('Delete this stamp permanently?')) return
    await supabase.from('community_stamps').delete().eq('id', id)
    setMyCreations(prev => prev.filter(r => r.id !== id))
  }

  return (
    <div style={{ height: 360, display: 'flex', flexDirection: 'column' }}>
      {/* Top tab row */}
      <div style={{ display: 'flex', gap: 4, padding: '0.4rem 0.5rem', borderBottom: '1px solid var(--sep-2)' }}>
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              flex: 1, padding: '0.36rem 0.5rem', borderRadius: 999,
              border: 'none',
              background: tab === t.id ? 'var(--text-1)' : 'transparent',
              color: tab === t.id ? 'var(--bg-1)' : 'var(--text-2)',
              fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer',
              fontFamily: 'var(--font)',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4,
            }}
          >{t.icon}{t.label}</button>
        ))}
      </div>

      {/* Category bar (built-in + community) */}
      {(tab === 'builtin' || tab === 'community') && (
        <div style={{ display: 'flex', gap: 4, padding: '0.4rem 0.5rem', borderBottom: '1px solid var(--sep-2)', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          {CATEGORIES.map(c => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              style={{
                flexShrink: 0, padding: '0.3rem 0.7rem', borderRadius: 999,
                border: 'none',
                background: cat === c.id ? 'var(--bg-3)' : 'transparent',
                color: cat === c.id ? 'var(--text-1)' : 'var(--text-3)',
                fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer',
                fontFamily: 'var(--font)',
              }}
            >{c.label}</button>
          ))}
        </div>
      )}

      {/* Build CTA — visible on Community + Mine */}
      {(tab === 'community' || tab === 'mine') && (
        <button
          onClick={() => setBuilding(true)}
          style={{
            margin: '8px 10px 0', padding: '0.55rem 0.85rem', borderRadius: 12,
            border: '1px dashed var(--sep)', background: 'transparent',
            color: 'var(--text-1)', fontWeight: 700, fontSize: '0.78rem',
            cursor: 'pointer', fontFamily: 'var(--font)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}
        >
          <Plus size={14} strokeWidth={2.2} /> Build a new stamp
        </button>
      )}

      <p style={{
        fontSize: '0.62rem', color: 'var(--text-3)', textAlign: 'center',
        padding: '0.4rem 0.5rem 0', margin: 0, fontFamily: 'var(--font)',
        letterSpacing: '0.05em',
      }}>
        Tap to send {tab === 'builtin' ? '· pencil to customize' : tab === 'community' ? '· bookmark to add to Mine' : ''}
      </p>

      {/* Grid */}
      <div style={{
        flex: 1, overflowY: 'auto',
        display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)',
        gap: 14, padding: '12px 12px 18px',
        WebkitOverflowScrolling: 'touch',
        justifyItems: 'center',
      }}>
        {tab === 'recent' && (
          recents.length === 0
            ? <EmptyCell>No recent stamps yet. Send one and it lands here for quick reuse.</EmptyCell>
            : recents.map(({ ref, stamp, row }, i) => {
                if (!stamp) return null
                const onTap = () => {
                  if (ref.kind === 'builtin') {
                    sendBuiltin(stamp, stampMessageBody(stamp))
                  } else {
                    if (row) supabase.rpc('bump_community_stamp_use', { p_id: ref.id }).then(() => {})
                    sendCommunityRef(ref.id, communityStampMessageBody(ref.id))
                  }
                }
                return (
                  <Tile
                    key={`${ref.kind}:${ref.id}:${i}`}
                    stamp={stamp}
                    onTap={onTap}
                    cornerAction={ref.kind === 'community' && row
                      ? {
                          icon: isStampSaved(row.id) ? <BookmarkCheck size={13} strokeWidth={2.2} /> : <BookmarkPlus size={13} strokeWidth={2.2} />,
                          label: isStampSaved(row.id) ? 'Remove from Mine' : 'Add to Mine',
                          tint: isStampSaved(row.id) ? '#10B981' : undefined,
                          onClick: () => { toggleSavedStamp(row.id); refreshSaved() },
                        }
                      : { icon: <Pencil size={13} strokeWidth={2.2} />, label: `Customize ${stamp.label}`, onClick: () => setEditing(stamp) }
                    }
                  />
                )
              })
        )}

        {tab === 'builtin' && builtIns.map(stamp => (
          <Tile key={stamp.id} stamp={stamp}
            onTap={() => sendBuiltin(stamp, stampMessageBody(stamp))}
            cornerAction={{
              icon: <Pencil size={13} strokeWidth={2.2} />,
              label: `Customize ${stamp.label}`,
              onClick: () => setEditing(stamp),
            }}
          />
        ))}

        {tab === 'community' && (
          loadingCommunity ? <SpinnerCell /> :
          communityRows.length === 0
            ? <EmptyCell>Nothing in <b>{cat}</b> yet. Build one!</EmptyCell>
            : communityRows.map(row => {
                const saved = isStampSaved(row.id)
                const stamp = toSoulStamp(row)
                return (
                  <Tile key={row.id} stamp={stamp}
                    onTap={() => sendCommunity(row)}
                    cornerAction={{
                      icon: saved ? <BookmarkCheck size={13} strokeWidth={2.2} /> : <BookmarkPlus size={13} strokeWidth={2.2} />,
                      label: saved ? 'Remove from Mine' : 'Add to Mine',
                      tint: saved ? '#10B981' : undefined,
                      onClick: () => { toggleSavedStamp(row.id); refreshSaved() },
                    }}
                    extraCorner={{
                      icon: <Pencil size={13} strokeWidth={2.2} />,
                      label: `Customize ${row.label}`,
                      onClick: () => setEditingCommunity({ id: row.id, stamp }),
                    }}
                  />
                )
              })
        )}

        {tab === 'mine' && (
          mineRows.length === 0
            ? <EmptyCell>Build a stamp or save one from Community.</EmptyCell>
            : mineRows.map(row => {
                const stamp = toSoulStamp(row)
                const isMine = row.creator_id === user?.id
                return (
                  <Tile key={row.id} stamp={stamp}
                    onTap={() => sendCommunity(row)}
                    cornerAction={isMine
                      ? { icon: <Trash2 size={13} strokeWidth={2.2} />, label: 'Delete stamp', tint: '#EF4444', onClick: () => deleteMyStamp(row.id) }
                      : { icon: <BookmarkCheck size={13} strokeWidth={2.2} />, label: 'Remove from Mine', tint: '#10B981', onClick: () => { toggleSavedStamp(row.id); refreshSaved() } }
                    }
                    extraCorner={{
                      icon: <Pencil size={13} strokeWidth={2.2} />,
                      label: `Customize ${row.label}`,
                      onClick: () => setEditingCommunity({ id: row.id, stamp }),
                    }}
                  />
                )
              })
        )}
      </div>

      {editing && (
        <StampEditModal
          stamp={editing}
          onClose={() => setEditing(null)}
          onSend={(payload) => {
            const s = editing
            setEditing(null)
            sendBuiltin(s, payload)
          }}
        />
      )}
      {editingCommunity && (
        <StampEditModal
          stamp={editingCommunity.stamp}
          onClose={() => setEditingCommunity(null)}
          onSend={(payload) => {
            const id = editingCommunity.id
            setEditingCommunity(null)
            // Re-encode under the CSTAMP prefix so receiver fetches the right row
            const trailing = payload.replace(/^\[STAMP:[^|\]]+/, '').replace(/\]$/, '')
            sendCommunityRef(id, `[CSTAMP:${id}${trailing}]`)
          }}
        />
      )}
      {building && (
        <StampBuilder
          onClose={() => setBuilding(false)}
          onPublished={(id) => {
            setBuilding(false)
            // Auto-save own creation so it appears in Mine
            if (!isStampSaved(id)) { toggleSavedStamp(id); refreshSaved() }
            setTab('mine')
          }}
        />
      )}
    </div>
  )
}

// ── Tile w/ optional corner action(s) ─────────────────────────
interface CornerAction {
  icon: React.ReactNode
  label: string
  tint?: string
  onClick: () => void
}
const Tile: React.FC<{ stamp: SoulStamp; onTap: () => void; cornerAction: CornerAction; extraCorner?: CornerAction }> =
  ({ stamp, onTap, cornerAction, extraCorner }) => (
  <div style={{ position: 'relative' }}>
    <button
      onClick={onTap}
      style={{
        padding: 0, border: 'none', background: 'none',
        cursor: 'pointer', transition: 'transform 0.15s ease',
        borderRadius: 16,
      }}
      onMouseDown={e => (e.currentTarget as HTMLElement).style.transform = `scale(0.94)`}
      onMouseUp={e => (e.currentTarget as HTMLElement).style.transform = `scale(1)`}
      onMouseLeave={e => (e.currentTarget as HTMLElement).style.transform = `scale(1)`}
      aria-label={`Send ${stamp.label} stamp`}
    >
      <ChatStampCard stamp={stamp} size="sm" />
    </button>

    {/* Top-right action */}
    <CornerBtn action={cornerAction} pos={{ top: 4, right: 4 }} />
    {/* Bottom-right secondary (community/mine: pencil to customize) */}
    {extraCorner && <CornerBtn action={extraCorner} pos={{ bottom: 4, right: 4 }} />}
  </div>
)

const CornerBtn: React.FC<{ action: CornerAction; pos: React.CSSProperties }> = ({ action, pos }) => (
  <button
    onClick={(e) => { e.stopPropagation(); action.onClick() }}
    aria-label={action.label}
    style={{
      position: 'absolute',
      width: 30, height: 30, borderRadius: '50%',
      background: 'rgba(0,0,0,0.7)',
      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      border: '1px solid rgba(255,255,255,0.18)',
      color: action.tint ?? '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      cursor: 'pointer',
      boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
      zIndex: 3,
      padding: 0,
      ...pos,
    }}
  >
    {action.icon}
  </button>
)

const SpinnerCell: React.FC = () => (
  <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2.5rem 0' }}>
    <Loader2 size={20} className="animate-spin" color="var(--text-3)" />
  </div>
)

const EmptyCell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{
    gridColumn: '1 / -1', textAlign: 'center', padding: '2rem 1rem',
    color: 'var(--text-3)', fontSize: '0.82rem', fontFamily: 'var(--font)',
  }}>{children}</div>
)

export default SoulStampPicker
