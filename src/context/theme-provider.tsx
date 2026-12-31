import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from 'react'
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

const darkQuery = '(prefers-color-scheme: dark)'
const systemIsDark = () => window.matchMedia(darkQuery).matches
function subscribeToAppearance(notify: () => void) {
  const media = window.matchMedia(darkQuery)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}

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

  const dark = useSyncExternalStore(subscribeToAppearance, systemIsDark)
  const resolvedTheme: ResolvedTheme =
    theme === 'system' ? (dark ? 'dark' : 'light') : theme

  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.remove('light', 'dark', 'warm')
    root.classList.add(resolvedTheme)
    if (resolvedTheme === 'warm') root.classList.add('light')
    root.style.colorScheme = resolvedTheme === 'dark' ? 'dark' : 'light'
    const color = { light: '#ffffff', warm: '#fdf9f3', dark: '#192724' }[
      resolvedTheme
    ]
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', color)
  }, [resolvedTheme])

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
