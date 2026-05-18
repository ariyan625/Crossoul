// Recently-used stamps (mix of built-in + community).
// Capped at 20. Updated whenever a stamp is sent through the picker.

export type StampRef =
  | { kind: 'builtin';   id: string }   // SOUL_STAMPS.id
  | { kind: 'community'; id: string }   // community_stamps.id (uuid)

const KEY  = 'cx:recent-stamps'
const MAX  = 20
const EVT  = 'cx:recent-stamps-changed'

function eq(a: StampRef, b: StampRef): boolean {
  return a.kind === b.kind && a.id === b.id
}

export function getRecentStamps(): StampRef[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((r: any) =>
      r && (r.kind === 'builtin' || r.kind === 'community') && typeof r.id === 'string'
    )
  } catch { return [] }
}

export function rememberStamp(ref: StampRef) {
  try {
    const cur = getRecentStamps().filter(r => !eq(r, ref))
    const next = [ref, ...cur].slice(0, MAX)
    localStorage.setItem(KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(EVT))
  } catch {}
}

export function clearRecentStamps() {
  try {
    localStorage.removeItem(KEY)
    window.dispatchEvent(new CustomEvent(EVT))
  } catch {}
}

export const RECENT_STAMPS_EVENT = EVT
