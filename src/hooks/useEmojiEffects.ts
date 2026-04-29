import { useEffect } from 'react'

export type EffectType = 'heart' | 'fire' | 'laugh' | 'like' | 'confetti'

export const EMOJI_EFFECTS: Record<string, EffectType> = {
  '❤️': 'heart', '💕': 'heart', '💖': 'heart', '💗': 'heart',
  '💘': 'heart', '💝': 'heart', '🫶': 'heart',
  '🔥': 'fire',  '❤️‍🔥': 'fire', '⚡': 'fire',
  '😂': 'laugh', '🤣': 'laugh', '😹': 'laugh',
  '👍': 'like',  '👏': 'like',  '💪': 'like', '💯': 'like',
  '🎉': 'confetti', '🎊': 'confetti', '🥳': 'confetti', '🎈': 'confetti',
}

export function isEmojiOnly(text: string): boolean {
  return /^(\p{Extended_Pictographic}|\s)+$/u.test(text.trim())
}

export function getFirstEmoji(text: string): string | null {
  return text.match(/\p{Extended_Pictographic}/u)?.[0] ?? null
}

// Module-level event bus — zero React state, no re-render of chat
type Listener = (type: EffectType) => void
const listeners = new Set<Listener>()

export function triggerEffect(text: string): void {
  if (!isEmojiOnly(text)) return
  const emoji = getFirstEmoji(text)
  if (!emoji) return
  const effect = EMOJI_EFFECTS[emoji]
  if (!effect) return
  listeners.forEach(l => l(effect))
}

export function useEmojiEffects(onEffect: (type: EffectType) => void): void {
  useEffect(() => {
    listeners.add(onEffect)
    return () => { listeners.delete(onEffect) }
  }, [onEffect])
}
