import { useRef, useCallback } from 'react'

export const useScrollMemory = (key: string) => {
  const ref = useRef<HTMLDivElement>(null)

  const save = useCallback(() => {
    if (ref.current) {
      sessionStorage.setItem(`scroll:${key}`, String(ref.current.scrollTop))
    }
  }, [key])

  const restore = useCallback(() => {
    if (ref.current) {
      const saved = sessionStorage.getItem(`scroll:${key}`)
      if (saved) ref.current.scrollTop = Number(saved)
    }
  }, [key])

  return { ref, save, restore }
}
