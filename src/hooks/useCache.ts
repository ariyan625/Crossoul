const TTL = 15 * 60 * 1000 // 15 min

export function getCached<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`cx:${key}`)
    if (!raw) return null
    const { data, ts } = JSON.parse(raw)
    if (Date.now() - ts > TTL) { localStorage.removeItem(`cx:${key}`); return null }
    return data as T
  } catch { return null }
}

export function setCached<T>(key: string, data: T): void {
  try { localStorage.setItem(`cx:${key}`, JSON.stringify({ data, ts: Date.now() })) } catch {}
}

export function clearCached(key: string): void {
  localStorage.removeItem(`cx:${key}`)
}
