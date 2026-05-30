// Forwarded-post embed for chat messages.
// A forwarded post is sent as a message whose content is `[POST:<id>|<excerpt>]`.
// ChatWindow detects this and renders a tappable post card instead of raw text.

export const POST_PREFIX = '[POST:'
const POST_RE = /^\[POST:([^\]|]+)(?:\|([^\]]*))?\]/

export interface ParsedPostEmbed { id: string; excerpt?: string }

export function postMessageBody(id: string, excerpt?: string): string {
  const safe = (excerpt ?? '').replace(/[|\]]/g, ' ').trim().slice(0, 90)
  return `${POST_PREFIX}${id}${safe ? '|' + safe : ''}]`
}

export function isPostMessage(content: string | null | undefined): boolean {
  if (!content) return false
  return content.startsWith(POST_PREFIX) && content.includes(']')
}

export function parsePostMessage(content: string): ParsedPostEmbed | null {
  const m = content.match(POST_RE)
  if (!m) return null
  return { id: m[1], excerpt: m[2]?.trim() || undefined }
}
