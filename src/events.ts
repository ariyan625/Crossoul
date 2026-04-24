type Handler = (...args: any[]) => void
const map: Record<string, Handler[]> = {}

export const appEvents = {
  on: (event: string, handler: Handler) => {
    ;(map[event] ??= []).push(handler)
    return () => { map[event] = map[event].filter(h => h !== handler) }
  },
  emit: (event: string, ...args: any[]) => {
    ;(map[event] ?? []).forEach(h => h(...args))
  },
}
