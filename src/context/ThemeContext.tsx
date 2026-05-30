import React, { createContext, useContext, useEffect, useState } from 'react'

type ThemeMode = 'system' | 'light' | 'dark' | 'retro'
type RetroMode = 'lite' | 'loud'

interface ThemeContextValue {
  theme: ThemeMode
  setTheme: (t: ThemeMode) => void
  retroMode: RetroMode
  setRetroMode: (m: RetroMode) => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'system', setTheme: () => {},
  retroMode: 'lite', setRetroMode: () => {},
})

export const useTheme = () => useContext(ThemeContext)

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(
    () => (localStorage.getItem('crossouls-theme') as ThemeMode) ?? 'system'
  )
  const [retroMode, setRetroModeState] = useState<RetroMode>(
    () => (localStorage.getItem('crossouls-retro') as RetroMode) ?? 'lite'
  )

  const setTheme = (t: ThemeMode) => {
    setThemeState(t)
    localStorage.setItem('crossouls-theme', t)
  }
  const setRetroMode = (m: RetroMode) => {
    setRetroModeState(m)
    localStorage.setItem('crossouls-retro', m)
  }

  useEffect(() => {
    const el = document.documentElement
    if (theme === 'system') {
      el.removeAttribute('data-theme')
    } else {
      el.setAttribute('data-theme', theme)
    }
    // Loud/Lite intensity only meaningful in retro
    if (theme === 'retro') {
      el.setAttribute('data-retro', retroMode)
    } else {
      el.removeAttribute('data-retro')
    }
  }, [theme, retroMode])

  return <ThemeContext.Provider value={{ theme, setTheme, retroMode, setRetroMode }}>{children}</ThemeContext.Provider>
}
