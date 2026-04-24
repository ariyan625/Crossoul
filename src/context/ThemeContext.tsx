import React, { createContext, useContext, useEffect, useState } from 'react'

type ThemeMode = 'system' | 'light' | 'dark'

interface ThemeContextValue {
  theme: ThemeMode
  setTheme: (t: ThemeMode) => void
}

const ThemeContext = createContext<ThemeContextValue>({ theme: 'system', setTheme: () => {} })

export const useTheme = () => useContext(ThemeContext)

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(
    () => (localStorage.getItem('crossouls-theme') as ThemeMode) ?? 'system'
  )

  const setTheme = (t: ThemeMode) => {
    setThemeState(t)
    localStorage.setItem('crossouls-theme', t)
  }

  useEffect(() => {
    const el = document.documentElement
    if (theme === 'system') {
      el.removeAttribute('data-theme')
    } else {
      el.setAttribute('data-theme', theme)
    }
  }, [theme])

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>
}
