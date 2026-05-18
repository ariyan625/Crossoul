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
  sad: 'emojiSadRain',
  fire: 'emojiFireRise',
  like: 'emojiFloat',
  confetti: 'emojiConfetti',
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
}

interface ActiveEffect {
  effectId: number
  type: EffectType
  origin?: { x: number; y: number }
  particles: Particle[]
}

let _nextId = 0

export default function EmojiEffectsOverlay() {
  const [effects, setEffects] = useState<ActiveEffect[]>([])

  const handleEffect = useCallback((type: EffectType, options?: EmojiEffectOptions) => {
    const effectId = _nextId++
    const emojis = EFFECT_EMOJIS[type]
    const count = type === 'confetti' ? 28 : type === 'love' ? 24 : type === 'sad' ? 20 : type === 'angry' ? 18 : 16
    const fromTop = type === 'sad'
    const fromCenter = type === 'angry' || type === 'comedy'
    const origin = options?.origin

    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      id: `${effectId}-${i}`,
      emoji: emojis[Math.floor(Math.random() * emojis.length)],
      x: origin ? origin.x + (Math.random() - 0.5) * 18 : fromCenter ? 30 + Math.random() * 40 : 4 + Math.random() * 92,
      y: origin ? Math.max(2, 100 - origin.y) : fromTop ? -10 : fromCenter ? 42 + Math.random() * 24 : -8,
      delay: Math.random() * (type === 'sad' ? 0.65 : 0.9),
      duration: type === 'angry' ? 0.95 + Math.random() * 0.6 : 1.7 + Math.random() * 1.6,
      size: type === 'angry' ? 1.2 + Math.random() * 1.1 : 1.05 + Math.random() * 1.45,
      sway: (Math.random() - 0.5) * (type === 'angry' ? 190 : type === 'sad' ? 48 : 90),
      spin: (Math.random() - 0.5) * 80,
    }))

    setEffects(prev => [...prev, { effectId, type, origin, particles }])
    setTimeout(() => setEffects(prev => prev.filter(e => e.effectId !== effectId)), 4200)
  }, [])

  useEmojiEffects(handleEffect)

  if (effects.length === 0) return null

  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9999, overflow: 'hidden' }}
    >
      {effects.map(({ effectId: _eid, type, origin, particles }) =>
        particles.map(p => (
          <span
            key={p.id}
            style={{
              position: 'absolute',
              left: `${p.x}%`,
              bottom: type === 'sad' && !origin ? 'auto' : `${p.y}%`,
              top: type === 'sad' && !origin ? `${p.y}%` : 'auto',
              fontSize: `${p.size}rem`,
              lineHeight: 1,
              display: 'block',
              willChange: 'transform, opacity',
              animation: `${EFFECT_ANIMATION[type]} ${p.duration}s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${p.delay}s both`,
              '--sway': `${p.sway}px`,
              '--spin': `${p.spin}deg`,
            } as React.CSSProperties}
          >
            <TelegramEmoji emoji={p.emoji} size={`${p.size}rem`} />
          </span>
        ))
      )}
    </div>
  )
}
