import React, { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Paperclip, ChevronLeft, AlertCircle, Smile, Mic, X, Image as ImageIcon, Reply, Trash2, CheckSquare, Square, Copy, Forward, Clock, Search, ArrowDown } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'
import { getCached, setCached } from '../../hooks/useCache'
import { compressImage } from '../../lib/imageCompression'
import { messagePop } from '../../lib/motion'
import ProgressiveImage from '../shared/ProgressiveImage'
import { isEmojiOnly, getFirstEmoji, triggerEffect } from '../../hooks/useEmojiEffects'
import { EmojiText, TelegramEmoji } from '../emoji/TelegramEmoji'
import { track } from '../../lib/analytics'
import { appEvents } from '../../events'
import { CHAT_PREF_CHANGED_EVENT, DEFAULT_GLOBAL_CHAT_PREFS, getGlobalChatPrefs } from '../../lib/chatPreferences'
import SoulStampPicker from '../memes/SoulStampPicker'
import ChatStampCard from '../memes/ChatStampCard'
import { useCommunityStamp, toSoulStamp, isStampSaved, toggleSavedStamp } from '../../hooks/useCommunityStamps'
import { BookmarkPlus, BookmarkCheck } from 'lucide-react'
import type { StampFontKey } from '../../lib/soulStamps'
import { isStampMessage, parseStampMessage } from '../../lib/soulStamps'
import { isPostMessage, parsePostMessage } from '../../lib/postEmbed'

type MsgStatus = 'sending' | 'sent' | 'failed'

interface Message {
  id: string
  sender_id: string
  content: string | null
  media_url: string | null
  media_type: 'image' | 'video' | 'audio' | null
  created_at: string
  sender: { username: string; avatar_url?: string | null }
  _status?: MsgStatus
}

const CACHE_KEY = (id: string) => `messages:${id}`
const PREF_KEY = (id: string) => `chat-prefs:${id}`

type ChatPrefs = {
  theme: string
  wallpaper: string
  customWallpaper?: string
  wallpaperFit: 'cover' | 'contain' | 'repeat'
  wallpaperPosition: 'center' | 'top' | 'bottom'
  bubbleShape: 'round' | 'sharp' | 'pill' | 'tail'
  inColor: string
  fontSize: 'sm' | 'md' | 'lg' | 'xl'
  outGradientEnd: string
  tintMode: 'dark' | 'light'
  tintOpacity: number
  timestampMode: 'always' | 'tap' | 'hide'
  vibeMode: boolean
}

type ChatTheme = {
  id: string
  name: string
  out: string
  accent: string
  preview: string
}

type ChatWallpaper = {
  id: string
  name: string
  background: string
  preview: string
  animClass?: string
}

type StickerPack = { id: string; name: string; icon: string; stickers: string[] }

type GiphyGif = {
  id: string
  title: string
  images: {
    fixed_height_small: { url: string; width: string; height: string }
    original: { url: string }
  }
}

const CHAT_THEMES: ChatTheme[] = [
  { id: 'blue', name: 'Classic', out: '#2563EB', accent: '#2563EB', preview: 'linear-gradient(135deg,#2563EB,#60A5FA)' },
  { id: 'ig', name: 'Instagram', out: '#D946EF', accent: '#F97316', preview: 'linear-gradient(135deg,#833AB4,#FD1D1D,#FCB045)' },
  { id: 'violet', name: 'Violet', out: '#7C3AED', accent: '#A855F7', preview: 'linear-gradient(135deg,#7C3AED,#EC4899)' },
  { id: 'mint', name: 'Mint', out: '#059669', accent: '#10B981', preview: 'linear-gradient(135deg,#059669,#67E8F9)' },
  { id: 'mono', name: 'Mono', out: '#111827', accent: '#6B7280', preview: 'linear-gradient(135deg,#111827,#6B7280)' },
]

const CHAT_WALLPAPERS: ChatWallpaper[] = [
  { id: 'plain',  name: 'Plain',     background: 'var(--chat-bg, var(--bg))',                                                                                                                                                           preview: 'var(--bg)' },
  { id: 'soft',   name: 'Soft',      background: 'radial-gradient(circle at 20% 20%, rgba(37,99,235,0.10), transparent 30%), radial-gradient(circle at 80% 10%, rgba(236,72,153,0.10), transparent 28%), var(--bg)',                    preview: 'linear-gradient(135deg,#EFF6FF,#FDF2F8)' },
  { id: 'mesh',   name: 'Mesh',      background: 'linear-gradient(135deg, rgba(37,99,235,0.10), rgba(16,185,129,0.08), rgba(249,115,22,0.09)), var(--bg)',                                                                               preview: 'linear-gradient(135deg,#DBEAFE,#DCFCE7,#FFEDD5)' },
  { id: 'night',  name: 'Night',     background: 'radial-gradient(circle at 30% 20%, rgba(96,165,250,0.18), transparent 34%), linear-gradient(145deg,#0F172A,#111827)',                                                                  preview: 'linear-gradient(135deg,#0F172A,#1D4ED8)' },
  { id: 'aurora', name: '✦ Aurora',  background: 'linear-gradient(-45deg,#0F0C29,#302B63,#24243e)',  preview: 'linear-gradient(135deg,#302B63,#7B2D8B)', animClass: 'wp-aurora' },
  { id: 'sunset', name: '✦ Sunset',  background: 'linear-gradient(-45deg,#FF416C,#FF4B2B,#f093fb)', preview: 'linear-gradient(135deg,#FF416C,#f093fb)', animClass: 'wp-sunset' },
  { id: 'ocean',  name: '✦ Ocean',   background: 'linear-gradient(-45deg,#0575E6,#02298A,#021B79)', preview: 'linear-gradient(135deg,#021B79,#0099F7)', animClass: 'wp-ocean'  },
  { id: 'forest', name: '✦ Forest',  background: 'linear-gradient(-45deg,#1B4332,#52B788,#2D6A4F)', preview: 'linear-gradient(135deg,#1B4332,#40916C)', animClass: 'wp-forest' },
]

const STICKER_PACKS: StickerPack[] = [
  { id: 'vibes',  name: 'Vibes',  icon: '🔥', stickers: ['🔥💯','✨💫','😭💀','💀🤣','👀💭','😤💢','🙏✨','🤯💥','💅✨','😮‍💨💨','🫶🏽','🌪️⚡'] },
  { id: 'love',   name: 'Love',   icon: '💕', stickers: ['💕✨','🥰💖','💌💝','🫂❤️','😊💛','🌹❤️','💘🌸','🦋💖','🌺💜','💝🌙','🤍✨','💫💗'] },
  { id: 'campus', name: 'Campus', icon: '🎓', stickers: ['📚😤','😴📖','☕💻','🎓🔥','📝😭','🎉🏆','🍕😍','😤📊','🎮😂','🏃‍♂️💨','🤝🎓','🎭✨'] },
]

const SKIN_TONE_MODS = ['🏻','🏼','🏽','🏾','🏿']
const SKIN_TONE_COMPAT = new Set(['👍','👎','✌️','👌','🤞','🤝','👏','🙌','🙏','💪','👋','🤙','🖐️','☝️'])

type IncomingColor = { id: string; bg: string; fg: string; preview: string }

const INCOMING_COLORS: IncomingColor[] = [
  { id: '',        bg: '',        fg: '',        preview: 'var(--chat-in, var(--bg-2))' },
  { id: 'slate',   bg: '#2A2D3E', fg: '#EBEBF5', preview: '#2A2D3E' },
  { id: 'navy',    bg: '#1E3A5F', fg: '#FFFFFF', preview: '#1E3A5F' },
  { id: 'violet',  bg: '#2D1B69', fg: '#FFFFFF', preview: '#2D1B69' },
  { id: 'forest',  bg: '#1B3A2D', fg: '#CCFFD8', preview: '#1B3A2D' },
  { id: 'wine',    bg: '#4A1C1C', fg: '#FFD6D6', preview: '#4A1C1C' },
  { id: 'sand',    bg: '#EDE0C4', fg: '#2C1A0E', preview: '#EDE0C4' },
  { id: 'blush',   bg: '#F9D7E2', fg: '#3D1020', preview: '#F9D7E2' },
]

const FONT_SIZES: Record<ChatPrefs['fontSize'], string> = {
  sm: '0.8rem',
  md: '0.925rem',
  lg: '1.05rem',
  xl: '1.2rem',
}

const BUBBLE_SHAPE_PREVIEWS: Record<ChatPrefs['bubbleShape'], string> = {
  round: 'Soft',
  sharp: 'Square',
  pill:  'Pill',
  tail:  'Classic',
}

const GRADIENT_ENDS: { id: string; label: string }[] = [
  { id: '',        label: 'Solid'  },
  { id: '#818CF8', label: 'Indigo' },
  { id: '#38BDF8', label: 'Sky'    },
  { id: '#34D399', label: 'Mint'   },
  { id: '#F472B6', label: 'Pink'   },
  { id: '#FB923C', label: 'Orange' },
  { id: '#FACC15', label: 'Gold'   },
  { id: '#E2E8F0', label: 'Pearl'  },
]


const QUICK_EMOJIS = ['❤️', '😂', '🔥', '👍', '🎉', '😡', '😢', '👀']
const RECENTS_TAB = -1

const EMOJI_TABS: { icon: string; emojis: string[] }[] = [
  {
    icon: '😊',
    emojis: ['😀','😃','😄','😁','😅','😂','🤣','🥹','😊','😇','🥰','😍','🤩','😎','🤔','😏','😒','😢','😭','😤','😠','😡','🤯','😳','🥵','🥶','😱','😨','🤗','🫡','🤭','🤫','😶','🙄','😬','😮','🥱','😴','🫠','😷','🤒','🤕','🥴','🫥'],
  },
  {
    icon: '👍',
    emojis: ['👍','👎','👌','✌️','🤞','🫰','🤝','👏','🙌','🤲','🙏','💪','🫶','❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','❤️‍🔥','💯','🔥','✨','⭐','🌟','💫','💥','🎉','🎊','🏆','🎁','💎','🚀','🌈','☀️','🌙','❄️'],
  },
  {
    icon: '🐶',
    emojis: ['🐶','🐱','🐭','🐰','🦊','🐻','🐼','🐯','🦁','🐮','🐷','🐸','🐵','🐔','🐧','🦆','🦅','🦉','🐺','🐴','🦄','🐝','🦋','🐢','🐍','🐙','🦑','🐬','🐳','🦈','🦁','🐘','🦒','🦓','🦍','🦧','🐿️','🦔'],
  },
  {
    icon: '🍕',
    emojis: ['🍕','🍔','🍟','🌮','🌯','🍜','🍝','🍣','🍱','🍙','🥗','🥘','🍲','🥪','🥨','🧀','🍞','🧇','🥞','🍳','🍩','🍪','🍰','🎂','🧁','🍫','🍬','🍭','🍿','🧋','☕','🍵','🧃','🥤','🍺','🍻','🍾','🥂','🍷','🍸','🍹'],
  },
]

const EMOJI_SEARCH_NAMES: Record<string, string> = {
  '😀': 'grin smile happy face', '😃': 'smile happy', '😄': 'smile laugh happy', '😁': 'grin comedy happy',
  '😅': 'sweat laugh awkward comedy', '😂': 'laugh tears comedy lol', '🤣': 'rolling laugh comedy rofl',
  '🥹': 'teary grateful emotional', '😊': 'smile blush happy', '🥰': 'love hearts smiling',
  '😍': 'love heart eyes crush', '😘': 'kiss love', '🤩': 'star struck wow', '😎': 'cool sunglasses',
  '🤔': 'thinking hmm', '😏': 'smirk', '😢': 'sad cry tear', '😭': 'sad crying sob',
  '😤': 'angry frustrated steam', '😠': 'angry mad', '😡': 'angry rage mad', '🤯': 'mind blown',
  '😳': 'flushed embarrassed', '😮': 'wow surprised', '🤭': 'giggle comedy', '🙄': 'eyeroll',
  '👍': 'like thumbs up yes', '👎': 'dislike thumbs down no', '👌': 'ok perfect', '✌️': 'peace victory',
  '🤞': 'fingers crossed luck', '🤝': 'handshake deal', '👏': 'clap applause', '🙌': 'celebrate raised hands',
  '🙏': 'pray please thanks', '💪': 'strong muscle', '🫶': 'heart hands love', '❤️': 'heart love red',
  '🧡': 'orange heart love', '💛': 'yellow heart love', '💚': 'green heart love', '💙': 'blue heart love',
  '💜': 'purple heart love', '🖤': 'black heart love', '🤍': 'white heart love', '💔': 'broken heart sad',
  '❤️‍🔥': 'heart fire love hot', '💯': 'hundred perfect', '🔥': 'fire hot lit', '✨': 'sparkles magic',
  '⭐': 'star', '🌟': 'glowing star', '💫': 'dizzy sparkle', '💥': 'boom explosion',
  '🎉': 'party confetti celebrate', '🎊': 'confetti celebrate', '🏆': 'trophy win', '🎁': 'gift present',
  '🚀': 'rocket launch', '🌈': 'rainbow', '☀️': 'sun', '🌙': 'moon', '❄️': 'snow cold',
  '💀': 'skull dead comedy', '🥺': 'pleading sad cute', '☹️': 'frown sad', '💢': 'anger angry',
}

function getRecentEmojis(): string[] {
  try { return JSON.parse(localStorage.getItem('cx:recent-emojis') ?? '[]') } catch { return [] }
}

function rememberEmoji(emoji: string) {
  try {
    const next = [emoji, ...getRecentEmojis().filter(e => e !== emoji)].slice(0, 32)
    localStorage.setItem('cx:recent-emojis', JSON.stringify(next))
  } catch {}
}

type QueuedReaction = {
  id: string
  messageId: string
  userId: string
  emoji: string
  remove: boolean
}

const REACTION_RETRY_KEY = 'cx:reaction-retry-queue'

function getQueuedReactions(): QueuedReaction[] {
  try { return JSON.parse(localStorage.getItem(REACTION_RETRY_KEY) ?? '[]') } catch { return [] }
}

function setQueuedReactions(queue: QueuedReaction[]) {
  try { localStorage.setItem(REACTION_RETRY_KEY, JSON.stringify(queue)) } catch {}
}

function queueReactionRetry(action: Omit<QueuedReaction, 'id'>) {
  const queue = getQueuedReactions().filter(q => !(q.messageId === action.messageId && q.userId === action.userId && q.emoji === action.emoji))
  queue.push({ ...action, id: `reaction-${Date.now()}-${Math.random()}` })
  setQueuedReactions(queue)
}

function getChatPrefs(conversationId: string): ChatPrefs {
  const globalPrefs = getGlobalChatPrefs()
  const defaults: ChatPrefs = {
    ...DEFAULT_GLOBAL_CHAT_PREFS,
    wallpaper: 'plain', wallpaperFit: 'cover', wallpaperPosition: 'center',
  }
  try {
    const stored = JSON.parse(localStorage.getItem(PREF_KEY(conversationId)) ?? '{}')
    const wallpaperPrefs: Partial<ChatPrefs> = {}
    if (stored.wallpaper) wallpaperPrefs.wallpaper = stored.wallpaper
    if (stored.customWallpaper) wallpaperPrefs.customWallpaper = stored.customWallpaper
    if (stored.wallpaperFit) wallpaperPrefs.wallpaperFit = stored.wallpaperFit
    if (stored.wallpaperPosition) wallpaperPrefs.wallpaperPosition = stored.wallpaperPosition
    if (typeof stored.wallpaper === 'string' && stored.wallpaper.startsWith('url(')) {
      const match = stored.wallpaper.match(/^url\((.*)\)\s/i)
      return {
        ...defaults,
        ...globalPrefs,
        wallpaper: 'custom',
        customWallpaper: match?.[1] ?? stored.wallpaper.replace(/^url\(|\).*$/g, ''),
      }
    }
    return { ...defaults, ...globalPrefs, ...wallpaperPrefs }
  } catch {
    return { ...defaults, ...globalPrefs }
  }
}

function getWallpaperStyle(prefs: ChatPrefs): React.CSSProperties {
  if (prefs.wallpaper === 'custom' && prefs.customWallpaper) {
    return {
      backgroundColor: 'var(--bg)',
      backgroundImage: `url(${prefs.customWallpaper})`,
      backgroundSize: prefs.wallpaperFit === 'repeat' ? 'auto' : prefs.wallpaperFit,
      backgroundPosition: prefs.wallpaperPosition,
      backgroundRepeat: prefs.wallpaperFit === 'repeat' ? 'repeat' : 'no-repeat',
    }
  }

  const preset = CHAT_WALLPAPERS.find(w => w.id === prefs.wallpaper) ?? CHAT_WALLPAPERS[0]
  return { background: preset.background }
}

function deriveAliasColor(name: string): string {
  const palette = ['#C026D3','#7C3AED','#0EA5E9','#10B981','#F59E0B','#EF4444','#EC4899','#6366F1','#14B8A6','#F97316']
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0
  return palette[Math.abs(h) % palette.length]
}

function applyTone(emoji: string, tone: string): string {
  if (!tone || !SKIN_TONE_COMPAT.has(emoji)) return emoji
  return emoji + tone
}

function getBubbleRadius(shape: ChatPrefs['bubbleShape'], isMe: boolean, isLast: boolean): string {
  if (shape === 'sharp') return '8px'
  if (shape === 'pill')  return '999px'
  const r = 18
  const tail = shape === 'tail' ? 0 : 4
  return isMe
    ? `${r}px ${r}px ${isLast ? tail : r}px ${r}px`
    : `${r}px ${r}px ${r}px ${isLast ? tail : r}px`
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatDateSep(iso: string) {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
}

function needsSep(curr: Message, prev: Message | undefined) {
  if (!prev) return true
  return new Date(curr.created_at).toDateString() !== new Date(prev.created_at).toDateString()
}

const ChatWindow: React.FC<{ conversationId: string; onClose?: () => void; onBack?: () => void; onViewProfile?: (userId: string) => void }> = ({ conversationId, onBack, onViewProfile }) => {
  const { user, profile } = useAuth()
  const { showToast } = useToast()
  const [messages, setMessages] = useState<Message[]>(() => getCached<Message[]>(CACHE_KEY(conversationId)) ?? [])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<BlobPart[]>([])
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [typingUsers, setTypingUsers] = useState<string[]>([])
  const [showEmoji, setShowEmoji] = useState(false)
  const [showCustomize, setShowCustomize] = useState(false)
  const [emojiTab, setEmojiTab] = useState(RECENTS_TAB)
  const [emojiQuery, setEmojiQuery] = useState('')
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => getRecentEmojis())
  const [contact, setContact] = useState<{ username: string; avatar_url?: string | null }>({ username: 'Chat' })
  const [convMeta, setConvMeta] = useState<{ type: string; name: string | null } | null>(null)
  const [chatPrefs, setChatPrefs] = useState<ChatPrefs>(() => getChatPrefs(conversationId))
  const [reactions, setReactions] = useState<Record<string, Record<string, number>>>({})
  const [myReactions, setMyReactions] = useState<Record<string, Set<string>>>({})
  const [activePicker, setActivePicker] = useState<string | null>(null)
  const [visibleTimestamps, setVisibleTimestamps] = useState<Set<string>>(new Set())
  const [skinTone, setSkinTone] = useState<string>(() => getGlobalChatPrefs().reactionSkinTone)
  const [stickerPackIdx, setStickerPackIdx] = useState(0)
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [wallpaperStaging, setWallpaperStaging] = useState<string | null>(null)
  const [wallpaperPan, setWallpaperPan] = useState({ x: 0, y: 0 })
  const [wallpaperZoom, setWallpaperZoom] = useState(1)
  const wallpaperPanStart = useRef<{ x: number; y: number; ox: number; oy: number; dist?: number; oz?: number } | null>(null)
  const [swipingMsg, setSwipingMsg] = useState<{ id: string; dx: number } | null>(null)
  const [showContactProfile, setShowContactProfile] = useState(false)
  const [contactProfile, setContactFullProfile] = useState<any>(null)
  const [contactUserId, setContactUserId] = useState<string | null>(null)
  const [seenByOther, setSeenByOther] = useState<Set<string>>(new Set())
  const [selectMode, setSelectMode] = useState(false)
  const [selectedMsgs, setSelectedMsgs] = useState<Set<string>>(new Set())
  const [gifQuery, setGifQuery] = useState('')
  const [gifResults, setGifResults] = useState<GiphyGif[]>([])
  const [gifLoading, setGifLoading] = useState(false)
  const [gifOffset, setGifOffset] = useState(0)
  const [gifHasMore, setGifHasMore] = useState(true)
  const [unreadFromId, setUnreadFromId] = useState<string | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [showJumpLatest, setShowJumpLatest] = useState(false)
  const gifContainerRef = useRef<HTMLDivElement>(null)

  const messagesRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const messageNodeRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const wallpaperInputRef = useRef<HTMLInputElement>(null)
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const presenceChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const emojiEffectChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const seenIds = useRef<Set<string>>(new Set())
  const reactDebounce = useRef<Set<string>>(new Set())
  const pendingReactions = useRef<Set<string>>(new Set())
  const lastReactTime = useRef(0)
  const lastTap = useRef(0)
  const isFirstLoad = useRef(true)
  const swipeTouchStart = useRef<{ id: string; x: number; y: number } | null>(null)
  const didSwipe = useRef(false)
  const lastTouchBubbleTap = useRef(0)
  const emojiTapStreak = useRef<{ messageId: string; content: string; count: number; at: number } | null>(null)

  const GIF_TAB = EMOJI_TABS.length + 1
  const STAMP_TAB = EMOJI_TABS.length + 2

  const searchGifs = useCallback(async (q: string, offset = 0) => {
    const key = import.meta.env.VITE_GIPHY_KEY
    if (!key) return
    setGifLoading(true)
    try {
      const LIMIT = 20
      const base = q.trim()
        ? `https://api.giphy.com/v1/gifs/search?api_key=${key}&q=${encodeURIComponent(q)}&rating=pg-13`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${key}&rating=pg-13`
      const res = await fetch(`${base}&limit=${LIMIT}&offset=${offset}`)
      const json = await res.json()
      const incoming: GiphyGif[] = json.data ?? []
      setGifResults(prev => offset === 0 ? incoming : [...prev, ...incoming])
      setGifOffset(offset + LIMIT)
      setGifHasMore(incoming.length === LIMIT)
    } catch (e) { console.error('[gif]', e) } finally {
      setGifLoading(false)
    }
  }, [])

  const activeTheme = CHAT_THEMES.find(t => t.id === chatPrefs.theme) ?? CHAT_THEMES[0]
  const wallpaperStyle = getWallpaperStyle(chatPrefs)
  const wallpaperEntry = CHAT_WALLPAPERS.find(w => w.id === chatPrefs.wallpaper) ?? CHAT_WALLPAPERS[0]
  const activeInColor = INCOMING_COLORS.find(c => c.id === chatPrefs.inColor) ?? INCOMING_COLORS[0]
  const vibeColor = (chatPrefs.vibeMode && profile?.alias_name) ? deriveAliasColor(profile.alias_name) : null
  const tintCss = chatPrefs.tintOpacity > 0
    ? (chatPrefs.tintMode === 'dark'
        ? `rgba(0,0,0,${(chatPrefs.tintOpacity / 100).toFixed(2)})`
        : `rgba(255,255,255,${(chatPrefs.tintOpacity / 100).toFixed(2)})`)
    : ''

  // Fetch conversation metadata + contact name
  useEffect(() => {
    if (!conversationId || !user) return
    supabase
      .from('conversations')
      .select('type, name')
      .eq('id', conversationId)
      .single()
      .then(({ data: conv }) => {
        if (conv) setConvMeta({ type: conv.type, name: conv.name })
        if (conv?.type !== 'group') {
          supabase
            .from('conversation_members')
            .select('user_id, users ( username, avatar_url )')
            .eq('conversation_id', conversationId)
            .neq('user_id', user.id)
            .limit(1)
            .then(({ data }) => {
              const member = (data?.[0] as any)
              const other = member?.users
              if (other?.username) setContact({ username: other.username, avatar_url: other.avatar_url })
              if (member?.user_id) setContactUserId(member.user_id)
            })
        }
      })
  }, [conversationId, user])

  useEffect(() => {
    setChatPrefs(getChatPrefs(conversationId))
    setShowCustomize(false)
  }, [conversationId])

  useEffect(() => {
    const syncGlobalPrefs = () => {
      setChatPrefs(getChatPrefs(conversationId))
      setSkinTone(getGlobalChatPrefs().reactionSkinTone)
    }
    window.addEventListener(CHAT_PREF_CHANGED_EVENT, syncGlobalPrefs)
    window.addEventListener('storage', syncGlobalPrefs)
    return () => {
      window.removeEventListener(CHAT_PREF_CHANGED_EVENT, syncGlobalPrefs)
      window.removeEventListener('storage', syncGlobalPrefs)
    }
  }, [conversationId])


  useEffect(() => {
    if (!user) {
      setMyReactions({})
      pendingReactions.current.clear()
      reactDebounce.current.clear()
    }
  }, [user])

  useEffect(() => {
    const flushQueuedReactions = async () => {
      if (!user || !navigator.onLine) return
      const queue = getQueuedReactions()
      if (!queue.length) return

      const remaining: QueuedReaction[] = []
      for (const action of queue) {
        if (action.userId !== user.id) {
          remaining.push(action)
          continue
        }

        const key = `${action.messageId}:${action.emoji}`
        pendingReactions.current.add(key)
        const { error } = action.remove
          ? await supabase.from('message_reactions').delete().match({
            message_id: action.messageId,
            user_id: action.userId,
            emoji: action.emoji,
          })
          : await supabase.from('message_reactions').insert({
            message_id: action.messageId,
            user_id: action.userId,
            emoji: action.emoji,
          })

        if (error && error.code !== '23505') remaining.push(action)
        setTimeout(() => pendingReactions.current.delete(key), 900)
      }
      setQueuedReactions(remaining)
    }

    window.addEventListener('online', flushQueuedReactions)
    flushQueuedReactions()
    return () => window.removeEventListener('online', flushQueuedReactions)
  }, [user])

  useEffect(() => {
    if (!conversationId) return
    seenIds.current = new Set()
    fetchMessages()

    const msgChannel = supabase.channel(`conv-${conversationId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      }, (payload: any) => {
        const incomingId: string = payload.new.id
        if (!seenIds.current.has(incomingId)) fetchNewMessage(incomingId)
      })
      .subscribe()

    presenceChannel.current = supabase.channel(`typing:${conversationId}`, {
      config: { presence: { key: user?.id ?? '' } },
    })
    presenceChannel.current
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.current!.presenceState()
        const typing = Object.values(state)
          .flat()
          .filter((p: any) => p.typing && p.user_id !== user?.id)
          .map((p: any) => p.username as string)
        setTypingUsers(typing)
      })
      .subscribe()

    emojiEffectChannel.current = supabase.channel(`emoji-effects:${conversationId}`, {
      config: { broadcast: { self: false } },
    })
    emojiEffectChannel.current
      .on('broadcast', { event: 'emoji_effect' }, ({ payload }: any) => {
        if (payload?.senderId === user?.id) return
        if (typeof payload?.emoji === 'string') {
          const origin = typeof payload?.messageId === 'string' ? getMessageOrigin(payload.messageId) : undefined
          triggerEffect(payload.emoji, { origin, intensity: payload?.intensity === 'mega' ? 'mega' : 'normal' })
        }
      })
      .subscribe()

    // Realtime: read receipts — track when the other person reads my messages
    const readsChannel = supabase
      .channel(`reads:${conversationId}:${user?.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'message_reads' }, (payload: any) => {
        const { message_id, user_id } = payload.new
        if (user_id !== user?.id) {
          setSeenByOther(prev => new Set([...prev, message_id]))
        }
      })
      .subscribe()

    // Realtime: reactions INSERT/DELETE
    const reactChannel = supabase
      .channel(`reactions:${conversationId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'message_reactions' }, (payload: any) => {
        const { message_id, emoji, user_id } = payload.new
        const key = `${message_id}:${emoji}`
        if (user_id === user?.id && pendingReactions.current.has(key)) return
        setReactions(prev => {
          const cur = { ...(prev[message_id] || {}) }
          cur[emoji] = (cur[emoji] || 0) + 1
          return { ...prev, [message_id]: cur }
        })
        if (user_id === user?.id) {
          setMyReactions(prev => {
            const s = new Set(prev[message_id] ?? [])
            s.add(emoji)
            return { ...prev, [message_id]: s }
          })
        }
        if (user_id !== user?.id) triggerEffect(emoji, { origin: getMessageOrigin(message_id) })
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'message_reactions' }, (payload: any) => {
        const { message_id, emoji, user_id } = payload.old
        const key = `${message_id}:${emoji}`
        if (user_id === user?.id && pendingReactions.current.has(key)) return
        setReactions(prev => {
          const cur = { ...(prev[message_id] || {}) }
          cur[emoji] = Math.max(0, (cur[emoji] || 1) - 1)
          if (cur[emoji] === 0) delete cur[emoji]
          return { ...prev, [message_id]: cur }
        })
        if (user_id === user?.id) {
          setMyReactions(prev => {
            const s = new Set(prev[message_id] ?? [])
            s.delete(emoji)
            return { ...prev, [message_id]: s }
          })
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(msgChannel)
      supabase.removeChannel(reactChannel)
      supabase.removeChannel(readsChannel)
      if (presenceChannel.current) supabase.removeChannel(presenceChannel.current)
      if (emojiEffectChannel.current) supabase.removeChannel(emojiEffectChannel.current)
      clearTimeout(typingTimeout.current)
    }
  }, [conversationId])

  useEffect(() => {
    if (isFirstLoad.current && messages.length > 0) {
      isFirstLoad.current = false
      scrollToBottom(true)   // instant — no animated sweep on open
    } else if (isNearBottom()) {
      scrollToBottom()
    }
  }, [messages])

  useEffect(() => {
    const update = () => {
      requestAnimationFrame(() => scrollToBottom())
    }
    window.visualViewport?.addEventListener('resize', update)
    window.visualViewport?.addEventListener('scroll', update)
    window.addEventListener('focusin', update)
    return () => {
      window.visualViewport?.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('scroll', update)
      window.removeEventListener('focusin', update)
    }
  }, [])

  useEffect(() => {
    requestAnimationFrame(() => scrollToBottom())
  }, [showEmoji])

  // Resume sync: when tab/app returns from background, force-refresh read state.
  // Realtime usually auto-reconnects, but missed events between sleep and resume
  // would otherwise leave stale ticks until next manual refetch.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !user) return
      console.log('[reads] resume — refetching reads')
      const myMsgIds = messages.filter(m => m.sender_id === user.id).map(m => m.id)
      if (myMsgIds.length) fetchExistingReads(myMsgIds)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, user])

  const fetchMessages = async () => {
    const { data, error } = await supabase
      .from('messages').select('*, sender:sender_id ( username, avatar_url )')
      .eq('conversation_id', conversationId).order('created_at', { ascending: true })
    if (!error && data) {
      data.forEach((m: Message) => seenIds.current.add(m.id))
      setMessages(data)
      setCached(CACHE_KEY(conversationId), data)
      fetchReactions(data.map((m: Message) => m.id))
      // Mark conversation read in sidebar (last_read_at)
      if (user) {
        supabase.from('conversation_members')
          .update({ last_read_at: new Date().toISOString() })
          .eq('conversation_id', conversationId)
          .eq('user_id', user.id)
          .then(() => {})
        appEvents.emit('conv:read', conversationId)
      }
      // Mark all messages from others as read, and load existing reads on my messages
      const myMsgIds = data.filter((m: Message) => m.sender_id === user?.id).map((m: Message) => m.id)
      const otherMsgIds = data.filter((m: Message) => m.sender_id !== user?.id).map((m: Message) => m.id)
      if (otherMsgIds.length) markMessagesRead(otherMsgIds)
      if (myMsgIds.length) fetchExistingReads(myMsgIds)
    }
    setLoading(false)
  }

  // Mark messages (from others) as read by me
  const markMessagesRead = async (messageIds: string[]) => {
    if (!user || !messageIds.length) return
    await supabase.from('message_reads').upsert(
      messageIds.map(id => ({ message_id: id, user_id: user.id })),
      { onConflict: 'message_id,user_id', ignoreDuplicates: true }
    )
  }

  // Load which of my messages have already been read by someone else
  const fetchExistingReads = async (myMessageIds: string[]) => {
    if (!user || !myMessageIds.length) return
    const { data } = await supabase
      .from('message_reads')
      .select('message_id')
      .in('message_id', myMessageIds)
      .neq('user_id', user.id)
    if (data?.length) {
      setSeenByOther(new Set(data.map((r: any) => r.message_id)))
    }
  }

  const fetchNewMessage = async (messageId: string) => {
    seenIds.current.add(messageId)
    const { data, error } = await supabase
      .from('messages').select('*, sender:sender_id ( username, avatar_url )')
      .eq('id', messageId).single()
    if (!error && data) {
      setMessages(prev => {
        const withoutOptimistic = prev.filter(m => {
          if (!m._status) return true
          if (m._status === 'failed') return true
          return m.id === data.id ? false : !m.id.startsWith('temp-') || m.sender_id !== data.sender_id
        })
        const alreadyExists = withoutOptimistic.some(m => m.id === data.id)
        if (alreadyExists) return withoutOptimistic
        const updated = [...withoutOptimistic, data]
        setCached(CACHE_KEY(conversationId), updated.filter(m => !m._status))
        return updated
      })
      // If this is an incoming message, mark it as read immediately + update sidebar badge
      if (data.sender_id !== user?.id) {
        if (isNearBottom()) {
          markMessagesRead([data.id])
          supabase.from('conversation_members')
            .update({ last_read_at: new Date().toISOString() })
            .eq('conversation_id', conversationId)
            .eq('user_id', user!.id)
            .then(() => {})
          appEvents.emit('conv:read', conversationId)
        } else {
          setUnreadFromId(prev => prev ?? data.id)
          setUnreadCount(prev => prev + 1)
          setShowJumpLatest(true)
        }
        if (data.content && isEmojiOnly(data.content)) {
          window.setTimeout(() => triggerEffect(data.content, { origin: getMessageOrigin(data.id) }), 80)
        }
      }
    }
  }

  const fetchReactions = async (msgIds: string[]) => {
    if (!msgIds.length) return
    const { data } = await supabase
      .from('message_reactions')
      .select('message_id, emoji, user_id')
      .in('message_id', msgIds)
    if (!data) return
    const counts: Record<string, Record<string, number>> = {}
    const mine: Record<string, Set<string>> = {}
    data.forEach(r => {
      if (!counts[r.message_id]) counts[r.message_id] = {}
      counts[r.message_id][r.emoji] = (counts[r.message_id][r.emoji] || 0) + 1
      if (r.user_id === user?.id) {
        if (!mine[r.message_id]) mine[r.message_id] = new Set()
        mine[r.message_id].add(r.emoji)
      }
    })
    setReactions(counts)
    setMyReactions(mine)
  }

  const handleReact = async (messageId: string, emoji: string) => {
    if (!user) return
    rememberEmoji(emoji)
    setRecentEmojis(getRecentEmojis())
    const key = `${messageId}:${emoji}`
    const now = Date.now()
    if (now - lastReactTime.current < 500) return
    if (pendingReactions.current.has(key) || reactDebounce.current.has(key)) return
    lastReactTime.current = now
    pendingReactions.current.add(key)
    reactDebounce.current.add(key)
    setTimeout(() => reactDebounce.current.delete(key), 700)

    const alreadyReacted = myReactions[messageId]?.has(emoji) ?? false

    setReactions(prev => {
      const cur = { ...(prev[messageId] || {}) }
      if (alreadyReacted) {
        cur[emoji] = Math.max(0, (cur[emoji] || 1) - 1)
        if (cur[emoji] === 0) delete cur[emoji]
      } else {
        cur[emoji] = (cur[emoji] || 0) + 1
      }
      return { ...prev, [messageId]: cur }
    })
    setMyReactions(prev => {
      const s = new Set(prev[messageId] ?? [])
      if (alreadyReacted) s.delete(emoji)
      else s.add(emoji)
      return { ...prev, [messageId]: s }
    })

    if (!alreadyReacted) triggerEffect(emoji, { origin: getMessageOrigin(messageId) })
    setActivePicker(null)

    try {
      if (alreadyReacted) {
        const { error } = await supabase.from('message_reactions')
          .delete()
          .match({ message_id: messageId, user_id: user.id, emoji })
        if (error) throw error
      } else {
        const { error } = await supabase.from('message_reactions')
          .insert({ message_id: messageId, user_id: user.id, emoji })
        if (error?.code === '23505') {
          setReactions(prev => {
            const cur = { ...(prev[messageId] || {}) }
            cur[emoji] = Math.max(0, (cur[emoji] || 1) - 1)
            if (cur[emoji] === 0) delete cur[emoji]
            return { ...prev, [messageId]: cur }
          })
        } else if (error) {
          throw error
        }
      }
    } catch (error: any) {
      if (!navigator.onLine) {
        queueReactionRetry({ messageId, userId: user.id, emoji, remove: alreadyReacted })
      } else if (error?.code !== '23505') {
        setReactions(prev => {
          const cur = { ...(prev[messageId] || {}) }
          if (alreadyReacted) cur[emoji] = (cur[emoji] || 0) + 1
          else cur[emoji] = Math.max(0, (cur[emoji] || 1) - 1)
          if (cur[emoji] === 0) delete cur[emoji]
          return { ...prev, [messageId]: cur }
        })
        setMyReactions(prev => {
          const s = new Set(prev[messageId] ?? [])
          if (alreadyReacted) s.add(emoji)
          else s.delete(emoji)
          return { ...prev, [messageId]: s }
        })
      }
    } finally {
      setTimeout(() => pendingReactions.current.delete(key), 900)
    }
  }

  const handlePressStart = (messageId: string) => {
    longPressTimer.current = setTimeout(() => setActivePicker(p => p === messageId ? null : messageId), 420)
  }
  const handlePressEnd = () => clearTimeout(longPressTimer.current)

  const handleBubbleTap = (messageId: string, content?: string | null) => {
    const now = Date.now()
    if (content && isEmojiOnly(content)) {
      handleEmojiBubbleTap(messageId, content, now)
    } else if (now - lastTap.current < 300) {
      handleReact(messageId, applyTone('❤️', skinTone))
    } else if (chatPrefs.timestampMode === 'tap') {
      setVisibleTimestamps(prev => {
        const next = new Set(prev)
        if (next.has(messageId)) next.delete(messageId)
        else next.add(messageId)
        return next
      })
    }
    lastTap.current = now
  }

  const broadcastTyping = (typing: boolean) => {
    presenceChannel.current?.track({ user_id: user?.id, username: user?.email?.split('@')[0], typing })
  }

  const autoResize = useCallback(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'
  }, [])

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(e.target.value)
    autoResize()
    broadcastTyping(true)
    clearTimeout(typingTimeout.current)
    typingTimeout.current = setTimeout(() => broadcastTyping(false), 2000)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      doSend()
    }
  }

  const doSend = async (extra?: { url: string; type: 'image' | 'video' } | { content: string }) => {
    const mediaInfo = extra && 'url' in extra ? extra : undefined
    const textOverride = extra && 'content' in extra ? extra.content : undefined
    const content = textOverride ?? draft.trim()
    if (!user || (!content && !mediaInfo)) return

    broadcastTyping(false)
    clearTimeout(typingTimeout.current)

    const pendingReply = replyTo
    if (!textOverride) {
      setDraft('')
      if (textareaRef.current) { textareaRef.current.style.height = 'auto' }
      requestAnimationFrame(() => textareaRef.current?.focus())
    }
    setReplyTo(null)
    requestAnimationFrame(() => scrollToBottom())
    setTimeout(() => scrollToBottom(), 50)

    const replyPrefix = pendingReply
      ? `[↩${pendingReply.id}:${(pendingReply.media_url ? '📎 Media' : pendingReply.content ?? '').slice(0, 60)}]\n`
      : ''
    const finalContent = replyPrefix ? replyPrefix + content : content

    const tempId = `temp-${Date.now()}`
    const optimistic: Message = {
      id: tempId, sender_id: user.id,
      content: finalContent || null,
      media_url: mediaInfo?.url ?? null,
      media_type: mediaInfo?.type ?? null,
      created_at: new Date().toISOString(),
      sender: { username: 'You' },
      _status: 'sending',
    }
    setMessages(prev => [...prev, optimistic])

    // Fire emoji effect on send (optimistic — no DB needed)
    if (content && isEmojiOnly(content)) {
      rememberEmoji(content)
      setRecentEmojis(getRecentEmojis())
      const emoji = getFirstEmoji(content)
      if (emoji) {
        window.setTimeout(() => {
          triggerEffect(content, { origin: getMessageOrigin(tempId) ?? { x: 50, y: 82 } })
        }, 60)
      }
    }


    const { data: inserted, error } = await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content: finalContent || null,
      media_url: mediaInfo?.url ?? null,
      media_type: mediaInfo?.type ?? null,
    }).select('id').single()

    if (error) {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, _status: 'failed' } : m))
    } else {
      if (inserted?.id) seenIds.current.add(inserted.id)
      // Swap temp id → real DB id so seen-tick lookups match (seenByOther uses real UUIDs)
      setMessages(prev => prev.map(m =>
        m.id === tempId ? { ...m, id: inserted?.id ?? m.id, _status: 'sent' } : m
      ))
      track('message_sent', { has_media: !!mediaInfo })
    }
  }

  const retryMessage = async (msg: Message) => {
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, _status: 'sending' } : m))
    const { error } = await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: user!.id,
      content: msg.content,
      media_url: msg.media_url,
      media_type: msg.media_type,
    })
    if (error) {
      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, _status: 'failed' } : m))
    } else {
      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, _status: 'sent' } : m))
    }
  }

  const deleteMessage = async (msgId: string, forEveryone: boolean) => {
    setActivePicker(null)
    setMessages(prev => prev.filter(m => m.id !== msgId))
    if (forEveryone) {
      await supabase.from('messages').delete().eq('id', msgId).eq('sender_id', user!.id)
    }
  }

  const plainMessageText = (msg: Message) =>
    msg.media_url ? 'Media' : (msg.content ?? '').replace(/^\[↩[^\]]*\]\n?/, '')

  const copyMessage = async (msg: Message) => {
    setActivePicker(null)
    const text = plainMessageText(msg)
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      showToast('Copied', 'success')
    } catch { showToast('Copy failed', 'error') }
  }

  const forwardMessage = async (msg: Message) => {
    setActivePicker(null)
    const text = plainMessageText(msg)
    if (!text) return
    if (navigator.share) {
      try { await navigator.share({ text }) } catch { /* user cancelled */ }
    } else {
      try {
        await navigator.clipboard.writeText(text)
        showToast('Copied to clipboard', 'success')
      } catch { showToast('Forward failed', 'error') }
    }
  }

  const startReply = (msg: Message) => {
    setActivePicker(null)
    setReplyTo(msg)
    textareaRef.current?.focus()
  }

  const startSelectFromPicker = (msgId: string) => {
    setActivePicker(null)
    setSelectMode(true)
    setSelectedMsgs(new Set([msgId]))
  }

  const deleteBulk = async () => {
    if (!selectedMsgs.size) return
    const ids = Array.from(selectedMsgs)
    setMessages(prev => prev.filter(m => !selectedMsgs.has(m.id)))
    setSelectedMsgs(new Set())
    setSelectMode(false)
    // Only hard-delete own messages; others just disappear locally
    const myIds = ids.filter(id => messages.find(m => m.id === id)?.sender_id === user?.id)
    if (myIds.length) {
      await supabase.from('messages').delete().in('id', myIds).eq('sender_id', user!.id)
    }
  }

  const toggleSelectMsg = (id: string) => {
    setSelectedMsgs(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setUploadingMedia(true)
    try {
      const compressed = await compressImage(file)
      const filePath = `${user.id}/${Date.now()}.${compressed.name.split('.').pop()}`
      const { error } = await supabase.storage.from('chat-media').upload(filePath, compressed)
      if (!error) {
        const { data: { publicUrl } } = supabase.storage.from('chat-media').getPublicUrl(filePath)
        await doSend({ url: publicUrl, type: file.type.startsWith('image/') ? 'image' : 'video' })
      }
    } finally { setUploadingMedia(false) }
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioChunksRef.current = []
      const mr = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4' })
      mr.ondataavailable = e => { if (e.data.size > 0) audioChunksRef.current.push(e.data) }
      mr.onstop = () => {
        stream.getTracks().forEach(t => t.stop())
        const blob = new Blob(audioChunksRef.current, { type: mr.mimeType })
        setAudioBlob(blob)
        setAudioPreviewUrl(URL.createObjectURL(blob))
      }
      mr.start(100)
      mediaRecorderRef.current = mr
      setIsRecording(true)
      setRecordingSeconds(0)
      recordingTimerRef.current = setInterval(() => setRecordingSeconds(s => s + 1), 1000)
    } catch {
      // mic permission denied — silently ignore
    }
  }

  const stopRecording = () => {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current)
    mediaRecorderRef.current?.stop()
    setIsRecording(false)
  }

  const cancelRecording = () => {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current)
    mediaRecorderRef.current?.stream.getTracks().forEach(t => t.stop())
    mediaRecorderRef.current?.stop()
    setIsRecording(false)
    setAudioBlob(null)
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl)
    setAudioPreviewUrl(null)
  }

  const sendVoiceNote = async () => {
    if (!audioBlob || !user) return
    setUploadingMedia(true)
    try {
      const ext = audioBlob.type.includes('webm') ? 'webm' : 'm4a'
      const filePath = `${user.id}/${Date.now()}.${ext}`
      const { error } = await supabase.storage.from('chat-media').upload(filePath, audioBlob, { contentType: audioBlob.type })
      if (!error) {
        const { data: { publicUrl } } = supabase.storage.from('chat-media').getPublicUrl(filePath)
        await doSend({ url: publicUrl, type: 'audio' } as any)
      }
    } finally {
      setUploadingMedia(false)
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl)
      setAudioPreviewUrl(null)
      setAudioBlob(null)
    }
  }

  const isNearBottom = () => {
    const el = messagesRef.current
    if (!el) return true
    return el.scrollHeight - el.scrollTop - el.clientHeight < 100
  }

  const scrollToBottom = (instant?: boolean) => {
    bottomRef.current?.scrollIntoView({ behavior: instant ? 'instant' as ScrollBehavior : 'smooth', block: 'end' })
    setUnreadFromId(null)
    setUnreadCount(0)
    setShowJumpLatest(false)
    if (messages.length) {
      markMessagesRead(messages.filter(m => m.sender_id !== user?.id).map(m => m.id))
    }
  }

  const getMessageOrigin = (messageId: string) => {
    const rect = messageNodeRefs.current[messageId]?.getBoundingClientRect()
    if (!rect) return undefined
    return {
      x: Math.max(6, Math.min(94, ((rect.left + rect.width / 2) / window.innerWidth) * 100)),
      y: Math.max(8, Math.min(92, ((rect.top + rect.height / 2) / window.innerHeight) * 100)),
    }
  }

  const handleEmojiBubbleTap = (messageId: string, content: string, now = Date.now()) => {
    const previous = emojiTapStreak.current
    const count = previous?.messageId === messageId && previous.content === content && now - previous.at < 850
      ? previous.count + 1
      : 1
    const intensity = count >= 3 ? 'mega' : 'normal'

    emojiTapStreak.current = intensity === 'mega'
      ? null
      : { messageId, content, count, at: now }

    replayEmojiEffect(messageId, content, intensity)
  }

  const replayEmojiEffect = (messageId: string, content: string, intensity: 'normal' | 'mega' = 'normal') => {
    const origin = getMessageOrigin(messageId)
    triggerEffect(content, { origin, intensity })
    emojiEffectChannel.current?.send({
      type: 'broadcast',
      event: 'emoji_effect',
      payload: { emoji: content, messageId, senderId: user?.id, intensity, sentAt: Date.now() },
    })
  }

  const insertEmoji = (emoji: string) => {
    rememberEmoji(emoji)
    setRecentEmojis(getRecentEmojis())
    setDraft(prev => prev + emoji)
    setTimeout(autoResize, 0)
  }

  const toggleEmojiPanel = () => {
    if (!showEmoji) {
      textareaRef.current?.blur()
      setShowCustomize(false)
      setShowEmoji(true)
    } else {
      setShowEmoji(false)
      textareaRef.current?.focus()
    }
  }

  const initials = (name: string) => name.slice(0, 1).toUpperCase()

  const openContactProfile = async () => {
    if (!contactUserId) return
    if (onViewProfile) {
      onViewProfile(contactUserId)
      return
    }
    setShowContactProfile(true)
    if (!contactProfile) {
      const { data } = await supabase.from('users')
        .select('id, username, avatar_url, cover_url, bio, full_name, website, role, status, status_emoji, status_updated_at, created_at')
        .eq('id', contactUserId).single()
      if (data) setContactFullProfile(data)
    }
  }

  const updatePrefs = (next: Partial<ChatPrefs>) => {
    setChatPrefs(prev => {
      const newPrefs = { ...prev, ...next }
      try { localStorage.setItem(PREF_KEY(conversationId), JSON.stringify(newPrefs)) } catch {}
      return newPrefs
    })
  }

  const allEmojis = EMOJI_TABS.flatMap(tab => tab.emojis)
  const emojiSearchResults = emojiQuery.trim()
    ? allEmojis.filter(emoji => {
        const q = emojiQuery.trim().toLowerCase()
        return emoji.includes(q) || (EMOJI_SEARCH_NAMES[emoji] ?? '').includes(q)
      })
    : []
  const activeEmojiGrid = emojiQuery.trim()
    ? emojiSearchResults
    : emojiTab === RECENTS_TAB
      ? recentEmojis
      : EMOJI_TABS[emojiTab]?.emojis ?? []
  const emojiPanelHeight =
    emojiTab === GIF_TAB || emojiTab === STAMP_TAB ? 360
    : emojiTab === EMOJI_TABS.length ? 260
    : 304

  const handleCustomWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const wallpaperFile = await compressImage(file)
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setWallpaperStaging(reader.result)
        setWallpaperPan({ x: 0, y: 0 })
        setWallpaperZoom(1)
      }
    }
    reader.readAsDataURL(wallpaperFile)
    e.target.value = ''
  }

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column',
      height: '100%',
      background: 'var(--chat-bg, var(--bg))',
      overflow: 'hidden',
      position: 'relative',
      ['--chat-out' as any]: vibeColor ?? activeTheme.out,
      ['--accent' as any]: activeTheme.accent,
      ...(activeInColor.bg ? { ['--chat-in' as any]: activeInColor.bg, ['--chat-in-fg' as any]: activeInColor.fg } : {}),
      ['--chat-font-size' as any]: FONT_SIZES[chatPrefs.fontSize],
    }}>

      {/* ── Header ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0.75rem',
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: '1rem', paddingRight: '1rem', paddingBottom: 0,
        height: 'calc(56px + env(safe-area-inset-top))', flexShrink: 0,
        background: 'var(--glass-nav)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        borderBottom: '1px solid var(--sep-2)',
        zIndex: 10,
      }}>
        {onBack && (
          <button
            onClick={onBack}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--chat-out, #2563EB)', display: 'flex', alignItems: 'center',
              padding: '0.35rem', borderRadius: 'var(--r-sm)', marginLeft: '-0.35rem',
            }}
          >
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
        )}

        {/* Avatar + name — tap to view profile */}
        <button
          type="button"
          onClick={openContactProfile}
          style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0, background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left' }}
        >
          <div style={{
            width: 38, height: 38, borderRadius: convMeta?.type === 'group' ? '12px' : '50%',
            background: 'var(--chat-out, #2563EB)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: '700', fontSize: '1rem', color: '#fff', flexShrink: 0,
            overflow: 'hidden',
          }}>
            {convMeta?.type === 'group'
              ? initials(convMeta.name ?? 'G')
              : contact.avatar_url
                ? <img src={contact.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : initials(contact.username)
            }
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontWeight: '600', fontSize: '0.95rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)', lineHeight: 1.2 }}>
              {convMeta?.type === 'group' ? (convMeta.name ?? 'Group Chat') : contact.username}
            </p>
            <p style={{ margin: 0, fontSize: '0.68rem', color: 'var(--text-3)', lineHeight: 1.2, marginTop: 1 }}>
              {typingUsers.length > 0
                ? <span style={{ color: 'var(--chat-out, #2563EB)' }}>{typingUsers[0]} is typing…</span>
                : convMeta?.type === 'group' ? 'group chat' : 'tap to view profile'
              }
            </p>
          </div>
        </button>
        <button
          type="button"
          aria-label="Select messages"
          onClick={() => { setSelectMode(v => !v); setSelectedMsgs(new Set()); setShowCustomize(false) }}
          style={{
            width: 36, height: 36, borderRadius: '50%',
            border: '1px solid var(--sep-2)',
            background: selectMode ? 'var(--accent-2)' : 'var(--bg-2)',
            color: selectMode ? 'var(--chat-out, #2563EB)' : 'var(--text-2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', flexShrink: 0,
          }}
        >
          <CheckSquare size={17} strokeWidth={2} />
        </button>
        <button
          type="button"
          aria-label="Change chat wallpaper"
          onClick={() => { setShowCustomize(v => !v); setShowEmoji(false) }}
          style={{
            width: 36, height: 36, borderRadius: '50%',
            border: '1px solid var(--sep-2)',
            background: showCustomize ? 'var(--accent-2)' : 'var(--bg-2)',
            color: showCustomize ? 'var(--chat-out, #2563EB)' : 'var(--text-2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', flexShrink: 0,
          }}
        >
          <ImageIcon size={17} strokeWidth={2} />
        </button>
      </div>

      {/* ── Messages ── */}
      <AnimatePresence>
        {showCustomize && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            style={{
              position: 'absolute',
              top: 'calc(62px + env(safe-area-inset-top))',
              left: 12,
              right: 12,
              zIndex: 40,
              background: 'var(--glass-modal)',
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
              border: '1px solid var(--sep-2)',
              borderRadius: 18,
              boxShadow: 'var(--shadow-lg)',
              padding: '0.875rem',
              maxHeight: 'calc(var(--vh, 1vh) * 100 - 130px)',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <p style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-1)' }}>Wallpaper</p>
              <button onClick={() => setShowCustomize(false)} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', display: 'flex' }}>
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-3)', lineHeight: 1.5, marginBottom: '0.75rem' }}>
              Chat style, emoji packs, reactions, and timestamps are now in Settings.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '0.55rem' }}>
              {CHAT_WALLPAPERS.map(wallpaper => (
                <button key={wallpaper.id} type="button" onClick={() => updatePrefs({ wallpaper: wallpaper.id })} aria-label={`Use ${wallpaper.name} wallpaper`} style={{
                  aspectRatio: '1 / 1', borderRadius: 12, background: wallpaper.preview,
                  border: chatPrefs.wallpaper === wallpaper.id ? '3px solid var(--chat-out, #2563EB)' : '1px solid var(--sep-2)',
                  cursor: 'pointer',
                }} />
              ))}
              <button type="button" onClick={() => wallpaperInputRef.current?.click()} aria-label="Upload custom wallpaper" style={{
                aspectRatio: '1 / 1', borderRadius: 12, border: '1px dashed var(--sep)', background: 'var(--bg-2)',
                backgroundImage: chatPrefs.customWallpaper ? `url(${chatPrefs.customWallpaper})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                color: chatPrefs.customWallpaper ? '#fff' : 'var(--text-2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                boxShadow: chatPrefs.wallpaper === 'custom' ? '0 0 0 3px var(--chat-out, #2563EB) inset' : 'none',
              }}>
                <ImageIcon size={18} />
              </button>
            </div>
            {chatPrefs.wallpaper === 'custom' && (
              <div style={{ marginTop: '0.8rem', display: 'grid', gap: '0.65rem' }}>
                <div>
                  <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>Fit</p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem' }}>
                    {[
                      ['cover', 'Fill'],
                      ['contain', 'Fit'],
                      ['repeat', 'Tile'],
                    ].map(([value, label]) => (
                      <button key={value} type="button" onClick={() => updatePrefs({ wallpaperFit: value as ChatPrefs['wallpaperFit'] })} style={{
                        height: 34, borderRadius: 10, border: chatPrefs.wallpaperFit === value ? '1px solid var(--chat-out, #2563EB)' : '1px solid var(--sep-2)',
                        background: chatPrefs.wallpaperFit === value ? 'var(--accent-2)' : 'var(--bg-2)',
                        color: chatPrefs.wallpaperFit === value ? 'var(--text-1)' : 'var(--text-2)',
                        cursor: 'pointer', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.74rem',
                      }}>{label}</button>
                    ))}
                  </div>
                </div>
                {chatPrefs.wallpaperFit !== 'repeat' && (
                  <div>
                    <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>Position</p>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem' }}>
                      {[
                        ['top', 'Top'],
                        ['center', 'Center'],
                        ['bottom', 'Bottom'],
                      ].map(([value, label]) => (
                        <button key={value} type="button" onClick={() => updatePrefs({ wallpaperPosition: value as ChatPrefs['wallpaperPosition'] })} style={{
                          height: 34, borderRadius: 10, border: chatPrefs.wallpaperPosition === value ? '1px solid var(--chat-out, #2563EB)' : '1px solid var(--sep-2)',
                          background: chatPrefs.wallpaperPosition === value ? 'var(--accent-2)' : 'var(--bg-2)',
                          color: chatPrefs.wallpaperPosition === value ? 'var(--text-1)' : 'var(--text-2)',
                          cursor: 'pointer', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.74rem',
                        }}>{label}</button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            <div style={{ display: 'none' }}>
            {/* ── Bubble Shape ── */}
            <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.8rem', marginBottom: '0.45rem' }}>Bubble shape</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
              {(Object.keys(BUBBLE_SHAPE_PREVIEWS) as ChatPrefs['bubbleShape'][]).map(shape => {
                const active = chatPrefs.bubbleShape === shape
                const previewRadius = shape === 'sharp' ? '6px' : shape === 'pill' ? '999px' : shape === 'tail' ? '14px 14px 2px 14px' : '14px'
                return (
                  <button key={shape} type="button" onClick={() => updatePrefs({ bubbleShape: shape })} style={{
                    height: 44, borderRadius: 10, display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer',
                    border: active ? '1px solid var(--chat-out, #2563EB)' : '1px solid var(--sep-2)',
                    background: active ? 'var(--accent-2)' : 'var(--bg-2)',
                  }}>
                    <div style={{
                      width: 28, height: 14,
                      background: active ? 'var(--chat-out, #2563EB)' : 'var(--text-3)',
                      borderRadius: previewRadius,
                    }} />
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, color: active ? 'var(--text-1)' : 'var(--text-3)', fontFamily: 'var(--font)' }}>
                      {BUBBLE_SHAPE_PREVIEWS[shape]}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* ── Their Bubble Color ── */}
            <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.8rem', marginBottom: '0.45rem' }}>Their bubble</p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {INCOMING_COLORS.map(ic => {
                const active = chatPrefs.inColor === ic.id
                return (
                  <button key={ic.id || 'default'} type="button" onClick={() => updatePrefs({ inColor: ic.id })}
                    aria-label={ic.id || 'Default'}
                    style={{
                      width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', flexShrink: 0,
                      background: ic.preview,
                      border: active ? '3px solid var(--text-1)' : '2px solid var(--sep-2)',
                      boxShadow: active ? '0 0 0 3px var(--bg)' : 'none',
                    }}
                  />
                )
              })}
            </div>

            {/* ── Font Size ── */}
            <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.8rem', marginBottom: '0.45rem' }}>Text size</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
              {([['sm', 'Aa', '0.75rem'], ['md', 'Aa', '0.875rem'], ['lg', 'Aa', '1rem'], ['xl', 'Aa', '1.15rem']] as const).map(([size, label, fs]) => {
                const active = chatPrefs.fontSize === size
                return (
                  <button key={size} type="button" onClick={() => updatePrefs({ fontSize: size })} style={{
                    height: 44, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', fontFamily: 'var(--font)', fontWeight: 700,
                    fontSize: fs,
                    border: active ? '1px solid var(--chat-out, #2563EB)' : '1px solid var(--sep-2)',
                    background: active ? 'var(--accent-2)' : 'var(--bg-2)',
                    color: active ? 'var(--text-1)' : 'var(--text-2)',
                  }}>{label}</button>
                )
              })}
            </div>

            {/* ── Bubble Gradient ── */}
            <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.8rem', marginBottom: '0.45rem' }}>Bubble gradient</p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {GRADIENT_ENDS.map(g => {
                const active = chatPrefs.outGradientEnd === g.id
                const previewBg = g.id
                  ? `linear-gradient(135deg, ${activeTheme.out}, ${g.id})`
                  : activeTheme.out
                return (
                  <button key={g.id || 'solid'} type="button" onClick={() => updatePrefs({ outGradientEnd: g.id })}
                    aria-label={g.label}
                    style={{
                      width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', flexShrink: 0,
                      background: previewBg,
                      border: active ? '3px solid var(--text-1)' : '2px solid var(--sep-2)',
                      boxShadow: active ? '0 0 0 3px var(--bg)' : 'none',
                    }}
                  />
                )
              })}
            </div>

            {/* ── Background Tint ── */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.8rem', marginBottom: '0.45rem' }}>
              <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>Background tint</p>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--chat-out, #2563EB)', fontFamily: 'var(--font)' }}>
                {chatPrefs.tintOpacity === 0 ? 'Off' : `${chatPrefs.tintMode === 'dark' ? '● Dark' : '○ Light'} ${chatPrefs.tintOpacity}%`}
              </span>
            </div>

            {/* Live preview strip */}
            <div style={{ position: 'relative', height: 72, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--sep-2)', marginBottom: '0.65rem' }}>
              <div style={{ position: 'absolute', inset: 0, ...wallpaperStyle, backgroundSize: 'cover', backgroundPosition: 'center' }} />
              {tintCss && <div style={{ position: 'absolute', inset: 0, background: tintCss }} />}
              <div style={{ position: 'relative', zIndex: 1, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ alignSelf: 'flex-start', background: activeInColor.bg || 'var(--chat-in, var(--bg-2))', color: activeInColor.fg || 'var(--chat-in-fg, var(--text-1))', borderRadius: '10px 10px 10px 3px', padding: '4px 10px', fontSize: '0.7rem', fontFamily: 'var(--font)', fontWeight: 500, maxWidth: '60%' }}>
                  Hey! How are you? 👋
                </div>
                <div style={{ alignSelf: 'flex-end', background: chatPrefs.outGradientEnd ? `linear-gradient(135deg, ${activeTheme.out}, ${chatPrefs.outGradientEnd})` : activeTheme.out, color: '#fff', borderRadius: '10px 10px 3px 10px', padding: '4px 10px', fontSize: '0.7rem', fontFamily: 'var(--font)', fontWeight: 500, maxWidth: '60%' }}>
                  Looking great! ✨
                </div>
              </div>
            </div>

            {/* Mode: Off / Dark / Light */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem', marginBottom: '0.6rem' }}>
              {([['off', 'Off'], ['dark', '● Dark'], ['light', '○ Light']] as const).map(([mode, label]) => {
                const active = mode === 'off' ? chatPrefs.tintOpacity === 0 : chatPrefs.tintMode === mode && chatPrefs.tintOpacity > 0
                return (
                  <button key={mode} type="button"
                    onClick={() => {
                      if (mode === 'off') {
                        updatePrefs({ tintOpacity: 0 })
                      } else {
                        updatePrefs({ tintMode: mode, tintOpacity: chatPrefs.tintOpacity === 0 ? 25 : chatPrefs.tintOpacity })
                      }
                    }}
                    style={{
                      height: 34, borderRadius: 10, cursor: 'pointer',
                      fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.74rem',
                      border: active ? '1px solid var(--chat-out, #2563EB)' : '1px solid var(--sep-2)',
                      background: active ? 'var(--accent-2)' : 'var(--bg-2)',
                      color: active ? 'var(--text-1)' : 'var(--text-2)',
                    }}
                  >{label}</button>
                )
              })}
            </div>

            {/* Opacity slider */}
            <input
              type="range" min={0} max={60} step={5}
              value={chatPrefs.tintOpacity}
              onChange={e => updatePrefs({
                tintOpacity: parseInt(e.target.value),
                ...(chatPrefs.tintOpacity === 0 && parseInt(e.target.value) > 0 ? {} : {}),
              })}
              className="chat-tint-slider"
              style={{
                width: '100%',
                background: chatPrefs.tintOpacity > 0
                  ? `linear-gradient(to right, var(--chat-out, #2563EB) 0%, var(--chat-out, #2563EB) ${(chatPrefs.tintOpacity / 60) * 100}%, var(--sep-2) ${(chatPrefs.tintOpacity / 60) * 100}%, var(--sep-2) 100%)`
                  : 'var(--sep-2)',
              }}
            />

            {/* ── Timestamps ── */}
            <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.8rem', marginBottom: '0.45rem' }}>Timestamps</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem' }}>
              {([['always', 'Always'], ['tap', 'On tap'], ['hide', 'Hidden']] as const).map(([mode, label]) => {
                const active = chatPrefs.timestampMode === mode
                return (
                  <button key={mode} type="button" onClick={() => updatePrefs({ timestampMode: mode })} style={{
                    height: 34, borderRadius: 10, cursor: 'pointer',
                    fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.74rem',
                    border: active ? '1px solid var(--chat-out, #2563EB)' : '1px solid var(--sep-2)',
                    background: active ? 'var(--accent-2)' : 'var(--bg-2)',
                    color: active ? 'var(--text-1)' : 'var(--text-2)',
                  }}>{label}</button>
                )
              })}
            </div>

            {/* ── Skin Tone ── */}
            <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.8rem', marginBottom: '0.45rem' }}>Reaction skin tone</p>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => { setSkinTone(''); localStorage.setItem('cx:skin-tone', '') }}
                style={{
                  width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', flexShrink: 0,
                  background: 'linear-gradient(135deg,#FFDBB4,#C68642,#4A2912)',
                  border: skinTone === '' ? '3px solid var(--text-1)' : '2px solid var(--sep-2)',
                  boxShadow: skinTone === '' ? '0 0 0 3px var(--bg)' : 'none',
                  fontSize: '0.7rem', fontFamily: 'var(--font)', fontWeight: 700, color: '#fff',
                }}
                aria-label="Default skin tone"
              />
              {SKIN_TONE_MODS.map(tone => (
                <button key={tone} type="button"
                  onClick={() => { setSkinTone(tone); localStorage.setItem('cx:skin-tone', tone) }}
                  style={{
                    width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', flexShrink: 0,
                    fontSize: '1.25rem', lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'none', border: skinTone === tone ? '3px solid var(--text-1)' : '2px solid var(--sep-2)',
                    boxShadow: skinTone === tone ? '0 0 0 3px var(--bg)' : 'none',
                  }}
                  aria-label={`Skin tone ${tone}`}
                ><TelegramEmoji emoji={'👍' + tone} size={22} className="telegram-emoji-btn" /></button>
              ))}
            </div>

            {/* ── Vibe Mode ── */}
            {profile?.alias_name && (
              <>
                <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.8rem', marginBottom: '0.45rem' }}>Identity</p>
                <button
                  type="button"
                  onClick={() => updatePrefs({ vibeMode: !chatPrefs.vibeMode })}
                  style={{
                    width: '100%', height: 44, borderRadius: 12, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0 0.875rem',
                    border: chatPrefs.vibeMode ? '1px solid var(--chat-out, #2563EB)' : '1px solid var(--sep-2)',
                    background: chatPrefs.vibeMode ? 'var(--accent-2)' : 'var(--bg-2)',
                    transition: 'all 0.18s',
                  }}
                >
                  <div style={{
                    width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                    background: deriveAliasColor(profile?.alias_name ?? ''),
                    boxShadow: chatPrefs.vibeMode ? `0 0 8px ${deriveAliasColor(profile?.alias_name ?? '')}80` : 'none',
                  }} />
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-1)', fontFamily: 'var(--font)' }}>
                      {chatPrefs.vibeMode ? 'Alias vibe on' : 'Use alias identity'}
                    </p>
                    <p style={{ margin: 0, fontSize: '0.68rem', color: 'var(--text-3)', fontFamily: 'var(--font)' }}>
                      {profile?.alias_name}
                    </p>
                  </div>
                  <div style={{
                    width: 36, height: 20, borderRadius: 99, flexShrink: 0,
                    background: chatPrefs.vibeMode ? 'var(--chat-out, #2563EB)' : 'var(--sep)',
                    position: 'relative', transition: 'background 0.2s',
                  }}>
                    <div style={{
                      position: 'absolute', top: 2,
                      left: chatPrefs.vibeMode ? 18 : 2,
                      width: 16, height: 16, borderRadius: '50%', background: '#fff',
                      transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
                    }} />
                  </div>
                </button>
              </>
            )}

            </div>
            <input ref={wallpaperInputRef} type="file" accept="image/*" onChange={handleCustomWallpaper} style={{ display: 'none' }} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Wallpaper layer — absolutely positioned so it never scrolls with messages */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <div
          className={wallpaperEntry.animClass}
          style={{
            position: 'absolute', inset: 0, zIndex: 0,
            ...(wallpaperEntry.animClass ? {} : {
              ...wallpaperStyle,
              backgroundSize: chatPrefs.wallpaper === 'custom'
                ? (chatPrefs.wallpaperFit === 'repeat' ? 'auto' : chatPrefs.wallpaperFit)
                : 'cover',
              backgroundPosition: chatPrefs.wallpaper === 'custom' ? chatPrefs.wallpaperPosition : 'center',
              backgroundRepeat: chatPrefs.wallpaper === 'custom' && chatPrefs.wallpaperFit === 'repeat' ? 'repeat' : 'no-repeat',
            }),
          }}
        />
        {tintCss && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 1, background: tintCss, pointerEvents: 'none' }} />
        )}
        <div
          ref={messagesRef}
          onScroll={() => {
            const near = isNearBottom()
            setShowJumpLatest(!near)
            if (near && unreadCount > 0) {
              setUnreadFromId(null)
              setUnreadCount(0)
              markMessagesRead(messages.filter(m => m.sender_id !== user?.id).map(m => m.id))
              appEvents.emit('conv:read', conversationId)
            }
          }}
          onClick={() => {
            if (showEmoji) { setShowEmoji(false); textareaRef.current?.focus() }
            if (activePicker) setActivePicker(null)
            if (showCustomize) setShowCustomize(false)
          }}
          style={{
            position: 'relative', zIndex: 2,
            height: '100%', overflowY: 'auto', overflowX: 'hidden',
            padding: '0.75rem 0.875rem',
            display: 'flex', flexDirection: 'column', gap: 0,
            WebkitOverflowScrolling: 'touch',
          }}
        >
        {loading && messages.length === 0 && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <div className="loading-spinner" />
          </div>
        )}

        {messages.map((msg, idx) => {
          const isMe = msg.sender_id === user?.id
          const prev = messages[idx - 1]
          const next = messages[idx + 1]
          const isFirst = !prev || prev.sender_id !== msg.sender_id
          const isLast = !next || next.sender_id !== msg.sender_id
          const isFailed = msg._status === 'failed'
          const isSending = msg._status === 'sending'

          // Parse reply prefix
          let replyPreview: { excerpt: string } | null = null
          let displayContent = msg.content
          if (msg.content?.startsWith('[↩')) {
            const m = msg.content.match(/^\[↩[^:]*:([^\]]*)\]\n?/)
            if (m) { replyPreview = { excerpt: m[1] }; displayContent = msg.content.slice(m[0].length) }
          }
          const stampPayload = displayContent && isStampMessage(displayContent) ? parseStampMessage(displayContent) : null
          const postPayload = !stampPayload && displayContent && isPostMessage(displayContent) ? parsePostMessage(displayContent) : null
          const msgIsEmojiOnly = !stampPayload && !postPayload && !!displayContent && isEmojiOnly(displayContent)

          const br = getBubbleRadius(chatPrefs.bubbleShape, isMe, isLast)

          return (
            <React.Fragment key={msg.id}>
              {needsSep(msg, prev) && (
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0.875rem 0 0.625rem',
                }}>
                  <span style={{
                    fontSize: '0.7rem', fontWeight: '600', color: 'var(--text-3)',
                    background: 'var(--bg-2)', padding: '0.2rem 0.65rem',
                    borderRadius: 99, border: '1px solid var(--sep-2)',
                    letterSpacing: '0.02em',
                  }}>
                    {formatDateSep(msg.created_at)}
                  </span>
                </div>
              )}

              {unreadFromId === msg.id && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', margin: '0.6rem 0 0.75rem' }}>
                  <div style={{ height: 1, flex: 1, background: 'var(--chat-out, #2563EB)', opacity: 0.45 }} />
                  <span style={{
                    fontSize: '0.68rem', fontWeight: 800, color: 'var(--chat-out, #2563EB)',
                    background: 'var(--bg-2)', border: '1px solid rgba(37,99,235,0.35)',
                    borderRadius: 99, padding: '0.22rem 0.6rem', letterSpacing: '0.02em',
                  }}>
                    {unreadCount > 1 ? `${unreadCount} new messages` : 'New message'}
                  </span>
                  <div style={{ height: 1, flex: 1, background: 'var(--chat-out, #2563EB)', opacity: 0.45 }} />
                </div>
              )}

              <div
                style={{
                  display: 'flex', alignItems: 'flex-end', gap: '0.375rem',
                  flexDirection: isMe ? 'row-reverse' : 'row',
                  marginBottom: reactions[msg.id] && Object.keys(reactions[msg.id]).length > 0 ? '0.125rem' : isLast ? '0.5rem' : '0.125rem',
                  background: selectMode && selectedMsgs.has(msg.id) ? 'rgba(var(--accent-rgb,37,99,235),0.08)' : 'transparent',
                  borderRadius: 'var(--r-lg)',
                  transition: 'background 0.15s',
                  paddingLeft: selectMode ? '0.25rem' : 0,
                  cursor: selectMode ? 'pointer' : 'default',
                }}
                onClick={selectMode ? () => toggleSelectMsg(msg.id) : undefined}
              >
                {selectMode && (
                  <div style={{ flexShrink: 0, width: 20, height: 20, borderRadius: '50%', border: `2px solid ${selectedMsgs.has(msg.id) ? 'var(--accent)' : 'var(--sep)'}`, background: selectedMsgs.has(msg.id) ? 'var(--accent)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', transition: 'all 0.15s', marginRight: isMe ? 0 : 4, marginLeft: isMe ? 4 : 0 }}>
                    {selectedMsgs.has(msg.id) && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                  </div>
                )}
                {/* Avatar placeholder for received (maintains alignment) */}
                {!isMe && (
                  <div style={{ width: 28, flexShrink: 0, alignSelf: 'flex-end' }}>
                    {isLast && (
                      <div style={{
                        width: 28, height: 28, borderRadius: '50%',
                        background: 'linear-gradient(135deg, var(--bg-4) 0%, var(--bg-3) 100%)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.65rem', fontWeight: '700', color: 'var(--text-2)',
                        border: '1px solid var(--sep-2)',
                        overflow: 'hidden',
                      }}>
                        {msg.sender.avatar_url
                          ? <img src={msg.sender.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          : initials(msg.sender.username)
                        }
                      </div>
                    )}
                  </div>
                )}

                {/* Bubble + picker wrapper */}
                <div style={{ position: 'relative', maxWidth: '75%', overflow: 'visible' }}>
                {convMeta?.type === 'group' && !isMe && isFirst && (
                  <div style={{
                    fontSize: '0.63rem', fontWeight: '600', color: 'var(--text-3)',
                    paddingLeft: 4, marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden',
                    textOverflow: 'ellipsis', maxWidth: '100%',
                  }}>
                    {msg.sender.username}
                  </div>
                )}
                  {/* Reply swipe arrow */}
                  <div style={{
                    position: 'absolute', left: -26, top: '50%',
                    transform: 'translateY(-50%)',
                    opacity: swipingMsg?.id === msg.id ? Math.min((swipingMsg.dx) / 60, 1) : 0,
                    transition: swipingMsg?.id === msg.id ? 'none' : 'opacity 0.2s',
                    color: 'var(--chat-out, #2563EB)', pointerEvents: 'none',
                  }}>
                    <Reply size={15} strokeWidth={2} />
                  </div>

                  {/* Quick reaction picker */}
                  <AnimatePresence>
                    {activePicker === msg.id && (
                      <motion.div
                        className="reaction-picker"
                        initial={{ opacity: 0, scale: 0.8, y: 4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.8, y: 4 }}
                        transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
                        onClick={e => e.stopPropagation()}
                        style={isMe ? { right: 0, flexDirection: 'column' } : { left: 0, flexDirection: 'column' }}
                      >
                        <div style={{ display: 'flex', gap: 2, minWidth: 0, maxWidth: '100%', overflowX: 'auto', scrollbarWidth: 'none' }}>
                          {QUICK_EMOJIS.map(e => (
                            <motion.button
                              key={e}
                              type="button"
                              whileTap={{ scale: 0.9 }}
                              onClick={() => handleReact(msg.id, applyTone(e, skinTone))}
                              className={`reaction-picker-btn${myReactions[msg.id]?.has(e) ? ' reacted' : ''}`}
                            >
                              <TelegramEmoji emoji={e} size={26} className="telegram-emoji-btn" />
                            </motion.button>
                          ))}
                        </div>
                        <div style={{ height: 1, background: 'var(--sep-2)', alignSelf: 'stretch', margin: '2px 0' }} />
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(42px, 1fr))', gap: 2, width: '100%' }}>
                          {[
                            { label: 'Reply', icon: <Reply size={14} />, action: () => startReply(msg) },
                            { label: 'Copy', icon: <Copy size={14} />, action: () => copyMessage(msg) },
                            { label: 'Forward', icon: <Forward size={14} />, action: () => forwardMessage(msg) },
                            { label: 'Select', icon: <CheckSquare size={14} />, action: () => startSelectFromPicker(msg.id) },
                            { label: 'Delete', icon: <Trash2 size={14} />, action: () => deleteMessage(msg.id, isMe), danger: true },
                          ].map(action => (
                            <button
                              key={action.label}
                              type="button"
                              onClick={action.action}
                              style={{
                                minHeight: 38, border: 'none', borderRadius: 12, background: 'transparent',
                                color: action.danger ? 'var(--red)' : 'var(--text-2)',
                                cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.62rem',
                                fontWeight: 700, display: 'flex', flexDirection: 'column',
                                alignItems: 'center', justifyContent: 'center', gap: 3,
                              }}
                            >
                              {action.icon}
                              <span>{action.label}</span>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                <div style={{
                  transform: swipingMsg?.id === msg.id ? `translateX(${swipingMsg.dx}px)` : undefined,
                  transition: swipingMsg?.id === msg.id ? 'none' : 'transform 0.25s cubic-bezier(0.2,0,0,1)',
                }}>
                <motion.div
                  {...messagePop}
                  className={msgIsEmojiOnly && !msg.media_url ? 'emoji-message-bubble' : undefined}
                  ref={(node) => {
                    if (node) messageNodeRefs.current[msg.id] = node
                    else delete messageNodeRefs.current[msg.id]
                  }}
                  onMouseDown={() => handlePressStart(msg.id)}
                  onMouseUp={handlePressEnd}
                  onMouseLeave={handlePressEnd}
                  onClick={(e) => {
                    if (Date.now() - lastTouchBubbleTap.current < 450) return
                    if (selectMode || activePicker === msg.id) return
                    if (displayContent && isEmojiOnly(displayContent)) e.stopPropagation()
                    handleBubbleTap(msg.id, displayContent)
                  }}
                  onTouchStart={(e) => {
                    handlePressStart(msg.id)
                    didSwipe.current = false
                    swipeTouchStart.current = { id: msg.id, x: e.touches[0].clientX, y: e.touches[0].clientY }
                  }}
                  onTouchMove={(e) => {
                    if (!swipeTouchStart.current || swipeTouchStart.current.id !== msg.id) return
                    const dx = e.touches[0].clientX - swipeTouchStart.current.x
                    const dy = Math.abs(e.touches[0].clientY - swipeTouchStart.current.y)
                    if (dy > 15) { swipeTouchStart.current = null; setSwipingMsg(null); return }
                    if (dx > 5) {
                      e.stopPropagation()
                      setSwipingMsg({ id: msg.id, dx: Math.min(dx, 80) })
                    }
                  }}
                  onTouchEnd={() => {
                    handlePressEnd()
                    if (selectMode) { toggleSelectMsg(msg.id); return }
                    const wasSwipe = swipingMsg?.id === msg.id && (swipingMsg?.dx ?? 0) >= 60
                    if (swipingMsg?.id === msg.id) setSwipingMsg(null)
                    swipeTouchStart.current = null
                    if (wasSwipe) { didSwipe.current = true; setReplyTo(msg) }
                    else {
                      lastTouchBubbleTap.current = Date.now()
                      handleBubbleTap(msg.id, displayContent)
                    }
                  }}
                  onTouchCancel={() => { handlePressEnd(); setSwipingMsg(null); swipeTouchStart.current = null }}
                  style={{
                    padding: stampPayload || postPayload ? '0' : msgIsEmojiOnly && !msg.media_url ? '0.15rem 0.25rem' : msg.media_url && !msg.content ? '0.25rem' : '0.625rem 0.875rem',
                    borderRadius: br,
                    background: stampPayload || postPayload || isFailed
                      ? 'transparent'
                      : msgIsEmojiOnly && !msg.media_url
                        ? 'transparent'
                        : isMe
                        ? chatPrefs.outGradientEnd
                          ? `linear-gradient(135deg, var(--chat-out, #2563EB), ${chatPrefs.outGradientEnd})`
                          : 'var(--chat-out, #2563EB)'
                        : 'var(--chat-in, var(--bg-2))',
                    color: isMe ? 'var(--chat-out-fg, #fff)' : 'var(--chat-in-fg, var(--text-1))',
                    fontSize: 'var(--chat-font-size, 0.925rem)', lineHeight: '1.45', fontWeight: '400',
                    border: isFailed
                      ? '1px solid var(--red)'
                      : 'none',
                    opacity: isSending ? 0.6 : 1,
                    transition: 'opacity 0.2s',
                    wordBreak: 'break-word',
                    boxShadow: stampPayload || postPayload || (msgIsEmojiOnly && !msg.media_url) ? 'none' : '0 2px 6px rgba(0,0,0,0.06)',
                  }}
                >
                  {/* Sender name for received (first in group) */}
                  {convMeta?.type === 'group' && !isMe && isFirst && (
                    <p style={{
                      margin: '0 0 0.15rem', fontSize: '0.72rem',
                      fontWeight: '700', color: 'var(--chat-out, #2563EB)', lineHeight: 1,
                    }}>
                      {msg.sender.username}
                    </p>
                  )}

                  {/* Reply quote */}
                  {replyPreview && (
                    <div style={{
                      borderLeft: '2px solid rgba(255,255,255,0.45)',
                      paddingLeft: '0.5rem', marginBottom: '0.3rem',
                      opacity: 0.75,
                    }}>
                      <p style={{ margin: 0, fontSize: '0.72rem', color: 'inherit', fontFamily: 'var(--font)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>
                        {replyPreview.excerpt}
                      </p>
                    </div>
                  )}

                  {/* Media */}
                  {msg.media_url && (
                    <div style={{ marginBottom: displayContent ? '0.4rem' : 0, borderRadius: 12, overflow: 'hidden' }}>
                      {msg.media_type === 'image'
                        ? <ProgressiveImage src={msg.media_url} borderRadius={12} />
                        : msg.media_type === 'audio'
                          ? (
                            <div style={{ padding: '0.5rem 0.25rem', minWidth: 200 }}>
                              <audio
                                src={msg.media_url}
                                controls
                                style={{ width: '100%', height: 36, opacity: 0.9 }}
                                preload="metadata"
                              />
                            </div>
                          )
                          : <video src={msg.media_url} controls style={{ width: '100%', display: 'block', borderRadius: 12 }} />}
                    </div>
                  )}

                  {stampPayload ? (
                    stampPayload.stamp ? (
                      <ChatStampCard
                        stamp={stampPayload.stamp}
                        size="md"
                        labelOverride={stampPayload.labelOverride}
                        taglineOverride={stampPayload.taglineOverride}
                        topText={stampPayload.topText}
                        bottomText={stampPayload.bottomText}
                        fontKey={stampPayload.fontKey}
                      />
                    ) : stampPayload.communityId ? (
                      <CommunityStampInline
                        id={stampPayload.communityId}
                        labelOverride={stampPayload.labelOverride}
                        taglineOverride={stampPayload.taglineOverride}
                        topText={stampPayload.topText}
                        bottomText={stampPayload.bottomText}
                        fontKey={stampPayload.fontKey}
                        showFavBadge={!isMe}
                      />
                    ) : null
                  ) : postPayload ? (
                    <button
                      onClick={(e) => { e.stopPropagation(); appEvents.emit('nav:push', { view: 'global' }) }}
                      style={{
                        display: 'flex', flexDirection: 'column', gap: 6, width: 230, maxWidth: '100%', textAlign: 'left',
                        padding: 12, borderRadius: 16, cursor: 'pointer',
                        background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.06)', fontFamily: 'var(--font)',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-3)' }}>
                        <Send size={11} strokeWidth={2.4} style={{ transform: 'rotate(12deg)' }} /> Forwarded post
                      </span>
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-1)', lineHeight: 1.4, fontWeight: 500 }}>
                        {postPayload.excerpt || 'Tap to view'}
                      </span>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--chat-out, #2563EB)' }}>View in feed →</span>
                    </button>
                  ) : displayContent && (
                    <span style={{
                      fontFamily: msgIsEmojiOnly ? 'var(--emoji-font)' : 'inherit',
                      fontSize: msgIsEmojiOnly ? '2.8rem' : 'inherit',
                      lineHeight: msgIsEmojiOnly ? '3rem' : 'inherit',
                      display: msgIsEmojiOnly ? 'block' : 'inline',
                    }}>
                      <EmojiText text={displayContent} emojiSize={msgIsEmojiOnly ? 48 : '1.18em'} />
                    </span>
                  )}

                  {/* Time + status row */}
                  {(() => {
                    const showTime = chatPrefs.timestampMode === 'always' ||
                      (chatPrefs.timestampMode === 'tap' && visibleTimestamps.has(msg.id))
                    if (!showTime && !isMe) return null
                    return (
                      <div style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
                        gap: '0.25rem', marginTop: showTime ? '0.2rem' : '0.1rem',
                      }}>
                        {showTime && (
                          <span style={{ fontSize: '0.62rem', opacity: isMe ? 0.75 : 0.45, fontWeight: '500', whiteSpace: 'nowrap' }}>
                            {formatTime(msg.created_at)}
                          </span>
                        )}
                        {isMe && (
                          isFailed
                            ? <AlertCircle size={12} color="var(--red)" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={() => retryMessage(msg)} />
                            : <ResonanceIndicator sending={isSending} seen={seenByOther.has(msg.id)} />
                        )}
                      </div>
                    )
                  })()}
                </motion.div>

                {/* Reaction pills */}
                {reactions[msg.id] && Object.keys(reactions[msg.id]).length > 0 && (
                  <div style={{
                    display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4,
                    justifyContent: isMe ? 'flex-end' : 'flex-start',
                  }}>
                    {Object.entries(reactions[msg.id]).map(([emoji, count]) => (
                      <motion.button
                        key={emoji}
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={e => { e.stopPropagation(); handleReact(msg.id, emoji) }}
                        style={{
                          padding: '4px 10px',
                          borderRadius: 999,
                          cursor: 'pointer',
                          background: 'var(--bg-3)',
                          border: myReactions[msg.id]?.has(emoji) ? '1px solid var(--accent)' : '1px solid transparent',
                          transform: myReactions[msg.id]?.has(emoji) ? 'scale(1.05)' : 'scale(1)',
                          transition: 'all 0.15s ease',
                          display: 'flex', gap: 3, alignItems: 'center',
                          fontFamily: 'var(--emoji-font)',
                          fontSize: '0.88rem',
                          opacity: myReactions[msg.id]?.has(emoji) ? 1 : 0.8,
                        }}
                      >
                        <TelegramEmoji emoji={emoji} size={18} className="telegram-emoji-btn" />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-2)', fontFamily: 'var(--font)', fontWeight: '600' }}>{count}</span>
                      </motion.button>
                    ))}
                  </div>
                )}
                </div>{/* closes swipe transform wrapper */}
                </div>{/* closes bubble+picker wrapper */}
              </div>{/* closes row */}

              {isFailed && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.375rem' }}>
                  <button onClick={() => retryMessage(msg)} style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--red)', fontSize: '0.72rem', fontFamily: 'var(--font)',
                    display: 'flex', alignItems: 'center', gap: '0.25rem', padding: 0,
                  }}>
                    <AlertCircle size={11} /> Tap to retry
                  </button>
                </div>
              )}
            </React.Fragment>
          )
        })}

        {/* Scroll anchor */}
        <div ref={bottomRef} style={{ flexShrink: 0, height: 1 }} />

        {/* Typing dots */}
        {typingUsers.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.375rem', marginBottom: '0.5rem' }}>
            <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--bg-3)', flexShrink: 0 }} />
            <div style={{
              background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
              borderRadius: '18px 18px 18px 4px',
              padding: '0.6rem 0.875rem', display: 'flex', gap: '0.25rem', alignItems: 'center',
            }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: 'var(--text-3)',
                  animation: `typingDot 1.4s ease-in-out ${i * 0.2}s infinite`,
                }} />
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      <AnimatePresence>
        {showJumpLatest && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            onClick={() => scrollToBottom()}
            style={{
              position: 'absolute',
              right: 14,
              bottom: `calc(${showEmoji ? emojiPanelHeight + 10 : 76}px + env(safe-area-inset-bottom))`,
              zIndex: 35,
              minHeight: 42,
              padding: unreadCount > 0 ? '0 0.75rem' : '0 0.6rem',
              borderRadius: 999,
              border: '1px solid var(--sep-2)',
              background: 'var(--glass-modal)',
              color: 'var(--text-1)',
              boxShadow: 'var(--shadow)',
              backdropFilter: 'blur(16px) saturate(180%)',
              WebkitBackdropFilter: 'blur(16px) saturate(180%)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontFamily: 'var(--font)',
              fontSize: '0.76rem',
              fontWeight: 800,
            }}
          >
            <ArrowDown size={16} />
            {unreadCount > 0 && <span>{unreadCount}</span>}
          </motion.button>
        )}
      </AnimatePresence>

      {/* ── Emoji Picker ── */}
      <AnimatePresence>
        {showEmoji && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: emojiPanelHeight, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
            style={{
              flexShrink: 0, overflow: 'hidden',
              background: 'var(--bg-1)', borderTop: '1px solid var(--sep-2)',
            }}
          >
            {/* Tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid var(--sep-2)' }}>
              <button onClick={() => setEmojiTab(RECENTS_TAB)} style={{
                flex: 1, padding: '0.5rem', background: 'none', border: 'none', cursor: 'pointer',
                color: emojiTab === RECENTS_TAB ? 'var(--chat-out, #2563EB)' : 'var(--text-2)',
                borderBottom: emojiTab === RECENTS_TAB ? '2px solid var(--chat-out, #2563EB)' : '2px solid transparent',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}><Clock size={20} strokeWidth={2} /></button>
              {EMOJI_TABS.map((tab, i) => (
                <button key={i} onClick={() => setEmojiTab(i)} style={{
                  flex: 1, padding: '0.5rem', fontSize: '1.2rem',
                  background: 'none', border: 'none', cursor: 'pointer',
                  borderBottom: emojiTab === i ? '2px solid var(--chat-out, #2563EB)' : '2px solid transparent',
                  transition: 'border-color 0.15s',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}><TelegramEmoji emoji={tab.icon} size={22} className="telegram-emoji-btn" /></button>
              ))}
              {/* Sticker tab */}
              <button onClick={() => setEmojiTab(EMOJI_TABS.length)} style={{
                flex: 1, padding: '0.5rem', fontSize: '1.2rem',
                background: 'none', border: 'none', cursor: 'pointer',
                borderBottom: emojiTab === EMOJI_TABS.length ? '2px solid var(--chat-out, #2563EB)' : '2px solid transparent',
                transition: 'border-color 0.15s',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}><TelegramEmoji emoji="🎴" size={22} className="telegram-emoji-btn" /></button>
              {/* GIF tab */}
              <button onClick={() => { setEmojiTab(GIF_TAB); if (gifResults.length === 0) { setGifOffset(0); searchGifs('', 0) } }} style={{
                flex: 1, padding: '0.5rem 0.25rem', fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.04em',
                background: 'none', border: 'none', cursor: 'pointer',
                color: emojiTab === GIF_TAB ? 'var(--chat-out, #2563EB)' : 'var(--text-2)',
                borderBottom: emojiTab === GIF_TAB ? '2px solid var(--chat-out, #2563EB)' : '2px solid transparent',
                transition: 'border-color 0.15s, color 0.15s', fontFamily: 'var(--font)',
              }}>GIF</button>
              {/* Stamp tab */}
              <button onClick={() => setEmojiTab(STAMP_TAB)} style={{
                flex: 1, padding: '0.5rem 0.25rem', fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.04em',
                background: 'none', border: 'none', cursor: 'pointer',
                color: emojiTab === STAMP_TAB ? 'var(--chat-out, #2563EB)' : 'var(--text-2)',
                borderBottom: emojiTab === STAMP_TAB ? '2px solid var(--chat-out, #2563EB)' : '2px solid transparent',
                transition: 'border-color 0.15s, color 0.15s', fontFamily: 'var(--font)',
              }}>STAMP</button>
              <button onClick={() => { setShowEmoji(false); textareaRef.current?.focus() }} style={{
                padding: '0 0.75rem', background: 'none', border: 'none',
                cursor: 'pointer', color: 'var(--text-3)', display: 'flex', alignItems: 'center',
              }}><X size={16} /></button>
            </div>

            {emojiTab !== GIF_TAB && emojiTab !== EMOJI_TABS.length && emojiTab !== STAMP_TAB && (
              <div style={{ padding: '0.4rem 0.5rem', borderBottom: '1px solid var(--sep-2)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Search size={15} color="var(--text-3)" />
                <input
                  value={emojiQuery}
                  onChange={e => setEmojiQuery(e.target.value)}
                  placeholder="Search emojis"
                  style={{
                    flex: 1, background: 'transparent', border: 'none', outline: 'none',
                    color: 'var(--text-1)', fontFamily: 'var(--font)', fontSize: '0.84rem',
                  }}
                />
                {emojiQuery && (
                  <button type="button" onClick={() => setEmojiQuery('')} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', display: 'flex' }}>
                    <X size={14} />
                  </button>
                )}
              </div>
            )}

            {emojiTab === STAMP_TAB ? (
              <SoulStampPicker
                onSend={(payload) => { setShowEmoji(false); doSend({ content: payload }) }}
              />
            ) : emojiTab === GIF_TAB ? (
              /* ── GIF Picker ── */
              <div style={{ height: 320, display: 'flex', flexDirection: 'column' }}>
                {/* Search bar */}
                <div style={{ padding: '0.4rem 0.5rem', flexShrink: 0 }}>
                  <input
                    placeholder="Search GIFs…"
                    value={gifQuery}
                    onChange={e => {
                      setGifQuery(e.target.value)
                      const q = e.target.value
                      clearTimeout((window as any).__gifSearchTimer)
                      ;(window as any).__gifSearchTimer = setTimeout(() => { setGifOffset(0); searchGifs(q, 0) }, 400)
                    }}
                    style={{
                      width: '100%', padding: '0.4rem 0.875rem', borderRadius: 999,
                      border: '1px solid var(--sep-2)', background: 'var(--bg-3)',
                      color: 'var(--text-1)', fontSize: '0.875rem', outline: 'none',
                      fontFamily: 'var(--font)', boxSizing: 'border-box',
                    }}
                  />
                </div>
                {!import.meta.env.VITE_GIPHY_KEY ? (
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontFamily: 'var(--font)' }}>Add VITE_GIPHY_KEY to .env.local</span>
                  </div>
                ) : gifLoading && gifResults.length === 0 ? (
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="loading-spinner" style={{ width: 24, height: 24, borderWidth: 3 }} />
                  </div>
                ) : (
                  /* Manual 2-col masonry, infinite scroll */
                  <div
                    ref={gifContainerRef}
                    onScroll={e => {
                      const el = e.currentTarget
                      if (!gifLoading && gifHasMore && el.scrollHeight - el.scrollTop - el.clientHeight < 120) {
                        searchGifs(gifQuery, gifOffset)
                      }
                    }}
                    style={{ display: 'flex', gap: 4, padding: '0 4px 4px', overflowY: 'auto', flex: 1, WebkitOverflowScrolling: 'touch', alignItems: 'flex-start' }}
                  >
                    {/* Manual 2-column masonry — alternate items left/right by index.
                        Avoids CSS `columns` overflowing horizontally when items are tall. */}
                    {[0, 1].map(col => (
                      <div key={col} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                        {gifResults.filter((_, i) => i % 2 === col).map(gif => (
                          <button
                            key={gif.id}
                            onClick={() => { setShowEmoji(false); doSend({ url: gif.images.original.url, type: 'image' }) }}
                            style={{
                              display: 'block', width: '100%', padding: 0, border: 'none',
                              background: 'none', cursor: 'pointer', borderRadius: 6, overflow: 'hidden',
                            }}
                          >
                            <img
                              src={gif.images.fixed_height_small.url}
                              alt={gif.title}
                              style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6 }}
                              loading="lazy"
                              onError={e => { (e.currentTarget.closest('button') as HTMLElement | null)?.style.setProperty('display', 'none') }}
                            />
                          </button>
                        ))}
                      </div>
                    ))}
                    {gifResults.length === 0 && !gifLoading && (
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: 100 }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-3)', fontFamily: 'var(--font)' }}>No GIFs found</span>
                      </div>
                    )}
                    {gifLoading && gifResults.length > 0 && (
                      <div style={{ width: '100%', display: 'flex', justifyContent: 'center', padding: '0.5rem', flexBasis: '100%' }}>
                        <div className="loading-spinner" style={{ width: 20, height: 20, borderWidth: 2 }} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : emojiTab === EMOJI_TABS.length ? (
              /* ── Sticker Packs ── */
              <div style={{ height: 218, display: 'flex', flexDirection: 'column' }}>
                {/* Pack selector */}
                <div style={{ display: 'flex', gap: '0.4rem', padding: '0.4rem 0.5rem', borderBottom: '1px solid var(--sep-2)', flexShrink: 0 }}>
                  {STICKER_PACKS.map((pack, i) => (
                    <button key={pack.id} onClick={() => setStickerPackIdx(i)} style={{
                      fontSize: '1.1rem', padding: '0.3rem 0.55rem', borderRadius: 8,
                      background: stickerPackIdx === i ? 'var(--accent-2)' : 'none',
                      border: stickerPackIdx === i ? '1px solid var(--chat-out, #2563EB)' : '1px solid transparent',
                      cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                    }}><TelegramEmoji emoji={pack.icon} size={19} className="telegram-emoji-btn" /> <span style={{ fontSize: '0.65rem', fontFamily: 'var(--font)', fontWeight: 700, color: 'var(--text-2)' }}>{pack.name}</span></button>
                  ))}
                </div>
                {/* Sticker grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, padding: '0.3rem', overflowY: 'auto', flex: 1, WebkitOverflowScrolling: 'touch' }}>
                  {STICKER_PACKS[stickerPackIdx].stickers.map((s, i) => (
                    <button key={i} onClick={() => { setShowEmoji(false); doSend({ content: s }) }} style={{
                      fontSize: '1.9rem', lineHeight: 1.2, padding: '0.45rem',
                      background: 'none', border: 'none', cursor: 'pointer',
                      borderRadius: 10, transition: 'background 0.1s',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                    ><EmojiText text={s} emojiSize={30} /></button>
                  ))}
                </div>
              </div>
            ) : (
              /* ── Emoji grid ── */
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 0, padding: '0.25rem', overflowY: 'auto', height: 218, WebkitOverflowScrolling: 'touch' }}>
                {activeEmojiGrid.length === 0 && (
                  <div style={{ gridColumn: '1 / -1', height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-3)', fontSize: '0.8rem', fontFamily: 'var(--font)', textAlign: 'center', padding: '0 1rem' }}>
                    {emojiQuery ? 'Try love, laugh, angry, sad, fire, or party.' : 'Your recent emojis will appear here.'}
                  </div>
                )}
                {activeEmojiGrid.map((emoji, i) => (
                  <button key={i} onClick={() => insertEmoji(emoji)} style={{
                    fontSize: '1.5rem', lineHeight: 1, padding: '0.35rem',
                    background: 'none', border: 'none', cursor: 'pointer',
                    borderRadius: 8, transition: 'background 0.1s',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'none'}
                  ><TelegramEmoji emoji={emoji} size={28} className="telegram-emoji-btn" /></button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Reply Bar ── */}
      {replyTo && (
        <div style={{
          flexShrink: 0,
          background: 'var(--bg-2)',
          borderTop: '1px solid var(--sep-2)',
          borderLeft: '3px solid var(--chat-out, #2563EB)',
          padding: '0.35rem 0.75rem 0.35rem 0.875rem',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem',
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: '0.68rem', fontWeight: 700, color: 'var(--chat-out, #2563EB)', fontFamily: 'var(--font)' }}>
              {replyTo.sender_id === user?.id ? 'You' : replyTo.sender.username}
            </p>
            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-2)', fontFamily: 'var(--font)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {replyTo.media_url ? '📎 Media' : replyTo.content?.replace(/^\[↩[^\]]*\]\n?/, '').slice(0, 60)}
            </p>
          </div>
          <button type="button" onClick={() => setReplyTo(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: '0.2rem', display: 'flex', flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* ── Bulk Delete Bar (select mode) ── */}
      <AnimatePresence>
        {selectMode && (
          <motion.div
            initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
            style={{ flexShrink: 0, background: 'var(--bg)', borderTop: '1px solid var(--sep-2)', padding: '0.625rem 1rem', paddingBottom: 'calc(0.625rem + env(safe-area-inset-bottom))', display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <span style={{ flex: 1, fontSize: '0.875rem', color: 'var(--text-2)', fontWeight: '500' }}>
              {selectedMsgs.size === 0 ? 'Tap messages to select' : `${selectedMsgs.size} selected`}
            </span>
            <button
              onClick={() => { setSelectMode(false); setSelectedMsgs(new Set()) }}
              style={{ padding: '0.5rem 0.875rem', borderRadius: 'var(--r-pill)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--text-1)', fontSize: '0.8rem', fontWeight: '500', cursor: 'pointer', fontFamily: 'var(--font)' }}
            >Cancel</button>
            <button
              onClick={deleteBulk}
              disabled={selectedMsgs.size === 0}
              style={{ padding: '0.5rem 0.875rem', borderRadius: 'var(--r-pill)', border: 'none', background: selectedMsgs.size > 0 ? 'var(--red)' : 'var(--bg-3)', color: selectedMsgs.size > 0 ? '#fff' : 'var(--text-3)', fontSize: '0.8rem', fontWeight: '600', cursor: selectedMsgs.size > 0 ? 'pointer' : 'default', fontFamily: 'var(--font)', display: 'flex', alignItems: 'center', gap: '0.35rem', transition: 'background 0.15s' }}
            >
              <Trash2 size={13} strokeWidth={2} /> Delete
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Input Bar ── */}
      {!selectMode && <div style={{
        flexShrink: 0, background: 'var(--bg)',
        borderTop: '1px solid var(--sep-2)',
        padding: '0.5rem 0.75rem',
        paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))',
      }}>
        <div style={{
          display: 'flex', alignItems: 'flex-end', gap: '0.5rem',
        }}>
          {/* Emoji button */}
          <button
            type="button"
            onClick={toggleEmojiPanel}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: showEmoji ? 'var(--chat-out, #2563EB)' : 'var(--text-3)',
              padding: '0.4rem', display: 'flex', alignItems: 'center',
              flexShrink: 0, transition: 'color 0.15s',
              marginBottom: 2,
            }}
          >
            <Smile size={22} strokeWidth={1.75} />
          </button>

          {/* Text bubble */}
          <div style={{
            flex: 1, background: 'var(--bg-2)',
            border: '1px solid var(--sep-2)',
            borderRadius: 22, padding: '0.5rem 0.875rem',
            display: 'flex', alignItems: 'flex-end', gap: '0.5rem',
            transition: 'border-color 0.15s',
          }}>
            <textarea
              ref={textareaRef}
              rows={1}
              placeholder="Message…"
              value={draft}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onFocus={() => setShowEmoji(false)}
              style={{
                flex: 1, background: 'none', border: 'none', resize: 'none',
                padding: 0, outline: 'none', fontSize: '1rem', fontWeight: '400',
                color: 'var(--text-1)', fontFamily: 'var(--font)',
                letterSpacing: 'var(--tracking)', lineHeight: 1.45,
                maxHeight: 120, overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
              }}
            />
            {/* Attach inside bubble */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingMedia}
              style={{
                background: 'none', border: 'none', cursor: uploadingMedia ? 'default' : 'pointer',
                color: 'var(--text-3)', display: 'flex', alignItems: 'center',
                padding: 0, flexShrink: 0, opacity: uploadingMedia ? 0.4 : 1,
                marginBottom: 1,
              }}
            >
              {uploadingMedia
                ? <div className="loading-spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />
                : <Paperclip size={18} strokeWidth={1.75} />
              }
            </button>
          </div>

          {/* Send / Mic / Stop button */}
          <button
            type="button"
            onMouseDown={e => e.preventDefault()}
            onClick={() => {
              if (draft.trim()) { doSend(); return }
              if (isRecording) stopRecording()
              else startRecording()
            }}
            style={{
              width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
              background: draft.trim() ? 'var(--chat-out, #2563EB)' : isRecording ? 'rgba(239,68,68,0.9)' : 'var(--bg-3)',
              color: (draft.trim() || isRecording) ? '#fff' : 'var(--text-3)',
              border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer',
              transition: 'background 0.18s, color 0.18s',
              boxShadow: draft.trim() ? '0 2px 8px rgba(42,171,238,0.35)' : isRecording ? '0 0 0 4px rgba(239,68,68,0.2)' : 'none',
              animation: isRecording ? 'pulse 1.2s ease-in-out infinite' : 'none',
            }}
          >
            {draft.trim() ? <Send size={18} strokeWidth={2} /> : isRecording ? <Square size={16} strokeWidth={2} fill="white" /> : <Mic size={18} strokeWidth={1.75} />}
          </button>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept="image/*,video/*"
          style={{ display: 'none' }}
        />

        {/* Recording timer bar */}
        <AnimatePresence>
          {isRecording && (
            <motion.div
              initial={{ height: 0, opacity: 0 }} animate={{ height: 48, opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0 1rem', borderTop: '1px solid var(--sep-2)', overflow: 'hidden' }}
            >
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--red)', flexShrink: 0, animation: 'pulse 1s ease-in-out infinite' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--red)', fontFamily: 'var(--font)', fontVariantNumeric: 'tabular-nums' }}>
                {String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:{String(recordingSeconds % 60).padStart(2, '0')}
              </span>
              <span style={{ flex: 1, fontSize: '0.8rem', color: 'var(--text-3)' }}>Recording… tap stop to finish</span>
              <button onClick={cancelRecording} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', padding: '0.25rem' }}>
                <X size={16} strokeWidth={2} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Audio preview bar */}
        <AnimatePresence>
          {audioPreviewUrl && !isRecording && (
            <motion.div
              initial={{ height: 0, opacity: 0 }} animate={{ height: 64, opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', padding: '0 1rem', borderTop: '1px solid var(--sep-2)', overflow: 'hidden' }}
            >
              <button onClick={cancelRecording} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', flexShrink: 0, padding: '0.25rem' }}>
                <X size={16} strokeWidth={2} />
              </button>
              <audio src={audioPreviewUrl} controls style={{ flex: 1, height: 36 }} preload="auto" />
              <button
                onClick={sendVoiceNote}
                disabled={uploadingMedia}
                style={{
                  width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
                  background: 'var(--chat-out, #2563EB)', color: '#fff',
                  border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: uploadingMedia ? 'default' : 'pointer',
                  opacity: uploadingMedia ? 0.6 : 1,
                }}
              >
                {uploadingMedia ? <div className="loading-spinner" style={{ width: 16, height: 16, borderWidth: 2, borderColor: '#fff', borderTopColor: 'transparent' }} /> : <Send size={16} strokeWidth={2} />}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>}

      {/* ── Wallpaper Preview Modal ── */}
      <AnimatePresence>
        {wallpaperStaging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ position: 'absolute', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column', background: '#000', overflow: 'hidden' }}
          >
            {/* Draggable preview */}
            <div
              style={{ flex: 1, position: 'relative', overflow: 'hidden', cursor: 'grab', userSelect: 'none' }}
              onWheel={e => {
                setWallpaperZoom(z => Math.max(0.5, Math.min(z - e.deltaY * 0.005, 4)))
              }}
              onMouseDown={e => { wallpaperPanStart.current = { x: e.clientX, y: e.clientY, ox: wallpaperPan.x, oy: wallpaperPan.y } }}
              onMouseMove={e => {
                if (!wallpaperPanStart.current || wallpaperPanStart.current.dist) return
                setWallpaperPan({ x: wallpaperPanStart.current.ox + e.clientX - wallpaperPanStart.current.x, y: wallpaperPanStart.current.oy + e.clientY - wallpaperPanStart.current.y })
              }}
              onMouseUp={() => { wallpaperPanStart.current = null }}
              onMouseLeave={() => { wallpaperPanStart.current = null }}
              onTouchStart={e => {
                if (e.touches.length === 2) {
                  const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
                  wallpaperPanStart.current = { x: 0, y: 0, ox: wallpaperPan.x, oy: wallpaperPan.y, dist, oz: wallpaperZoom }
                } else {
                  const t = e.touches[0]
                  wallpaperPanStart.current = { x: t.clientX, y: t.clientY, ox: wallpaperPan.x, oy: wallpaperPan.y }
                }
              }}
              onTouchMove={e => {
                if (!wallpaperPanStart.current) return
                if (e.touches.length === 2 && wallpaperPanStart.current.dist) {
                  const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
                  setWallpaperZoom(Math.max(0.5, Math.min((wallpaperPanStart.current.oz || 1) * (dist / wallpaperPanStart.current.dist), 4)))
                } else if (e.touches.length === 1 && !wallpaperPanStart.current.dist) {
                  const t = e.touches[0]
                  setWallpaperPan({ x: wallpaperPanStart.current.ox + t.clientX - wallpaperPanStart.current.x, y: wallpaperPanStart.current.oy + t.clientY - wallpaperPanStart.current.y })
                }
              }}
              onTouchEnd={() => { wallpaperPanStart.current = null }}
            >
              <img
                src={wallpaperStaging} alt="wallpaper preview" draggable={false}
                style={{
                  position: 'absolute', top: '50%', left: '50%',
                  transform: `translate(calc(-50% + ${wallpaperPan.x}px), calc(-50% + ${wallpaperPan.y}px)) scale(${wallpaperZoom})`,
                  minWidth: '100%', minHeight: '100%', maxWidth: 'none',
                  objectFit: 'cover', pointerEvents: 'none',
                  transition: wallpaperPanStart.current ? 'none' : 'transform 0.1s ease-out'
                }}
              />
              {/* Dim overlay */}
              <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.2)', backdropFilter: 'blur(2px)', WebkitBackdropFilter: 'blur(2px)', pointerEvents: 'none' }} />
              {/* Sample bubbles */}
              <div style={{ position: 'absolute', bottom: '1.5rem', left: '1rem', right: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', pointerEvents: 'none' }}>
                <div style={{ alignSelf: 'flex-start', background: 'rgba(28,28,30,0.82)', backdropFilter: 'blur(8px)', color: '#EBEBF5', borderRadius: '18px 18px 18px 4px', padding: '8px 14px', fontSize: '0.875rem', maxWidth: '70%' }}>
                  Hey! How's it going? 👋
                </div>
                <div style={{ alignSelf: 'flex-end', background: 'var(--chat-out, rgba(37,99,235,0.9))', color: '#fff', borderRadius: '18px 18px 4px 18px', padding: '8px 14px', fontSize: '0.875rem', maxWidth: '70%' }}>
                  Looking great! ✨
                </div>
              </div>
              {/* Hint */}
              <div style={{ position: 'absolute', top: '1rem', left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
                <span style={{ background: 'rgba(0,0,0,0.52)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', color: 'rgba(255,255,255,0.72)', fontSize: '0.72rem', padding: '0.3rem 0.875rem', borderRadius: 99, fontFamily: 'var(--font)', fontWeight: 500 }}>
                  Drag & pinch to adjust
                </span>
              </div>
            </div>

            {/* Action bar */}
            <div style={{
              flexShrink: 0,
              background: 'rgba(0,0,0,0.78)',
              backdropFilter: 'blur(20px)',
              padding: '0.875rem 1.25rem',
              paddingBottom: 'calc(0.875rem + env(safe-area-inset-bottom))',
              display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.625rem',
            }}>
              <button
                onClick={() => { setWallpaperStaging(null); setWallpaperPan({ x: 0, y: 0 }); setWallpaperZoom(1) }}
                style={{ height: 48, borderRadius: 14, border: '1px solid rgba(255,255,255,0.14)', background: 'transparent', color: 'rgba(255,255,255,0.65)', cursor: 'pointer', fontFamily: 'var(--font)', fontWeight: 600, fontSize: '0.9rem' }}
              >
                Cancel
              </button>
              <button
                onClick={() => wallpaperInputRef.current?.click()}
                style={{ height: 48, borderRadius: 14, border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.82)', cursor: 'pointer', fontFamily: 'var(--font)', fontWeight: 600, fontSize: '0.9rem' }}
              >
                Change
              </button>
              <button
                onClick={() => {
                  updatePrefs({ wallpaper: 'custom', customWallpaper: wallpaperStaging!, wallpaperFit: 'cover', wallpaperPosition: 'center' })
                  setWallpaperStaging(null)
                  setWallpaperPan({ x: 0, y: 0 })
                  setWallpaperZoom(1)
                  setShowCustomize(false)
                }}
                style={{ height: 48, borderRadius: 14, border: 'none', background: 'var(--chat-out, #2563EB)', color: '#fff', cursor: 'pointer', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.9rem', boxShadow: '0 2px 12px rgba(37,99,235,0.4)' }}
              >
                Apply
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Contact Profile Sheet ── */}
      <AnimatePresence>
        {showContactProfile && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 50 }}
              onClick={() => setShowContactProfile(false)}
            />
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 350 }}
              style={{
                position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 51,
                background: 'var(--bg)', borderRadius: '20px 20px 0 0',
                padding: '1.25rem', maxHeight: '70%', overflowY: 'auto',
                paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))',
              }}
            >
              <div style={{ width: 36, height: 4, borderRadius: 2, background: 'var(--sep)', margin: '0 auto 1.25rem' }} />
              {contactProfile ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{
                    width: 76, height: 76, borderRadius: '50%',
                    background: 'var(--chat-out, #2563EB)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1.75rem', fontWeight: 700, color: '#fff', overflow: 'hidden',
                  }}>
                    {contactProfile.avatar_url
                      ? <img src={contactProfile.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : initials(contactProfile.username)
                    }
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-1)', fontFamily: 'var(--font)' }}>{contactProfile.username}</p>
                    {contactProfile.full_name && (
                      <p style={{ margin: '0.15rem 0 0', fontSize: '0.85rem', color: 'var(--text-2)', fontFamily: 'var(--font)' }}>{contactProfile.full_name}</p>
                    )}
                    {contactProfile.alias_name && (
                      <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: 'var(--text-3)', fontFamily: 'var(--font)' }}>~{contactProfile.alias_name}</p>
                    )}
                  </div>
                  {contactProfile.bio && (
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem', color: 'var(--text-2)', lineHeight: 1.6, textAlign: 'center', padding: '0 0.5rem', fontFamily: 'var(--font)' }}>
                      {contactProfile.bio}
                    </p>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                  <div className="loading-spinner" />
                </div>
              )}
              <button
                onClick={() => setShowContactProfile(false)}
                style={{
                  width: '100%', marginTop: '1.25rem', height: 44, borderRadius: 12,
                  background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
                  cursor: 'pointer', fontFamily: 'var(--font)', fontWeight: 600,
                  fontSize: '0.9rem', color: 'var(--text-1)',
                }}
              >
                Close
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

// Two overlapping rings: one = sent, two resonating = seen
const ResonanceIndicator: React.FC<{ sending: boolean; seen: boolean }> = ({ sending, seen }) => (
  <svg
    width="18" height="10" viewBox="0 0 18 10"
    fill="none" xmlns="http://www.w3.org/2000/svg"
    style={{ flexShrink: 0, display: 'block' }}
  >
    {/* First ring */}
    <circle
      cx="5" cy="5" r="4"
      stroke={sending ? 'rgba(255,255,255,0.4)' : seen ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.75)'}
      strokeWidth="1.5"
      fill={seen ? 'rgba(255,255,255,0.2)' : 'none'}
      style={{ transition: 'stroke 0.3s ease, fill 0.3s ease' }}
    />
    {/* Second ring — fully visible only when seen */}
    <circle
      cx="13" cy="5" r="4"
      stroke={seen ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.2)'}
      strokeWidth="1.5"
      fill={seen ? 'rgba(255,255,255,0.2)' : 'none'}
      style={{ transition: 'stroke 0.3s ease, fill 0.3s ease' }}
    />
    {/* Resonance overlap */}
    {seen && (
      <ellipse cx="9" cy="5" rx="1.5" ry="3.2"
        fill="rgba(255,255,255,0.55)"
        style={{ transition: 'opacity 0.3s ease' }}
      />
    )}
  </svg>
)

// Resolves a community stamp by uuid (DB-backed) and renders ChatStampCard
// once the row arrives. Shows a placeholder card while fetching so chat
// layout doesn't jump. Optional "Add to favs" badge for received stamps.
const CommunityStampInline: React.FC<{
  id: string
  labelOverride?: string
  taglineOverride?: string
  topText?: string
  bottomText?: string
  fontKey?: StampFontKey
  showFavBadge?: boolean
}> = ({ id, labelOverride, taglineOverride, topText, bottomText, fontKey, showFavBadge }) => {
  const row = useCommunityStamp(id)
  const { showToast } = useToast()
  const [saved, setSaved] = React.useState(() => isStampSaved(id))
  React.useEffect(() => {
    const sync = () => setSaved(isStampSaved(id))
    window.addEventListener('cx:saved-cstamps-changed', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('cx:saved-cstamps-changed', sync)
      window.removeEventListener('storage', sync)
    }
  }, [id])

  if (!row) {
    return (
      <div style={{
        width: 220, aspectRatio: '4 / 5',
        borderRadius: 18, background: 'var(--bg-3)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--text-3)', fontSize: '0.78rem',
      }}>Loading stamp…</div>
    )
  }

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    const willSave = !saved
    toggleSavedStamp(id)
    setSaved(willSave)
    showToast(willSave ? 'Added to favs' : 'Removed from favs', 'success')
  }

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <ChatStampCard
        stamp={toSoulStamp(row)}
        size="md"
        labelOverride={labelOverride}
        taglineOverride={taglineOverride}
        topText={topText}
        bottomText={bottomText}
        fontKey={fontKey}
      />
      {showFavBadge && (
        <button
          onClick={toggle}
          aria-label={saved ? 'Remove from favs' : 'Add to favs'}
          style={{
            position: 'absolute',
            top: 6, right: -8,
            width: 34, height: 34, borderRadius: '50%',
            background: saved ? 'rgba(16,185,129,0.95)' : 'rgba(0,0,0,0.78)',
            color: '#fff',
            border: '2px solid #fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', padding: 0,
            boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
            zIndex: 4,
            transition: 'background 0.18s ease, transform 0.15s ease',
          }}
        >
          {saved
            ? <BookmarkCheck size={15} strokeWidth={2.4} />
            : <BookmarkPlus size={15} strokeWidth={2.4} />}
        </button>
      )}
    </div>
  )
}

export default ChatWindow
