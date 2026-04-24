type DeepLinkAction =
  | { view: 'communal'; campusId: string }
  | { view: 'chats'; conversationId: string }
  | { view: 'global' | 'cafes' | 'discovery' | 'profile' }

export function parseDeepLink(url: string): DeepLinkAction | null {
  try {
    // Support both hash URLs (https://app/#/campus/id) and custom scheme (crossouls://campus/id)
    let path = ''
    if (url.includes('#')) {
      path = url.split('#')[1] ?? ''
    } else {
      // Custom scheme: crossouls://campus/id
      const schemeMatch = url.match(/^[a-z]+:\/\/(.*)$/)
      path = schemeMatch ? schemeMatch[1] : ''
    }
    const clean = path.replace(/^\//, '')
    const [segment, id] = clean.split('/')

    if (segment === 'campus' && id) return { view: 'communal', campusId: decodeURIComponent(id) }
    if (segment === 'chat' && id) return { view: 'chats', conversationId: decodeURIComponent(id) }
    if (segment === 'global') return { view: 'global' }
    if (segment === 'cafes') return { view: 'cafes' }
    if (segment === 'discovery') return { view: 'discovery' }
    return null
  } catch {
    return null
  }
}

export function buildShareUrl(view: string, id?: string): string {
  const base = window.location.origin + window.location.pathname
  if (view === 'communal' && id) return `${base}#/campus/${encodeURIComponent(id)}`
  if (view === 'chats' && id) return `${base}#/chat/${encodeURIComponent(id)}`
  return `${base}#/${view}`
}

export function setUrlHash(view: string, id?: string): void {
  const hash = view === 'communal' && id ? `/campus/${id}`
    : view === 'chats' && id ? `/chat/${id}`
    : `/${view}`
  window.history.replaceState(null, '', window.location.pathname + '#' + hash)
}
