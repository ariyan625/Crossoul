// Frequency Dial — five named positions that change the feel + scope of the home feed.
// Each mode sets CSS variables consumed by PostList and the global feed root.

export type FrequencyId = 'whisper' | 'pulse' | 'buzz' | 'roar' | 'storm'

export interface DialMode {
  id: FrequencyId
  label: string
  glyph: string         // single-char unicode mark, drawn as text not emoji
  description: string

  // Visual identity
  accent: string
  glow: string
  bgTint: string

  // Typography per mode
  fontWeight: number
  tracking: string
  bodySize: string

  // Density
  postPadding: string
  postGap: string
  cardRadius: string

  // Motion (smaller = snappier, used by transition durations)
  transitionMs: number
}

export const DIAL_MODES: Record<FrequencyId, DialMode> = {
  whisper: {
    id: 'whisper',
    label: 'Whisper',
    glyph: '·',
    description: 'Close circle only',
    accent: '#A78BFA',
    glow: 'rgba(167,139,250,0.20)',
    bgTint: 'radial-gradient(circle at 50% -10%, rgba(167,139,250,0.08), transparent 60%)',
    fontWeight: 400,
    tracking: '-0.012em',
    bodySize: '1rem',
    postPadding: '1.75rem 1.5rem',
    postGap: '1.25rem',
    cardRadius: '24px',
    transitionMs: 380,
  },
  pulse: {
    id: 'pulse',
    label: 'Pulse',
    glyph: '○',
    description: 'Your campus rhythm',
    accent: '#60A5FA',
    glow: 'rgba(96,165,250,0.16)',
    bgTint: 'none',
    fontWeight: 500,
    tracking: '-0.022em',
    bodySize: '0.95rem',
    postPadding: '1.25rem 1.375rem',
    postGap: '0.75rem',
    cardRadius: '20px',
    transitionMs: 240,
  },
  buzz: {
    id: 'buzz',
    label: 'Buzz',
    glyph: '◉',
    description: 'Campus + adjacent',
    accent: '#34D399',
    glow: 'rgba(52,211,153,0.18)',
    bgTint: 'linear-gradient(180deg, rgba(52,211,153,0.04), transparent 35%)',
    fontWeight: 500,
    tracking: '-0.025em',
    bodySize: '0.92rem',
    postPadding: '1rem 1.25rem',
    postGap: '0.55rem',
    cardRadius: '18px',
    transitionMs: 200,
  },
  roar: {
    id: 'roar',
    label: 'Roar',
    glyph: '⦿',
    description: 'Trending global',
    accent: '#FB923C',
    glow: 'rgba(251,146,60,0.20)',
    bgTint: 'linear-gradient(180deg, rgba(251,146,60,0.05), transparent 30%)',
    fontWeight: 600,
    tracking: '-0.030em',
    bodySize: '0.9rem',
    postPadding: '0.875rem 1.125rem',
    postGap: '0.4rem',
    cardRadius: '16px',
    transitionMs: 160,
  },
  storm: {
    id: 'storm',
    label: 'Storm',
    glyph: '✱',
    description: 'Everyone, right now',
    accent: '#F472B6',
    glow: 'rgba(244,114,182,0.24)',
    bgTint: 'linear-gradient(180deg, rgba(244,114,182,0.06), transparent 25%)',
    fontWeight: 700,
    tracking: '-0.035em',
    bodySize: '0.88rem',
    postPadding: '0.75rem 1rem',
    postGap: '0.3rem',
    cardRadius: '14px',
    transitionMs: 120,
  },
}

export const FREQUENCY_ORDER: FrequencyId[] = ['whisper', 'pulse', 'buzz', 'roar', 'storm']

// Scope hint for PostList: how many posts to show + which campuses
export function scopeFor(freq: FrequencyId, currentCampusId: string | null) {
  switch (freq) {
    case 'whisper':  return { campusId: currentCampusId, connectionsOnly: true,  limit: 30 }
    case 'pulse':    return { campusId: currentCampusId, connectionsOnly: false, limit: 50 }
    case 'buzz':     return { campusId: null,            connectionsOnly: false, limit: 80 }
    case 'roar':     return { campusId: null,            connectionsOnly: false, limit: 120, sortByLikes: true }
    case 'storm':    return { campusId: null,            connectionsOnly: false, limit: 200, sortByRecency: true }
  }
}
