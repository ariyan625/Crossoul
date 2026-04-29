import { useEffect, useRef, useCallback } from 'react'

// ── 11:11 violet shift ──
// At 11:11 (AM and PM) the app's accent shifts to soft violet for 60s.
// Triggered passively, no notification.
export function useElevenEleven() {
  useEffect(() => {
    function check() {
      const now = new Date()
      const isMagic = now.getMinutes() === 11 && (now.getHours() === 11 || now.getHours() === 23)
      if (isMagic) {
        document.documentElement.dataset.egg = 'eleven'
        // clear the flag after 60s
        setTimeout(() => {
          if (document.documentElement.dataset.egg === 'eleven') {
            delete document.documentElement.dataset.egg
          }
        }, 60_000)
      }
    }
    check()
    const id = setInterval(check, 30_000)
    return () => clearInterval(id)
  }, [])
}

// ── Triple-tap glow ──
// Triple-tap any element wired with the returned handler within 600ms to grant a 24h personal glow.
// The glow is visible only to the user via the [data-glowme="1"] root attribute.
const GLOW_KEY = 'cx:glow-until'
export function useTripleTap() {
  const taps = useRef<number[]>([])

  // Restore glow if still valid on mount
  useEffect(() => {
    const until = Number(localStorage.getItem(GLOW_KEY) || 0)
    if (until > Date.now()) {
      document.documentElement.dataset.glowme = '1'
      const t = setTimeout(() => {
        delete document.documentElement.dataset.glowme
        localStorage.removeItem(GLOW_KEY)
      }, until - Date.now())
      return () => clearTimeout(t)
    }
  }, [])

  return useCallback(() => {
    const now = Date.now()
    taps.current = [...taps.current, now].filter(t => now - t < 700)
    if (taps.current.length >= 3) {
      taps.current = []
      const until = now + 24 * 60 * 60 * 1000
      localStorage.setItem(GLOW_KEY, String(until))
      document.documentElement.dataset.glowme = '1'
      if ('vibrate' in navigator) navigator.vibrate?.([10, 20, 10, 20, 30])
    }
  }, [])
}

// ── Ambient time-of-day tint ──
// Subtly shifts a single CSS var --tod-tint based on local hour.
// Morning: warm peach. Midday: neutral. Evening: amber. Night: cool indigo.
export function useTimeOfDay() {
  useEffect(() => {
    function apply() {
      const h = new Date().getHours()
      let tint = 'transparent'
      if (h >= 5 && h < 10)       tint = 'rgba(255, 199, 156, 0.045)'   // sunrise
      else if (h >= 10 && h < 17) tint = 'transparent'                  // midday
      else if (h >= 17 && h < 20) tint = 'rgba(255, 162, 100, 0.05)'    // golden hour
      else if (h >= 20 && h < 23) tint = 'rgba(120, 130, 220, 0.045)'   // evening
      else                        tint = 'rgba(80, 100, 200, 0.06)'     // late night
      document.documentElement.style.setProperty('--tod-tint', tint)
    }
    apply()
    const id = setInterval(apply, 5 * 60_000)
    return () => clearInterval(id)
  }, [])
}
