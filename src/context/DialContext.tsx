import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { DIAL_MODES, type FrequencyId, type DialMode } from '../components/dial/dialModes'

interface DialContextValue {
  frequency: FrequencyId
  mode: DialMode
  setFrequency: (id: FrequencyId) => void
  locked: boolean
  toggleLock: () => void
}

const DialContext = createContext<DialContextValue>({
  frequency: 'pulse',
  mode: DIAL_MODES.pulse,
  setFrequency: () => {},
  locked: false,
  toggleLock: () => {},
})

const STORAGE_KEY = 'cx:dial-freq'
const LOCK_KEY = 'cx:dial-lock'

export const DialProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [frequency, setFrequencyState] = useState<FrequencyId>(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as FrequencyId | null
    // Only restore if it's one of the visible frequencies (whisper/pulse/storm)
    const visible: FrequencyId[] = ['whisper', 'pulse', 'storm']
    return saved && visible.includes(saved) ? saved : 'pulse'
  })
  const [locked, setLocked] = useState<boolean>(() => !!localStorage.getItem(LOCK_KEY))

  const setFrequency = useCallback((id: FrequencyId) => {
    if (locked) return
    setFrequencyState(id)
    localStorage.setItem(STORAGE_KEY, id)
    if ('vibrate' in navigator) navigator.vibrate?.(8)
  }, [locked])

  const toggleLock = useCallback(() => {
    setLocked(prev => {
      const next = !prev
      if (next) localStorage.setItem(LOCK_KEY, '1')
      else localStorage.removeItem(LOCK_KEY)
      if ('vibrate' in navigator) navigator.vibrate?.([20, 30, 20])
      return next
    })
  }, [])

  // Cascade mode tokens to :root so every component (PostList, cards, etc.) can use them
  useEffect(() => {
    const m = DIAL_MODES[frequency]
    const r = document.documentElement
    r.style.setProperty('--dial-accent',  m.accent)
    r.style.setProperty('--dial-glow',    m.glow)
    r.style.setProperty('--dial-bg-tint', m.bgTint)
    r.style.setProperty('--dial-fw',      String(m.fontWeight))
    r.style.setProperty('--dial-track',   m.tracking)
    r.style.setProperty('--dial-body',    m.bodySize)
    r.style.setProperty('--dial-pad',     m.postPadding)
    r.style.setProperty('--dial-gap',     m.postGap)
    r.style.setProperty('--dial-r',       m.cardRadius)
    r.style.setProperty('--dial-ms',      `${m.transitionMs}ms`)
    r.dataset.frequency = frequency
  }, [frequency])

  return (
    <DialContext.Provider value={{ frequency, mode: DIAL_MODES[frequency], setFrequency, locked, toggleLock }}>
      {children}
    </DialContext.Provider>
  )
}

export const useDial = () => useContext(DialContext)
