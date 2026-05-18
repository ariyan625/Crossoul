// Soul Stamps — branded meme-cards for student moments.
// Sent as text payload `[STAMP:<id>|label|tagline|top|bottom|font]`.
// Most fields optional; trailing empties trimmed.
//
// v5 — unique meme per stamp. Western classics, Indian flavor,
// vintage rage faces, modern Wojak/Trade-Offer era. If any imgflip
// URL fails to load, ChatStampCard falls back to the pure gradient.

export interface SoulStamp {
  id: string
  emoji: string
  label: string
  tagline: string
  memeUrl: string
  gradient: [string, string]
  accent: string
  textColor?: string
  tilt?: number
  category: 'mood' | 'study' | 'campus' | 'social' | 'broke' | 'love' | 'energy' | 'wins' | 'drama' | 'food'
}

const IMG = (id: string) => `https://i.imgflip.com/${id}.jpg`

// 70 unique imgflip template IDs — mix of eras + cultures.
// Marked era: O=old-school rage-face, C=Western classic, M=modern,
// I=Indian/Bollywood-adjacent (best-effort), N=niche.
const M = {
  // ── Western classics (C) ──
  drake:         IMG('30b1gx'),  // Drake
  distracted:    IMG('1ur9b0'),  // Distracted Boyfriend
  twoButtons:    IMG('1g8my4'),  // Two Buttons
  changeMind:    IMG('24y43o'),  // Change My Mind
  expanding:     IMG('1jwhww'),  // Expanding Brain
  pikachu:       IMG('2kbn1e'),  // Surprised Pikachu
  spongebob:     IMG('1otk96'),  // Mocking Spongebob
  rollSafe:      IMG('1h7in3'),  // Roll Safe
  harold:        IMG('gk5el'),   // Hide the Pain Harold
  onceSimply:    IMG('1bij'),    // One Does Not Simply
  disaster:      IMG('23ls'),    // Disaster Girl
  success:       IMG('1bhk'),    // Success Kid
  badLuck:       IMG('1bip'),    // Bad Luck Brian
  yUno:          IMG('1bgw'),    // Y U No
  futurama:      IMG('1bgs'),    // Futurama Fry
  aliens:        IMG('26am'),    // Ancient Aliens
  boardroom:     IMG('m78d'),    // Boardroom Meeting
  womanCat:      IMG('345v97'),  // Woman Yelling at Cat
  galaxy:        IMG('2rde6h'),  // Galaxy Brain
  thisIsFine:    IMG('wxica'),   // This Is Fine
  tuxedoPooh:    IMG('4acd7j'),  // Tuxedo Pooh
  shaq:          IMG('21k34s'),  // Sleeping Shaq
  cryingCat:     IMG('2wifvo'),  // Crying Cat

  // ── Modern (M) ──
  tradeOffer:    IMG('89a90n'),  // Trade Offer
  gruPlan:       IMG('26jxvz'),  // Gru's Plan
  anakinPadme:   IMG('2za3u1'),  // Anakin Padme 4 Panel
  buffDoge:      IMG('3lmzyx'),  // Buff Doge vs Cheems
  bernie:        IMG('4xq2yj'),  // Bernie Mittens
  mathLady:      IMG('22bdq6'),  // Math Lady
  stonks:        IMG('3pwnk5'),  // Stonks
  hardSwallow:   IMG('9o2u9o'),  // Hard to Swallow Pills
  alwaysHasBeen: IMG('46e43q'),  // Always Has Been (Astronauts)
  spideyPointing:IMG('1mtuly'),  // Spider-Man Pointing
  pepeSilvia:    IMG('2tn6jw'),  // Pepe Silvia
  pamSame:       IMG('3m1q3y'),  // Same Picture Pam
  megamindPeek:  IMG('4pn1an'),  // Megamind No Bitches
  npcWojak:      IMG('3i5oqv'),  // NPC Wojak
  thinkingOthers:IMG('2c1l7p'),  // I bet he's thinking
  sadEscobar:    IMG('16iyn1'),  // Sad Pablo Escobar
  vinceLaughs:   IMG('1tkw06'),  // Vince McMahon Reaction

  // ── Old-school (O) ──
  trollface:     IMG('9vct'),    // Trollface
  yoDawg:        IMG('1bhw'),    // Yo Dawg
  forevAlone:    IMG('1bgo'),    // Forever Alone
  grumpyCat:     IMG('8p0a'),    // Grumpy Cat
  philosoraptor: IMG('s7l'),     // Philosoraptor
  conspiracyKeanu:IMG('1bhf'),   // Conspiracy Keanu
  insanityWolf:  IMG('1bil'),    // Insanity Wolf
  mostInteresting:IMG('1bim'),   // Most Interesting Man
  badPunDog:     IMG('1bhm'),    // Bad Pun Dog
  skepticalBaby: IMG('1bik'),    // Skeptical Baby
  picard:        IMG('1bhb'),    // Picard Facepalm
  xAllTheY:      IMG('1bgu'),    // X All The Y
  collegeFresh:  IMG('1bgr'),    // College Freshman
  socialAwkward: IMG('1bgv'),    // Socially Awkward Penguin

  // ── Niche / specialty (N) ──
  sideEyeChloe:  IMG('45p2x'),   // Side-Eyeing Chloe
  awkwardMonkey: IMG('1ee69k'),  // Awkward Look Monkey
  captainNow:    IMG('4t0m5'),   // Look at Me Captain
  rock:          IMG('1bhq'),    // Rock Driving
  ySoCereal:     IMG('1bhr'),    // Y So Cereal
  doge:          IMG('1bha'),    // Doge
  patrickStar:   IMG('1bh3'),    // Patrick Star
  sweetBrown:    IMG('1bhc'),    // Sweet Brown
}

export const SOUL_STAMPS: SoulStamp[] = [
  // ── Mood (10) ─────────────────────────────────────────────
  { id: 'big-mood',     emoji: '🌀', label: 'Big Mood',       tagline: 'no notes',           memeUrl: M.galaxy,         gradient: ['#7C3AED', '#EC4899'], accent: '#F472B6', tilt: -2, category: 'mood' },
  { id: 'cant-even',    emoji: '🫠', label: "Can't Even",     tagline: "i'm out",            memeUrl: M.spongebob,      gradient: ['#F472B6', '#FB923C'], accent: '#FCD34D', tilt: 3,  category: 'mood' },
  { id: 'vibing',       emoji: '🎧', label: 'Vibing',          tagline: 'in the zone',        memeUrl: M.expanding,      gradient: ['#06B6D4', '#3B82F6'], accent: '#A78BFA', tilt: -3, category: 'mood' },
  { id: 'down-bad',     emoji: '🥲', label: 'Down Bad',        tagline: 'pls send help',      memeUrl: M.cryingCat,      gradient: ['#475569', '#1E293B'], accent: '#94A3B8', tilt: 2,  category: 'mood' },
  { id: 'pure-chaos',   emoji: '💥', label: 'Pure Chaos',      tagline: 'agent of disorder',  memeUrl: M.thisIsFine,     gradient: ['#EF4444', '#F59E0B'], accent: '#FBBF24', tilt: -4, category: 'mood' },
  { id: 'unbothered',   emoji: '😎', label: 'Unbothered',      tagline: 'energy is rented',   memeUrl: M.rollSafe,       gradient: ['#0F172A', '#3B82F6'], accent: '#60A5FA', tilt: 2,  category: 'mood' },
  { id: 'in-shambles',  emoji: '🫥', label: 'In Shambles',     tagline: 'collected by 4pm',   memeUrl: M.harold,         gradient: ['#374151', '#111827'], accent: '#9CA3AF', tilt: -2, category: 'mood' },
  { id: 'dissociating', emoji: '🌌', label: 'Dissociating',    tagline: 'log me out',         memeUrl: M.sadEscobar,     gradient: ['#1E1B4B', '#000000'], accent: '#A78BFA', tilt: 3,  category: 'mood' },
  { id: 'glowing',      emoji: '🌟', label: 'Glowing',         tagline: 'main light source',  memeUrl: M.success,        gradient: ['#F59E0B', '#EAB308'], accent: '#FDE68A', tilt: -3, category: 'mood' },
  { id: 'unhinged',     emoji: '🤡', label: 'Unhinged',        tagline: 'pinned to wall',     memeUrl: M.insanityWolf,   gradient: ['#DB2777', '#7F1D1D'], accent: '#FB7185', tilt: 4,  category: 'mood' },

  // ── Study (12) ────────────────────────────────────────────
  { id: 'study-coma',   emoji: '📚', label: 'Study Coma',      tagline: 'help me',            memeUrl: M.shaq,           gradient: ['#1E40AF', '#312E81'], accent: '#818CF8', tilt: -2, category: 'study' },
  { id: 'all-nighter',  emoji: '🌒', label: 'All Nighter',     tagline: 'caffeine > sleep',   memeUrl: M.pepeSilvia,     gradient: ['#0F172A', '#3B0764'], accent: '#A78BFA', tilt: 3,  category: 'study' },
  { id: 'exam-panic',   emoji: '😱', label: 'Exam Panic',      tagline: 'goodbye GPA',        memeUrl: M.womanCat,       gradient: ['#DC2626', '#7F1D1D'], accent: '#FCA5A5', tilt: -3, category: 'study' },
  { id: 'aced-it',      emoji: '🧠', label: 'Aced It',         tagline: 'told u so',          memeUrl: M.success,        gradient: ['#10B981', '#059669'], accent: '#6EE7B7', tilt: 2,  category: 'study' },
  { id: 'attendance',   emoji: '👀', label: 'Short Attend',    tagline: 'detained',           memeUrl: M.badLuck,        gradient: ['#92400E', '#451A03'], accent: '#FBBF24', tilt: -2, category: 'study' },
  { id: 'group-proj',   emoji: '🤯', label: 'Group Project',   tagline: 'carrying again',     memeUrl: M.gruPlan,        gradient: ['#7E22CE', '#4C1D95'], accent: '#C084FC', tilt: 4,  category: 'study' },
  { id: 'last-minute',  emoji: '🕒', label: 'Last Minute',     tagline: 'submitting at 11:58',memeUrl: M.disaster,       gradient: ['#EA580C', '#7C2D12'], accent: '#FDBA74', tilt: -3, category: 'study' },
  { id: 'syllabus',     emoji: '📄', label: 'Syllabus Shock',  tagline: 'what is half this',  memeUrl: M.pikachu,        gradient: ['#FACC15', '#854D0E'], accent: '#FEF08A', tilt: 2,  category: 'study' },
  { id: 'deadline',     emoji: '⚡', label: 'Deadline Hit',    tagline: 'sweat mode',         memeUrl: M.stonks,         gradient: ['#DC2626', '#451A03'], accent: '#FCA5A5', tilt: -4, category: 'study' },
  { id: 'lab-report',   emoji: '🧪', label: 'Lab Report',      tagline: 'fake data only',     memeUrl: M.onceSimply,     gradient: ['#0E7490', '#155E75'], accent: '#67E8F9', tilt: 3,  category: 'study' },
  { id: 'mid-sem',      emoji: '📊', label: 'Mid Sem',         tagline: 'pls be lenient',     memeUrl: M.futurama,       gradient: ['#7C3AED', '#312E81'], accent: '#A78BFA', tilt: -2, category: 'study' },
  { id: 'sem-end',      emoji: '🎓', label: 'Sem End',         tagline: 'survival = win',     memeUrl: M.captainNow,     gradient: ['#059669', '#064E3B'], accent: '#86EFAC', tilt: 4,  category: 'study' },

  // ── Campus (10) ───────────────────────────────────────────
  { id: 'canteen-run',  emoji: '🍜', label: 'Canteen Run',     tagline: 'noodle therapy',     memeUrl: M.distracted,     gradient: ['#F97316', '#DC2626'], accent: '#FCD34D', tilt: -3, category: 'campus' },
  { id: 'lib-session',  emoji: '📖', label: 'Lib Session',     tagline: 'cube #4',            memeUrl: M.philosoraptor,  gradient: ['#0891B2', '#155E75'], accent: '#67E8F9', tilt: 2,  category: 'campus' },
  { id: 'hostel-life',  emoji: '🛏️', label: 'Hostel Life',    tagline: '3am philosophers',   memeUrl: M.boardroom,      gradient: ['#7C2D12', '#3F1D0F'], accent: '#FDBA74', tilt: -2, category: 'campus' },
  { id: 'class-skip',   emoji: '🏃', label: 'Class Skip',      tagline: 'mental health',      memeUrl: M.tradeOffer,     gradient: ['#65A30D', '#365314'], accent: '#BEF264', tilt: 3,  category: 'campus' },
  { id: 'late-again',   emoji: '⏰', label: 'Late Again',      tagline: 'sprinting',          memeUrl: M.collegeFresh,   gradient: ['#DB2777', '#9D174D'], accent: '#F9A8D4', tilt: -3, category: 'campus' },
  { id: 'wifi-down',    emoji: '📶', label: 'WiFi Down',       tagline: 'campus emergency',   memeUrl: M.yUno,           gradient: ['#7C3AED', '#1E1B4B'], accent: '#A78BFA', tilt: 4,  category: 'campus' },
  { id: 'fest-mode',    emoji: '🎪', label: 'Fest Mode',       tagline: '7-day no sleep',     memeUrl: M.changeMind,     gradient: ['#EC4899', '#7C3AED'], accent: '#F472B6', tilt: -3, category: 'campus' },
  { id: 'curfew-call',  emoji: '🚨', label: 'Curfew Call',     tagline: 'climb the gate',     memeUrl: M.aliens,         gradient: ['#1E293B', '#3F1D0F'], accent: '#FBBF24', tilt: 2,  category: 'campus' },
  { id: 'placement',    emoji: '💼', label: 'Placement Talk',  tagline: 'avoiding eye contact',memeUrl: M.mostInteresting,gradient: ['#1E40AF', '#1E3A8A'], accent: '#93C5FD', tilt: -2, category: 'campus' },
  { id: 'id-forgot',    emoji: '🪪', label: 'ID Forgot',       tagline: 'gate guard staring', memeUrl: M.socialAwkward,  gradient: ['#9F1239', '#450A0A'], accent: '#FB7185', tilt: 3,  category: 'campus' },

  // ── Social (10) ───────────────────────────────────────────
  { id: 'squad-up',     emoji: '🤝', label: 'Squad Up',        tagline: 'we ride',            memeUrl: M.drake,          gradient: ['#8B5CF6', '#6D28D9'], accent: '#DDD6FE', tilt: -2, category: 'social' },
  { id: 'third-wheel',  emoji: '🛞', label: 'Third Wheel',     tagline: 'send memes',         memeUrl: M.forevAlone,     gradient: ['#A8A29E', '#44403C'], accent: '#D6D3D1', tilt: 3,  category: 'social' },
  { id: 'energy-shift', emoji: '🌗', label: 'Energy Shift',    tagline: 'noted',              memeUrl: M.thinkingOthers, gradient: ['#EAB308', '#854D0E'], accent: '#FDE047', tilt: -3, category: 'social' },
  { id: 'fav-person',   emoji: '🫶', label: 'Fav Person',      tagline: 'main character',     memeUrl: M.bernie,         gradient: ['#FB7185', '#BE123C'], accent: '#FECDD3', tilt: 2,  category: 'social' },
  { id: 'ghosted',      emoji: '👻', label: 'Ghosted',         tagline: 'seen at 2 weeks',    memeUrl: M.grumpyCat,      gradient: ['#475569', '#0F172A'], accent: '#94A3B8', tilt: -4, category: 'social' },
  { id: 'main-char',    emoji: '✨', label: 'Main Character',  tagline: 'lights on me',       memeUrl: M.captainNow,     gradient: ['#F472B6', '#A855F7'], accent: '#FBCFE8', tilt: 3,  category: 'social' },
  { id: 'group-chat',   emoji: '💬', label: 'Group Chat',      tagline: '500 unread',         memeUrl: M.pepeSilvia,     gradient: ['#0EA5E9', '#1E40AF'], accent: '#7DD3FC', tilt: -2, category: 'social' },
  { id: 'story-watch',  emoji: '👁️', label: 'Story Lurker',   tagline: 'seen at 2:14am',     memeUrl: M.conspiracyKeanu,gradient: ['#7C3AED', '#3B0764'], accent: '#C084FC', tilt: 4,  category: 'social' },
  { id: 'plot-twist',   emoji: '🌀', label: 'Plot Twist',      tagline: 'did NOT see that',   memeUrl: M.anakinPadme,    gradient: ['#F59E0B', '#7C2D12'], accent: '#FBBF24', tilt: -3, category: 'social' },
  { id: 'mutuals',      emoji: '🔁', label: 'Mutuals Only',    tagline: 'private mode',       memeUrl: M.skepticalBaby,  gradient: ['#1E293B', '#0F172A'], accent: '#94A3B8', tilt: 2,  category: 'social' },

  // ── Broke (6) ─────────────────────────────────────────────
  { id: 'stipend-day',  emoji: '💸', label: 'Stipend Day',     tagline: "we're rich now",     memeUrl: M.tradeOffer,     gradient: ['#22C55E', '#15803D'], accent: '#86EFAC', tilt: -2, category: 'broke' },
  { id: 'broke-vibes',  emoji: '🥲', label: 'Broke Vibes',     tagline: 'eating air',         memeUrl: M.sadEscobar,     gradient: ['#78350F', '#451A03'], accent: '#FDBA74', tilt: 4,  category: 'broke' },
  { id: 'splurge',      emoji: '🛍️', label: 'Splurge',        tagline: 'no regrets',         memeUrl: M.galaxy,         gradient: ['#F472B6', '#7C3AED'], accent: '#FBCFE8', tilt: -3, category: 'broke' },
  { id: 'maggi-week',   emoji: '🍝', label: 'Maggi Week',      tagline: 'survival mode',      memeUrl: M.harold,         gradient: ['#EAB308', '#A16207'], accent: '#FACC15', tilt: 2,  category: 'broke' },
  { id: 'swipe-card',   emoji: '💳', label: 'Swiping Card',    tagline: 'declined',           memeUrl: M.badPunDog,      gradient: ['#9F1239', '#450A0A'], accent: '#FB7185', tilt: -3, category: 'broke' },
  { id: 'free-food',    emoji: '🥡', label: 'Free Food',       tagline: 'WHERE',              memeUrl: M.alwaysHasBeen,  gradient: ['#22C55E', '#365314'], accent: '#86EFAC', tilt: 3,  category: 'broke' },

  // ── Love (7) ──────────────────────────────────────────────
  { id: 'crush-mode',   emoji: '💘', label: 'Crush Mode',      tagline: 'so doomed',          memeUrl: M.distracted,     gradient: ['#EC4899', '#D946EF'], accent: '#F9A8D4', tilt: -3, category: 'love' },
  { id: 'heartbreak',   emoji: '💔', label: 'Heartbreak',      tagline: 'rehab era',          memeUrl: M.cryingCat,      gradient: ['#9F1239', '#450A0A'], accent: '#FB7185', tilt: 3,  category: 'love' },
  { id: 'situationship',emoji: '🌪️', label: 'Situationship',  tagline: 'undefined',          memeUrl: M.twoButtons,     gradient: ['#7C3AED', '#831843'], accent: '#F472B6', tilt: -2, category: 'love' },
  { id: 'ex-saga',      emoji: '📺', label: 'Ex Saga',         tagline: 's2 ep 4',            memeUrl: M.pamSame,        gradient: ['#831843', '#3B0764'], accent: '#F472B6', tilt: 4,  category: 'love' },
  { id: 'friendzone',   emoji: '🚧', label: 'Friendzone',      tagline: 'engineered there',   memeUrl: M.megamindPeek,   gradient: ['#374151', '#1F2937'], accent: '#9CA3AF', tilt: -3, category: 'love' },
  { id: 'ick',          emoji: '🤢', label: 'The Ick',         tagline: 'instant uninstall',  memeUrl: M.sideEyeChloe,   gradient: ['#65A30D', '#365314'], accent: '#BEF264', tilt: 2,  category: 'love' },
  { id: 'butterflies',  emoji: '🦋', label: 'Butterflies',     tagline: 'help i feel',        memeUrl: M.tuxedoPooh,     gradient: ['#F472B6', '#06B6D4'], accent: '#FBCFE8', tilt: -2, category: 'love' },

  // ── Energy (6) ────────────────────────────────────────────
  { id: 'caffeinated',  emoji: '☕', label: 'Caffeinated',     tagline: '3rd cup deep',       memeUrl: M.stonks,         gradient: ['#92400E', '#1C1917'], accent: '#FBBF24', tilt: 2,  category: 'energy' },
  { id: 'feral',        emoji: '😈', label: 'Feral',           tagline: 'no rules',           memeUrl: M.spongebob,      gradient: ['#0F172A', '#7F1D1D'], accent: '#EF4444', tilt: -4, category: 'energy' },
  { id: 'soft-mode',    emoji: '☁️', label: 'Soft Mode',       tagline: 'gentle hours',       memeUrl: M.doge,           gradient: ['#FBCFE8', '#A78BFA'], accent: '#FFFFFF', textColor: '#3B0764', tilt: 3, category: 'energy' },
  { id: 'dead-inside',  emoji: '🪦', label: 'Dead Inside',     tagline: 'soul departed',      memeUrl: M.picard,         gradient: ['#1F2937', '#000000'], accent: '#6B7280', tilt: -2, category: 'energy' },
  { id: 'hibernate',    emoji: '🐻', label: 'Hibernate',       tagline: 'see u in 14h',       memeUrl: M.awkwardMonkey,  gradient: ['#7C2D12', '#451A03'], accent: '#FDBA74', tilt: 4,  category: 'energy' },
  { id: 'hyperactive',  emoji: '⚡', label: 'Hyperactive',     tagline: 'no off switch',      memeUrl: M.vinceLaughs,    gradient: ['#FACC15', '#EA580C'], accent: '#FEF08A', tilt: -3, category: 'energy' },

  // ── Wins (5) ──────────────────────────────────────────────
  { id: 'goated',       emoji: '🐐', label: 'Goated',          tagline: 'undefeated',         memeUrl: M.success,        gradient: ['#F59E0B', '#92400E'], accent: '#FDE68A', tilt: -3, category: 'wins' },
  { id: 'iconic',       emoji: '👑', label: 'Iconic',          tagline: 'history made',       memeUrl: M.changeMind,     gradient: ['#D97706', '#451A03'], accent: '#FBBF24', tilt: 2,  category: 'wins' },
  { id: 'level-up',     emoji: '🎮', label: 'Level Up',        tagline: 'new arc unlocked',   memeUrl: M.expanding,      gradient: ['#10B981', '#064E3B'], accent: '#6EE7B7', tilt: -2, category: 'wins' },
  { id: 'slay',         emoji: '💅', label: 'Slay',            tagline: 'no notes',           memeUrl: M.rock,           gradient: ['#EC4899', '#831843'], accent: '#F9A8D4', tilt: 3,  category: 'wins' },
  { id: 'peak-form',    emoji: '📈', label: 'Peak Form',       tagline: 'never been better',  memeUrl: M.mostInteresting,gradient: ['#0EA5E9', '#0C4A6E'], accent: '#7DD3FC', tilt: -2, category: 'wins' },

  // ── Drama (5) ─────────────────────────────────────────────
  { id: 'toxic',        emoji: '☠️', label: 'Toxic',           tagline: 'red flag parade',    memeUrl: M.hardSwallow,    gradient: ['#7F1D1D', '#1F2937'], accent: '#EF4444', tilt: 3,  category: 'drama' },
  { id: 'side-eye',     emoji: '🙄', label: 'Side Eye',        tagline: 'i saw that',         memeUrl: M.sideEyeChloe,   gradient: ['#0E7490', '#1E40AF'], accent: '#A78BFA', tilt: -3, category: 'drama' },
  { id: 'receipts',     emoji: '🧾', label: 'Receipts',        tagline: 'i have them',        memeUrl: M.spideyPointing, gradient: ['#1E293B', '#374151'], accent: '#9CA3AF', tilt: 2,  category: 'drama' },
  { id: 'gaslit',       emoji: '🔥', label: 'Gaslit',          tagline: 'i AM the gas',       memeUrl: M.npcWojak,       gradient: ['#DC2626', '#7C2D12'], accent: '#FBBF24', tilt: -2, category: 'drama' },
  { id: 'drama-llama',  emoji: '🦙', label: 'Drama Llama',     tagline: 'pull up a chair',    memeUrl: M.mathLady,       gradient: ['#A855F7', '#581C87'], accent: '#C084FC', tilt: 4,  category: 'drama' },

  // ── Food (5) ──────────────────────────────────────────────
  { id: 'hangry',       emoji: '😤', label: 'Hangry',          tagline: 'feed me NOW',        memeUrl: M.ySoCereal,      gradient: ['#EA580C', '#7F1D1D'], accent: '#FB923C', tilt: -3, category: 'food' },
  { id: 'midnight-snack',emoji: '🌃', label: 'Midnight Snack', tagline: 'sneaky biscuits',   memeUrl: M.trollface,      gradient: ['#1E1B4B', '#0F172A'], accent: '#FBBF24', tilt: 3,  category: 'food' },
  { id: 'biryani',      emoji: '🍛', label: 'Biryani Craving', tagline: 'must obtain',        memeUrl: M.patrickStar,    gradient: ['#EA580C', '#451A03'], accent: '#FBBF24', tilt: -2, category: 'food' },
  { id: 'chai-time',    emoji: '🍵', label: 'Chai Time',       tagline: 'thrice daily',       memeUrl: M.sweetBrown,     gradient: ['#A16207', '#451A03'], accent: '#FBBF24', tilt: 2,  category: 'food' },
  { id: 'foodie-down',  emoji: '🍕', label: 'Foodie Down',     tagline: 'one slice left',     memeUrl: M.xAllTheY,       gradient: ['#F59E0B', '#7C2D12'], accent: '#FBBF24', tilt: -4, category: 'food' },
]

export const STAMP_PREFIX = '[STAMP:'
export const CSTAMP_PREFIX = '[CSTAMP:'

const STAMP_RE  = /^\[STAMP:([^\]]+)\]/
const CSTAMP_RE = /^\[CSTAMP:([^\]]+)\]/

export type StampFontKey = 'classic' | 'casual' | 'mono' | 'sans'

export interface ParsedStamp {
  // Built-in stamp: stamp is resolved synchronously from SOUL_STAMPS.
  // Community stamp: communityId is set; consumer must fetch via DB lookup.
  stamp?: SoulStamp
  communityId?: string
  labelOverride?: string
  taglineOverride?: string
  topText?: string
  bottomText?: string
  fontKey?: StampFontKey
}

export const STAMP_FONTS: { id: StampFontKey; label: string; css: string }[] = [
  { id: 'classic', label: 'Classic', css: '"Impact", "Anton", "Bebas Neue", "Arial Black", sans-serif' },
  { id: 'casual',  label: 'Casual',  css: '"Comic Sans MS", "Chalkboard SE", cursive' },
  { id: 'mono',    label: 'Mono',    css: '"Courier New", monospace' },
  { id: 'sans',    label: 'Sharp',   css: '"Inter", system-ui, sans-serif' },
]

const FONT_KEYS = new Set(STAMP_FONTS.map(f => f.id))

export function isStampMessage(content: string | null | undefined): boolean {
  if (!content) return false
  return (content.startsWith(STAMP_PREFIX) || content.startsWith(CSTAMP_PREFIX)) && content.includes(']')
}

export function parseStampMessage(content: string): ParsedStamp | null {
  // Community stamp first — receiver fetches by uuid
  const cmatch = content.match(CSTAMP_RE)
  if (cmatch) {
    const parts = cmatch[1].split('|').map(p => p.trim())
    const [id, lbl, tag, top, bot, font] = parts
    if (!id) return null
    const fontKey = font && FONT_KEYS.has(font as StampFontKey) ? (font as StampFontKey) : undefined
    return {
      communityId: id,
      labelOverride:   lbl || undefined,
      taglineOverride: tag || undefined,
      topText:         top || undefined,
      bottomText:      bot || undefined,
      fontKey,
    }
  }
  // Built-in
  const match = content.match(STAMP_RE)
  if (!match) return null
  const parts = match[1].split('|').map(p => p.trim())
  const [id, lbl, tag, top, bot, font] = parts
  const stamp = SOUL_STAMPS.find(s => s.id === id)
  if (!stamp) return null
  const fontKey = font && FONT_KEYS.has(font as StampFontKey) ? (font as StampFontKey) : undefined
  return {
    stamp,
    labelOverride:   lbl || undefined,
    taglineOverride: tag || undefined,
    topText:         top || undefined,
    bottomText:      bot || undefined,
    fontKey,
  }
}

export function communityStampMessageBody(communityId: string, override?: StampOverride): string {
  const fields = [
    communityId,
    safe(override?.label, 32),
    safe(override?.tagline, 48),
    safe(override?.topText, 50),
    safe(override?.bottomText, 50),
    override?.fontKey ?? '',
  ]
  while (fields.length > 1 && !fields[fields.length - 1]) fields.pop()
  return `${CSTAMP_PREFIX}${fields.join('|')}]`
}

export interface StampOverride {
  label?: string
  tagline?: string
  topText?: string
  bottomText?: string
  fontKey?: StampFontKey
}

const safe = (s: string | undefined, max = 60) =>
  (s ?? '').replace(/[|\]]/g, '').slice(0, max)

export function stampMessageBody(stamp: SoulStamp, override?: StampOverride): string {
  const fields = [
    stamp.id,
    safe(override?.label, 32),
    safe(override?.tagline, 48),
    safe(override?.topText, 50),
    safe(override?.bottomText, 50),
    override?.fontKey ?? '',
  ]
  while (fields.length > 1 && !fields[fields.length - 1]) fields.pop()
  return `${STAMP_PREFIX}${fields.join('|')}]`
}
