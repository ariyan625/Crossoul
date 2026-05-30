import React, { useState, useCallback } from 'react'
import { useEmojiEffects, type EffectType, type EmojiEffectOptions } from '../../hooks/useEmojiEffects'
import { TelegramEmoji } from '../emoji/TelegramEmoji'

const EFFECT_EMOJIS: Record<EffectType, string[]> = {
  love:     ['❤️', '💕', '💖', '💗', '💓', '🫶', '💘', '😍', '🥰'],
  fire:     ['🔥', '🔥', '⚡', '✨', '💫', '🔥', '🌟'],
  comedy:   ['😂', '🤣', '😹', '😆', '💀', '😂', '🤣', '🤭'],
  like:     ['👍', '💪', '✊', '👏', '🙌', '💯', '🔝'],
  confetti: ['🎉', '🎊', '✨', '🥳', '🎈', '⭐', '🌟', '🎁', '🎀'],
  angry:    ['😡', '😠', '🤬', '😤', '💢', '🔥', '👿'],
  sad:      ['😢', '😭', '🥺', '💔', '😔', '☔', '💧'],
}

const EFFECT_ANIMATION: Record<EffectType, string> = {
  love: 'emojiLoveFloat',
  comedy: 'emojiComedyPop',
  angry: 'emojiAngryBurst',
  sad: 'emojiSadFloat',
  fire: 'emojiFireRise',
  like: 'emojiFloat',
  confetti: 'emojiConfetti',
}

const EFFECT_THEME: Record<EffectType, {
  glow: string
  ring: string
  focal: string
  haptic: number | number[]
}> = {
  love:     { glow: 'rgba(236,72,153,0.22)', ring: 'rgba(244,114,182,0.75)', focal: '💖', haptic: [8, 34, 10] },
  comedy:   { glow: 'rgba(250,204,21,0.20)', ring: 'rgba(253,224,71,0.78)', focal: '🤣', haptic: [6, 24, 6, 24, 6] },
  angry:    { glow: 'rgba(239,68,68,0.24)', ring: 'rgba(248,113,113,0.78)', focal: '💢', haptic: [18, 32, 18] },
  sad:      { glow: 'rgba(96,165,250,0.20)', ring: 'rgba(147,197,253,0.72)', focal: '💧', haptic: 18 },
  fire:     { glow: 'rgba(249,115,22,0.22)', ring: 'rgba(251,146,60,0.78)', focal: '🔥', haptic: [10, 28, 10] },
  like:     { glow: 'rgba(34,197,94,0.16)', ring: 'rgba(134,239,172,0.72)', focal: '👍', haptic: 8 },
  confetti: { glow: 'rgba(168,85,247,0.20)', ring: 'rgba(216,180,254,0.75)', focal: '🎉', haptic: [8, 28, 8] },
}

const EFFECT_MASCOT: Record<EffectType, { character: string; tokens: string[] }> = {
  love: { character: '😘', tokens: ['😘', '😍', '💕', '💋'] },
  comedy: { character: '🤣', tokens: ['😂', '✨', '🤣', '💫'] },
  angry: { character: '😡', tokens: ['💢', '🔥', '⚡', '💢'] },
  sad: { character: '🥺', tokens: ['💧', '💙', '☔', '💧'] },
  fire: { character: '🔥', tokens: ['🔥', '⚡', '✨', '🔥'] },
  like: { character: '👍', tokens: ['💪', '👏', '💯', '🙌'] },
  confetti: { character: '🎉', tokens: ['🎊', '✨', '🥳', '🎈'] },
}

const LOVE_MEGA_CHARACTERS = ['😘', '😍', '💕']
const RANDOM_MEGA_CHARACTERS: Partial<Record<EffectType, string[]>> = {
  love: LOVE_MEGA_CHARACTERS,
  comedy: ['😹', '😂', '🤣', '😆', '😭'],
  angry: ['😡', '😠', '🤬', '💢', '😤'],
  sad: ['😭', '😢', '🥺', '💔', '😔'],
}

const RANDOM_MEGA_TOKENS: Partial<Record<EffectType, string[]>> = {
  love: ['😘', '😍', '💕', '💋'],
  comedy: ['😹', '😂', '🤣', '😆', '💀'],
  angry: ['😡', '🤬', '💢', '🔥', '😤'],
  sad: ['😭', '😢', '🥺', '💔', '💧'],
}

function getMegaMascot(type: EffectType) {
  const randomCharacters = RANDOM_MEGA_CHARACTERS[type]
  if (!randomCharacters) return EFFECT_MASCOT[type]

  return {
    character: type === 'love' && Math.random() < 0.1
      ? '🐼'
      : randomCharacters[Math.floor(Math.random() * randomCharacters.length)],
    tokens: RANDOM_MEGA_TOKENS[type] ?? EFFECT_MASCOT[type].tokens,
  }
}

interface Particle {
  id: string
  emoji: string
  x: number
  y: number
  delay: number
  duration: number
  size: number
  sway: number
  spin: number
  depth: number
}

interface ActiveEffect {
  effectId: number
  type: EffectType
  intensity: 'normal' | 'mega'
  origin?: { x: number; y: number }
  particles: Particle[]
  mascot?: { character: string; tokens: string[] }
}

let _nextId = 0

export default function EmojiEffectsOverlay() {
  const [effects, setEffects] = useState<ActiveEffect[]>([])

  const handleEffect = useCallback((type: EffectType, options?: EmojiEffectOptions) => {
    const effectId = _nextId++
    const emojis = EFFECT_EMOJIS[type]
    const intensity = options?.intensity ?? 'normal'
    const count = intensity === 'mega'
      ? type === 'love' ? 34 : 22
      : type === 'confetti' ? 16 : type === 'love' ? 14 : type === 'sad' ? 12 : type === 'angry' ? 12 : 10
    const origin = options?.origin
    const theme = EFFECT_THEME[type]

    try { navigator.vibrate?.(intensity === 'mega' ? [12, 28, 16, 42, 18] : theme.haptic) } catch {}

    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      id: `${effectId}-${i}`,
      emoji: emojis[Math.floor(Math.random() * emojis.length)],
      x: 8 + Math.random() * 84,
      y: 8 + Math.random() * 72,
      delay: Math.random() * (type === 'sad' ? 0.45 : 0.72),
      duration: type === 'angry' ? 0.95 + Math.random() * 0.45 : 1.2 + Math.random() * 0.95,
      size: intensity === 'mega' ? 1.2 + Math.random() * 1.45 : 0.82 + Math.random() * 1.05,
      sway: (Math.random() - 0.5) * (type === 'angry' ? 220 : type === 'sad' ? 58 : type === 'comedy' ? 140 : 110),
      spin: (Math.random() - 0.5) * (type === 'confetti' ? 180 : 90),
      depth: 0.75 + Math.random() * 0.55,
    }))

    const mascot = intensity === 'mega' ? getMegaMascot(type) : undefined

    setEffects(prev => [...prev, { effectId, type, intensity, origin, particles, mascot }])
    setTimeout(() => setEffects(prev => prev.filter(e => e.effectId !== effectId)), 4200)
  }, [])

  useEmojiEffects(handleEffect)

  if (effects.length === 0) return null

  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9999, overflow: 'hidden' }}
    >
      {effects.map(({ effectId, type, intensity, origin, particles, mascot }) => {
        const theme = EFFECT_THEME[type]
        const megaMascot = mascot ?? EFFECT_MASCOT[type]
        const ox = origin?.x ?? 50
        const oy = origin?.y ?? 70
        return (
          <React.Fragment key={effectId}>
            <div
              className="emoji-effect-wash"
              style={{
                '--wash': theme.glow,
                '--ox': `${ox}%`,
                '--oy': `${oy}%`,
              } as React.CSSProperties}
            />
            <span
              className="emoji-effect-ring"
              style={{
                left: `${ox}%`,
                top: `${oy}%`,
                '--ring': theme.ring,
              } as React.CSSProperties}
            />
            <span
              className="emoji-effect-ring emoji-effect-ring-2"
              style={{
                left: `${ox}%`,
                top: `${oy}%`,
                '--ring': theme.ring,
              } as React.CSSProperties}
            />
            <span
              className={`emoji-effect-focal emoji-effect-focal-${type}`}
              style={{
                left: `${ox}%`,
                top: `${oy}%`,
              }}
            >
              <TelegramEmoji emoji={theme.focal} size="2.8rem" />
            </span>
            {intensity === 'mega' && (
              <div className={`emoji-effect-mascot emoji-effect-mascot-${type}`}>
                <TelegramEmoji emoji={megaMascot.character} size="clamp(7rem, 34vw, 13rem)" />
                {megaMascot.tokens.map((token, index) => (
                  <span key={`${effectId}-token-${index}`} className={`emoji-effect-mascot-token emoji-effect-mascot-token-${index + 1}`}>
                    <TelegramEmoji emoji={token} size="clamp(1.7rem, 8vw, 3.25rem)" />
                  </span>
                ))}
              </div>
            )}
            {particles.map(p => (
              <span
                key={p.id}
                className="emoji-effect-particle"
                style={{
                  left: `${p.x}%`,
                  bottom: `${p.y}%`,
                  top: 'auto',
                  fontSize: `${p.size}rem`,
                  animation: `${EFFECT_ANIMATION[type]} ${p.duration}s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${p.delay}s both`,
                  '--sway': `${p.sway}px`,
                  '--spin': `${p.spin}deg`,
                  '--depth': p.depth,
                } as React.CSSProperties}
              >
                <TelegramEmoji emoji={p.emoji} size={`${p.size}rem`} />
              </span>
            ))}
          </React.Fragment>
        )
      })}
    </div>
  )
}
