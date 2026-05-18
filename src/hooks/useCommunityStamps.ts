import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { SoulStamp } from '../lib/soulStamps'

export interface CommunityStampRow {
  id: string
  creator_id: string
  label: string
  tagline: string | null
  emoji: string
  meme_url: string
  gradient_start: string
  gradient_end: string
  accent: string
  text_color: string | null
  category: SoulStamp['category']
  is_public: boolean
  use_count: number
  created_at: string
}

// Maps a community row into the SoulStamp shape so ChatStampCard can render it.
export function toSoulStamp(row: CommunityStampRow): SoulStamp {
  return {
    id: row.id,
    emoji: row.emoji,
    label: row.label,
    tagline: row.tagline ?? '',
    memeUrl: row.meme_url,
    gradient: [row.gradient_start, row.gradient_end],
    accent: row.accent,
    textColor: row.text_color ?? undefined,
    tilt: 0,
    category: row.category,
  }
}

// In-memory cache shared across hook callers (keyed by uuid)
const cache = new Map<string, CommunityStampRow>()
const pending = new Map<string, Promise<CommunityStampRow | null>>()

// Force batching of concurrent lookups via short microtask debounce
let pendingIds = new Set<string>()
let pendingResolvers: Array<() => void> = []
let flushScheduled = false

async function flushBatch() {
  flushScheduled = false
  const ids = Array.from(pendingIds)
  pendingIds = new Set()
  const resolvers = pendingResolvers
  pendingResolvers = []
  if (ids.length === 0) { resolvers.forEach(r => r()); return }
  const { data } = await supabase
    .from('community_stamps').select('*').in('id', ids)
  ;(data ?? []).forEach((row: any) => cache.set(row.id, row as CommunityStampRow))
  resolvers.forEach(r => r())
}

export function getCommunityStampSync(id: string): CommunityStampRow | undefined {
  return cache.get(id)
}

export function fetchCommunityStamp(id: string): Promise<CommunityStampRow | null> {
  const cached = cache.get(id)
  if (cached) return Promise.resolve(cached)
  const inFlight = pending.get(id)
  if (inFlight) return inFlight
  pendingIds.add(id)
  const p = new Promise<CommunityStampRow | null>(resolve => {
    pendingResolvers.push(() => {
      pending.delete(id)
      resolve(cache.get(id) ?? null)
    })
  })
  pending.set(id, p)
  if (!flushScheduled) { flushScheduled = true; queueMicrotask(flushBatch) }
  return p
}

// React hook — resolves a single id, returns row when ready
export function useCommunityStamp(id: string | undefined) {
  const [row, setRow] = useState<CommunityStampRow | null>(() => id ? cache.get(id) ?? null : null)
  useEffect(() => {
    if (!id) return
    let cancelled = false
    fetchCommunityStamp(id).then(r => { if (!cancelled) setRow(r) })
    return () => { cancelled = true }
  }, [id])
  return row
}

// Saves — local list of community stamp UUIDs the user added to their picker.
const SAVES_KEY = 'cx:saved-cstamps'

export function getSavedStampIds(): string[] {
  try { return JSON.parse(localStorage.getItem(SAVES_KEY) ?? '[]') } catch { return [] }
}

export function isStampSaved(id: string): boolean {
  return getSavedStampIds().includes(id)
}

export function toggleSavedStamp(id: string): boolean {
  const cur = getSavedStampIds()
  const has = cur.includes(id)
  const next = has ? cur.filter(x => x !== id) : [id, ...cur].slice(0, 200)
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent('cx:saved-cstamps-changed'))
  } catch {}
  return !has
}

// Hook: list of saved CommunityStampRow objects, with realtime save-event sync
export function useSavedStamps() {
  const [ids, setIds] = useState<string[]>(getSavedStampIds)
  const [rows, setRows] = useState<CommunityStampRow[]>([])

  useEffect(() => {
    const sync = () => setIds(getSavedStampIds())
    window.addEventListener('cx:saved-cstamps-changed', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('cx:saved-cstamps-changed', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  useEffect(() => {
    if (ids.length === 0) { setRows([]); return }
    let cancelled = false
    Promise.all(ids.map(fetchCommunityStamp)).then(results => {
      if (cancelled) return
      const map = new Map((results.filter(Boolean) as CommunityStampRow[]).map(r => [r.id, r]))
      setRows(ids.map(id => map.get(id)).filter(Boolean) as CommunityStampRow[])
    })
    return () => { cancelled = true }
  }, [ids])

  const refresh = useCallback(() => setIds(getSavedStampIds()), [])
  return { rows, refresh }
}
