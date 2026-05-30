// Tiny toast bus for the demo — no deps, no context plumbing.
type Fn = (msg: string) => void
const listeners = new Set<Fn>()

export function toast(msg: string) { listeners.forEach(l => l(msg)) }
export function onToast(fn: Fn) { listeners.add(fn); return () => { listeners.delete(fn) } }

export const EMOJIS = ['😂','🔥','❤️','💀','🙌','😭','✨','👀','🥳','😎','🤝','💯','☕','🧠','🚀','👋','😅','🫶','🥲','🤯']
