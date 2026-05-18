import React, { useEffect, useMemo, useState } from 'react'
import { CHAT_PREF_CHANGED_EVENT, getGlobalChatPrefs, type EmojiPackId } from '../../lib/chatPreferences'

const TWEMOJI_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg'
const NOTO_CDN = 'https://cdn.jsdelivr.net/gh/googlefonts/noto-emoji/svg'
const OPENMOJI_CDN = 'https://cdn.jsdelivr.net/npm/openmoji@15.0.0/color/svg'
const VARIATION_SELECTOR_16 = 0xfe0f

type TelegramEmojiProps = {
  emoji: string
  size?: number | string
  className?: string
  title?: string
}

type EmojiTextProps = {
  text: string
  emojiSize?: number | string
  className?: string
}

export function emojiToAssetUrl(emoji: string): string {
  const codepoints = Array.from(emoji)
    .map(char => char.codePointAt(0))
    .filter((codepoint): codepoint is number => !!codepoint && codepoint !== VARIATION_SELECTOR_16)
    .map(codepoint => codepoint.toString(16))

  return `${TWEMOJI_CDN}/${codepoints.join('-')}.svg`
}

function emojiCodepoints(emoji: string): string[] {
  return Array.from(emoji)
    .map(char => char.codePointAt(0))
    .filter((codepoint): codepoint is number => !!codepoint && codepoint !== VARIATION_SELECTOR_16)
    .map(codepoint => codepoint.toString(16))
}

export function emojiToPackAssetUrl(emoji: string, pack: EmojiPackId): string | null {
  const codepoints = emojiCodepoints(emoji)
  if (pack === 'native') return null
  if (pack === 'noto') return `${NOTO_CDN}/emoji_u${codepoints.join('_')}.svg`
  if (pack === 'openmoji') return `${OPENMOJI_CDN}/${codepoints.join('-').toUpperCase()}.svg`
  return `${TWEMOJI_CDN}/${codepoints.join('-')}.svg`
}

// Hoisted once — constructing a Segmenter per call (per message render) is wasteful.
type GraphemeSegmenter = {
  segment(input: string): Iterable<{ segment: string }>
}
const _Segmenter = (Intl as typeof Intl & {
  Segmenter?: new (locale?: string, options?: { granularity: 'grapheme' }) => GraphemeSegmenter
}).Segmenter
const _segmenter: GraphemeSegmenter | null = _Segmenter
  ? new _Segmenter(undefined, { granularity: 'grapheme' })
  : null

export function splitGraphemes(text: string): string[] {
  if (_segmenter) {
    return Array.from(_segmenter.segment(text), part => part.segment)
  }
  return Array.from(text)
}

export function isEmojiGrapheme(grapheme: string): boolean {
  return /\p{Extended_Pictographic}/u.test(grapheme)
}

export function TelegramEmoji({ emoji, size = '1em', className, title }: TelegramEmojiProps) {
  const [broken, setBroken] = useState(false)
  const [pack, setPack] = useState<EmojiPackId>(() => getGlobalChatPrefs().emojiPack)
  const dimension = typeof size === 'number' ? `${size}px` : size
  const src = useMemo(() => emojiToPackAssetUrl(emoji, pack), [emoji, pack])

  useEffect(() => {
    const sync = () => { setBroken(false); setPack(getGlobalChatPrefs().emojiPack) }
    window.addEventListener(CHAT_PREF_CHANGED_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(CHAT_PREF_CHANGED_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  if (pack === 'native' || broken || !src) {
    return (
      <span className={className ? `native-emoji ${className}` : 'native-emoji'} title={title} aria-label={title}>
        {emoji}
      </span>
    )
  }

  return (
    <img
      className={className ? `telegram-emoji ${className}` : 'telegram-emoji'}
      src={src}
      alt={emoji}
      title={title}
      draggable={false}
      loading="lazy"
      decoding="async"
      onError={() => setBroken(true)}
      style={{ width: dimension, height: dimension }}
    />
  )
}

export function EmojiText({ text, emojiSize = '1.18em', className }: EmojiTextProps) {
  return (
    <>
      {splitGraphemes(text).map((part, index) => (
        isEmojiGrapheme(part)
          ? <TelegramEmoji key={`${part}-${index}`} emoji={part} size={emojiSize} className={className} />
          : <React.Fragment key={`${part}-${index}`}>{part}</React.Fragment>
      ))}
    </>
  )
}
