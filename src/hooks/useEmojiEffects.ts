import { useEffect } from 'react'
import { isEmojiGrapheme, splitGraphemes } from '../components/emoji/TelegramEmoji'

export type EffectType = 'love' | 'fire' | 'comedy' | 'like' | 'confetti' | 'angry' | 'sad'

export const EMOJI_EFFECTS: Record<string, EffectType> = {
  '❤️': 'love', '💕': 'love', '💖': 'love', '💗': 'love',
  '💘': 'love', '💝': 'love', '🫶': 'love', '🥰': 'love',
  '😍': 'love', '😘': 'love', '💋': 'love', '🌹': 'love',
  '🔥': 'fire',  '❤️‍🔥': 'fire', '⚡': 'fire',
  '😂': 'comedy', '🤣': 'comedy', '😹': 'comedy', '😆': 'comedy',
  '😁': 'comedy', '😅': 'comedy', '🤭': 'comedy', '💀': 'comedy',
  '👍': 'like',  '👏': 'like',  '💪': 'like', '💯': 'like',
  '🎉': 'confetti', '🎊': 'confetti', '🥳': 'confetti', '🎈': 'confetti',
  '😡': 'angry', '😠': 'angry', '🤬': 'angry', '😤': 'angry',
  '💢': 'angry', '👿': 'angry',
  '😢': 'sad', '😭': 'sad', '🥺': 'sad', '😔': 'sad',
  '💔': 'sad', '😞': 'sad', '☹️': 'sad',
}

export type EmojiEffectOptions = {
  origin?: { x: number; y: number }
  intensity?: 'normal' | 'mega'
}

export function isEmojiOnly(text: string): boolean {
  const parts = splitGraphemes(text.trim()).filter(part => part.trim().length > 0)
  return parts.length > 0 && parts.every(isEmojiGrapheme)
}

export function getFirstEmoji(text: string): string | null {
  return splitGraphemes(text).find(isEmojiGrapheme) ?? null
}

export function getEmojiEffectType(text: string): EffectType | null {
  if (!isEmojiOnly(text)) return null
  const emoji = getFirstEmoji(text)
  return emoji ? (EMOJI_EFFECTS[emoji] ?? null) : null
}

// Module-level event bus — zero React state, no re-render of chat
type Listener = (type: EffectType, options?: EmojiEffectOptions) => void
const listeners = new Set<Listener>()

export function triggerEffect(text: string, options?: EmojiEffectOptions): void {
  const effect = getEmojiEffectType(text)
  if (!effect) return
  listeners.forEach(l => l(effect, options))
}

export function useEmojiEffects(onEffect: Listener): void {
  useEffect(() => {
    listeners.add(onEffect)
    return () => { listeners.delete(onEffect) }
  }, [onEffect])
}
