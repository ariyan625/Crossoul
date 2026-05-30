import React, { useMemo, useState } from 'react'
import type { SoulStamp, StampFontKey } from '../../lib/soulStamps'
import { SOUL_STAMPS, STAMP_FONTS } from '../../lib/soulStamps'

interface Props {
  stamp: SoulStamp
  size?: 'sm' | 'md'
  noTilt?: boolean
  labelOverride?: string
  taglineOverride?: string
  topText?: string
  bottomText?: string
  fontKey?: StampFontKey
}

// Soul Stamp v4 — Collectible Sticker
//   • Polaroid-style white outer frame (paper sticker feel)
//   • Inner card: meme image rendered in DUOTONE (grayscale + tinted overlay)
//   • Display headline font (Bebas Neue) — bigger, more characterful
//   • Sparkle, serial number ("CROSSOUL · NO. 042"), and category pill
//   • Subtle holographic shimmer sweep (CSS-only, GPU-friendly)
//   • Gradient fallback if meme URL fails
const ChatStampCard: React.FC<Props> = ({
  stamp, size = 'md', noTilt = false,
  labelOverride, taglineOverride, topText, bottomText, fontKey,
}) => {
  const big = size === 'md'
  const tilt = noTilt ? 0 : (stamp.tilt ?? 0)
  const textColor = stamp.textColor ?? '#fff'
  const [imgBroken, setImgBroken] = useState(false)
  const label   = (labelOverride   ?? stamp.label).trim()   || stamp.label
  const tagline = taglineOverride !== undefined ? taglineOverride : stamp.tagline
  const memeFont = (STAMP_FONTS.find(f => f.id === (fontKey ?? 'classic')) ?? STAMP_FONTS[0]).css

  // Stable serial number — derived from position in canonical list (1-indexed, 3 digits)
  const serial = useMemo(() => {
    const idx = SOUL_STAMPS.findIndex(s => s.id === stamp.id)
    return String((idx >= 0 ? idx + 1 : 1)).padStart(3, '0')
  }, [stamp.id])

  // Shimmer staggers per stamp so a screen of cards doesn't pulse in unison
  const shimmerDelay = useMemo(() => `${(stamp.id.length % 5) * 0.4}s`, [stamp.id])

  // Subtle full-card darkening so label reads + bottom shade for footer
  const textShade = `linear-gradient(180deg,
    ${hexA('#000000', 0.18)} 0%,
    ${hexA('#000000', 0.05)} 38%,
    ${hexA('#000000', 0.70)} 100%)`

  return (
    <div style={{
      width: big ? 250 : 168, maxWidth: '100%',
      transform: `rotate(${tilt}deg)`,
      filter: 'drop-shadow(0 10px 26px rgba(0,0,0,0.32)) drop-shadow(0 2px 4px rgba(0,0,0,0.18))',
      transition: 'transform 0.18s ease',
    }}>
      {/* Polaroid white outer */}
      <div style={{
        background: '#FAFAFA',
        borderRadius: 14,
        padding: big ? '8px 8px 14px' : '6px 6px 10px',
        boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.04)',
      }}>
        {/* Inner sticker */}
        <div style={{
          position: 'relative',
          aspectRatio: '4 / 5',
          borderRadius: 8,
          overflow: 'hidden',
          background: `linear-gradient(135deg, ${stamp.gradient[0]}, ${stamp.gradient[1]})`,
          color: textColor,
          isolation: 'isolate',
        }}>
          {/* Layer 1 — meme image (true color) */}
          {!imgBroken && (
            <img
              src={stamp.memeUrl}
              alt=""
              draggable={false}
              onError={() => setImgBroken(true)}
              style={{
                position: 'absolute', inset: 0,
                width: '100%', height: '100%',
                objectFit: 'cover',
                filter: 'saturate(1.05) contrast(1.04)',
              }}
            />
          )}

          {/* Layer 2 — bottom text shade for legibility */}
          <div style={{ position: 'absolute', inset: 0, background: textShade, pointerEvents: 'none' }} />

          {/* Layer 5 — grain */}
          <svg
            aria-hidden="true"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', mixBlendMode: 'overlay', opacity: 0.28, pointerEvents: 'none' }}
          >
            <filter id={`g-${stamp.id}`}>
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
              <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.35 0" />
            </filter>
            <rect width="100%" height="100%" filter={`url(#g-${stamp.id})`} />
          </svg>

          {/* Layer 6 — holographic shimmer sweep */}
          <div
            className="stamp-shimmer"
            style={{ ['--delay' as any]: shimmerDelay }}
          />

          {/* Top row: category + sparkle */}
          <div style={{
            position: 'absolute', top: big ? 10 : 8, left: big ? 10 : 8, right: big ? 10 : 8,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 2,
          }}>
            <span style={{
              padding: big ? '3px 9px' : '2px 7px', borderRadius: 999,
              background: hexA('#000000', 0.45),
              backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
              fontSize: big ? '0.6rem' : '0.5rem',
              fontWeight: 800, letterSpacing: '0.18em', textTransform: 'uppercase',
              color: hexA(textColor, 0.92),
              border: `1px solid ${hexA(textColor, 0.18)}`,
              lineHeight: 1.4,
            }}>{stamp.category}</span>
            <div style={{
              width: big ? 9 : 7, height: big ? 9 : 7, borderRadius: '50%',
              background: textColor,
              boxShadow: `0 0 14px ${hexA(stamp.accent, 0.95)}`,
            }} />
          </div>

          {/* Top meme-style text band (optional) */}
          {topText && (
            <div style={{
              position: 'absolute', top: big ? 38 : 28, left: 0, right: 0,
              padding: big ? '0 14px' : '0 10px',
              zIndex: 3, textAlign: 'center', pointerEvents: 'none',
            }}>
              <span style={{
                fontFamily: memeFont,
                fontSize: big ? '1.1rem' : '0.78rem',
                fontWeight: 900,
                color: '#fff',
                letterSpacing: '0.02em',
                lineHeight: 1.05,
                textTransform: 'uppercase',
                WebkitTextStroke: big ? '1.5px #000' : '1px #000',
                textShadow: '0 2px 4px rgba(0,0,0,0.5)',
                wordBreak: 'break-word',
              }}>{topText}</span>
            </div>
          )}

          {/* Bottom meme-style text band (optional) — sits above tagline footer */}
          {bottomText && (
            <div style={{
              position: 'absolute', bottom: big ? 56 : 42, left: 0, right: 0,
              padding: big ? '0 14px' : '0 10px',
              zIndex: 3, textAlign: 'center', pointerEvents: 'none',
            }}>
              <span style={{
                fontFamily: memeFont,
                fontSize: big ? '1.1rem' : '0.78rem',
                fontWeight: 900,
                color: '#fff',
                letterSpacing: '0.02em',
                lineHeight: 1.05,
                textTransform: 'uppercase',
                WebkitTextStroke: big ? '1.5px #000' : '1px #000',
                textShadow: '0 2px 4px rgba(0,0,0,0.5)',
                wordBreak: 'break-word',
              }}>{bottomText}</span>
            </div>
          )}

          {/* Centered display label */}
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: big ? '38px 14px 70px' : '28px 10px 50px',
            zIndex: 2,
          }}>
            <h3 style={{
              margin: 0,
              fontFamily: '"Bebas Neue", "Impact", "Anton", "Arial Black", sans-serif',
              fontSize: big ? '2.4rem' : '1.5rem',
              fontWeight: 400,           // Bebas is naturally heavy
              letterSpacing: '0.04em',
              textAlign: 'center',
              lineHeight: 0.95,
              color: textColor,
              textShadow: `0 2px 6px rgba(0,0,0,0.55), 0 0 24px ${hexA(stamp.accent, 0.45)}`,
              WebkitTextStroke: `1px ${hexA('#000000', 0.18)}`,
              transform: 'rotate(-2deg)',
            }}>{label}</h3>
          </div>

          {/* Bottom row: emoji + tagline + serial */}
          <div style={{
            position: 'absolute', left: 0, right: 0, bottom: 0,
            padding: big ? '0 12px 10px' : '0 8px 7px',
            display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
            gap: 6, zIndex: 2,
          }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              {tagline && (
                <p style={{
                  margin: 0,
                  fontSize: big ? '0.7rem' : '0.55rem',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'lowercase',
                  fontStyle: 'italic',
                  textShadow: '0 1px 3px rgba(0,0,0,0.55)',
                  opacity: 0.92,
                }}>{tagline}</p>
              )}
              <p style={{
                margin: big ? '4px 0 0' : '2px 0 0',
                fontSize: big ? '0.55rem' : '0.46rem',
                fontWeight: 700, letterSpacing: '0.22em',
                textTransform: 'uppercase',
                opacity: 0.62,
              }}>CROSSOUL · NO. {serial}</p>
            </div>
            <span style={{
              fontSize: big ? '2.2rem' : '1.5rem', lineHeight: 1, flexShrink: 0,
              filter: `drop-shadow(0 0 20px ${hexA(stamp.accent, 0.92)}) drop-shadow(0 3px 6px rgba(0,0,0,0.38))`,
              transform: 'rotate(-6deg)',
            }}>{stamp.emoji}</span>
          </div>

          {/* Corner accent — paper-stamp dot pattern */}
          <svg
            aria-hidden="true"
            viewBox="0 0 60 60"
            style={{ position: 'absolute', bottom: 4, right: 4, width: big ? 38 : 26, height: big ? 38 : 26, opacity: 0.55, zIndex: 3, pointerEvents: 'none' }}
          >
            <circle cx="30" cy="30" r="26" fill="none" stroke={hexA(textColor, 0.45)} strokeWidth="1.5" strokeDasharray="3 3" />
            <circle cx="30" cy="30" r="14" fill="none" stroke={hexA(textColor, 0.3)} strokeWidth="1" />
          </svg>
        </div>
      </div>
    </div>
  )
}

function hexA(hex: string, alpha: number): string {
  if (!hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) return hex
  const full = hex.length === 4
    ? '#' + hex.slice(1).split('').map(c => c + c).join('')
    : hex
  const r = parseInt(full.slice(1, 3), 16)
  const g = parseInt(full.slice(3, 5), 16)
  const b = parseInt(full.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export default ChatStampCard
