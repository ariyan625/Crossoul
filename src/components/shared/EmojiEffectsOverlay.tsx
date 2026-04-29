import React, { useState, useCallback } from 'react'
import { useEmojiEffects, type EffectType } from '../../hooks/useEmojiEffects'

const EFFECT_EMOJIS: Record<EffectType, string[]> = {
  heart:    ['❤️', '💕', '💖', '💗', '💓', '🫶', '💘'],
  fire:     ['🔥', '🔥', '⚡', '✨', '💫', '🔥', '🌟'],
  laugh:    ['😂', '🤣', '😹', '😆', '💀', '😂', '🤣'],
  like:     ['👍', '💪', '✊', '👏', '🙌', '💯', '🔝'],
  confetti: ['🎉', '🎊', '✨', '🥳', '🎈', '⭐', '🌟', '🎁', '🎀'],
}

interface Particle {
  id: string
  emoji: string
  x: number
  delay: number
  duration: number
  size: number
  sway: number
}

interface ActiveEffect {
  effectId: number
  particles: Particle[]
}

let _nextId = 0

export default function EmojiEffectsOverlay() {
  const [effects, setEffects] = useState<ActiveEffect[]>([])

  const handleEffect = useCallback((type: EffectType) => {
    const effectId = _nextId++
    const emojis = EFFECT_EMOJIS[type]
    const count = type === 'confetti' ? 24 : type === 'heart' ? 18 : 14

    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      id: `${effectId}-${i}`,
      emoji: emojis[Math.floor(Math.random() * emojis.length)],
      x: 2 + Math.random() * 96,
      delay: Math.random() * 0.9,
      duration: 1.5 + Math.random() * 1.5,
      size: 1.1 + Math.random() * 1.5,
      sway: (Math.random() - 0.5) * 80,
    }))

    setEffects(prev => [...prev, { effectId, particles }])
    setTimeout(() => setEffects(prev => prev.filter(e => e.effectId !== effectId)), 4200)
  }, [])

  useEmojiEffects(handleEffect)

  if (effects.length === 0) return null

  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9999, overflow: 'hidden' }}
    >
      {effects.map(({ effectId: _eid, particles }) =>
        particles.map(p => (
          <span
            key={p.id}
            style={{
              position: 'absolute',
              left: `${p.x}%`,
              bottom: '-8%',
              fontSize: `${p.size}rem`,
              lineHeight: 1,
              display: 'block',
              willChange: 'transform, opacity',
              animation: `emojiFloat ${p.duration}s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${p.delay}s both`,
              '--sway': `${p.sway}px`,
            } as React.CSSProperties}
          >
            {p.emoji}
          </span>
        ))
      )}
    </div>
  )
}
