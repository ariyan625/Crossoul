export type EmojiPackId = 'native' | 'twemoji' | 'noto' | 'openmoji'

export type GlobalChatPrefs = {
  theme: string
  bubbleShape: 'round' | 'sharp' | 'pill' | 'tail'
  inColor: string
  fontSize: 'sm' | 'md' | 'lg' | 'xl'
  outGradientEnd: string
  tintMode: 'dark' | 'light'
  tintOpacity: number
  timestampMode: 'always' | 'tap' | 'hide'
  vibeMode: boolean
  emojiPack: EmojiPackId
  reactionSkinTone: string
}

export const GLOBAL_CHAT_PREF_KEY = 'cx:chat-global-prefs'
export const CHAT_PREF_CHANGED_EVENT = 'cx:chat-prefs-changed'

export const DEFAULT_GLOBAL_CHAT_PREFS: GlobalChatPrefs = {
  theme: 'blue',
  bubbleShape: 'round',
  inColor: '',
  fontSize: 'md',
  outGradientEnd: '',
  tintMode: 'dark',
  tintOpacity: 0,
  timestampMode: 'always',
  vibeMode: false,
  emojiPack: 'noto',
  reactionSkinTone: '',
}

export function getGlobalChatPrefs(): GlobalChatPrefs {
  try {
    return { ...DEFAULT_GLOBAL_CHAT_PREFS, ...JSON.parse(localStorage.getItem(GLOBAL_CHAT_PREF_KEY) ?? '{}') }
  } catch {
    return DEFAULT_GLOBAL_CHAT_PREFS
  }
}

export function setGlobalChatPrefs(next: Partial<GlobalChatPrefs>): GlobalChatPrefs {
  const updated = { ...getGlobalChatPrefs(), ...next }
  try {
    localStorage.setItem(GLOBAL_CHAT_PREF_KEY, JSON.stringify(updated))
    window.dispatchEvent(new CustomEvent(CHAT_PREF_CHANGED_EVENT, { detail: updated }))
  } catch {}
  return updated
}
