import { createContext, useContext, useEffect, useState, useMemo } from 'react'
import { getCookie, setCookie, removeCookie } from '@/lib/cookies'

/**
 * 主题：
 * - light  浅色（中性）
 * - dark   深色
 * - warm   暖色（米白底 + 陶土棕主色，见 styles/theme.css）
 * - system 跟随系统（只在浅色/深色之间跟随）
 */
export type Theme = 'dark' | 'light' | 'warm' | 'system'
type ResolvedTheme = Exclude<Theme, 'system'>

/** 主题切换菜单里的选项与显示名（顺序即菜单顺序） */
// eslint-disable-next-line react-refresh/only-export-components
export const THEME_LABELS: Record<Theme, string> = {
  light: '浅色',
  warm: '暖色',
  dark: '深色',
  system: '跟随系统',
}

const THEME_OPTIONS = Object.keys(THEME_LABELS) as Theme[]
const DEFAULT_THEME = 'system'
const THEME_COOKIE_NAME = 'vite-ui-theme'
const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 // 1 year

function isTheme(value: unknown): value is Theme {
  return THEME_OPTIONS.includes(value as Theme)
}

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

type ThemeProviderState = {
  defaultTheme: Theme
  resolvedTheme: ResolvedTheme
  theme: Theme
  setTheme: (theme: Theme) => void
  resetTheme: () => void
}

const initialState: ThemeProviderState = {
  defaultTheme: DEFAULT_THEME,
  resolvedTheme: 'light',
  theme: DEFAULT_THEME,
  setTheme: () => null,
  resetTheme: () => null,
}

const ThemeContext = createContext<ThemeProviderState>(initialState)

export function ThemeProvider({
  children,
  defaultTheme = DEFAULT_THEME,
  storageKey = THEME_COOKIE_NAME,
  ...props
}: ThemeProviderProps) {
  const [theme, _setTheme] = useState<Theme>(() => {
    const saved = getCookie(storageKey)
    return isTheme(saved) ? saved : defaultTheme
  })

  // Optimized: Memoize the resolved theme calculation to prevent unnecessary re-computations
  const resolvedTheme = useMemo((): ResolvedTheme => {
    if (theme === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
    }
    return theme as ResolvedTheme
  }, [theme])

  useEffect(() => {
    const root = window.document.documentElement
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

    const applyTheme = (currentResolvedTheme: ResolvedTheme) => {
      root.classList.remove('light', 'dark', 'warm') // Remove existing theme classes
      root.classList.add(currentResolvedTheme) // Add the new theme class
      // 暖色是浅色的变体：必须同时挂 light + warm，
      // 才能命中 styles/theme.css 里的 `html.light.warm` 暖色变量
      if (theme === 'warm') {
        root.classList.add('light', 'warm')
        root.style.colorScheme = 'light'
      } else {
        root.style.colorScheme = currentResolvedTheme
      }
    }

    const handleChange = () => {
      if (theme === 'system') {
        const systemTheme = mediaQuery.matches ? 'dark' : 'light'
        applyTheme(systemTheme)
      }
    }

    applyTheme(resolvedTheme)

    mediaQuery.addEventListener('change', handleChange)

    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [theme, resolvedTheme])

  const setTheme = (theme: Theme) => {
    setCookie(storageKey, theme, THEME_COOKIE_MAX_AGE)
    _setTheme(theme)
  }

  const resetTheme = () => {
    removeCookie(storageKey)
    _setTheme(DEFAULT_THEME)
  }

  const contextValue = {
    defaultTheme,
    resolvedTheme,
    resetTheme,
    theme,
    setTheme,
  }

  return (
    <ThemeContext value={contextValue} {...props}>
      {children}
    </ThemeContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
  const context = useContext(ThemeContext)

  if (!context) throw new Error('useTheme must be used within a ThemeProvider')

  return context
}
