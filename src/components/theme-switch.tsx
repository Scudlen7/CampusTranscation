import { useEffect } from 'react'
import { Check, Moon, Sun, Sunrise } from 'lucide-react'
import { cn } from '@/lib/utils'
import { THEME_LABELS, useTheme, type Theme } from '@/context/theme-provider'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const THEME_COLORS: Record<string, string> = {
  light: '#ffffff',
  warm: '#fdf9f3',
  dark: '#020817',
}

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme()

  /* Update theme-color meta tag
   * when theme is updated */
  useEffect(() => {
    const themeColor = THEME_COLORS[theme] ?? '#ffffff'
    const metaThemeColor = document.querySelector("meta[name='theme-color']")
    if (metaThemeColor) metaThemeColor.setAttribute('content', themeColor)
  }, [theme])

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' size='icon' className='scale-95 rounded-full'>
          {theme === 'warm' ? (
            // 暖色主题：暖调的阳光图标
            <Sunrise className='size-[1.2rem] text-[oklch(0.62_0.14_55)]' />
          ) : (
            <>
              <Sun className='size-[1.2rem] scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90' />
              <Moon className='absolute size-[1.2rem] scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0' />
            </>
          )}
          <span className='sr-only'>切换主题</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        {(Object.keys(THEME_LABELS) as Theme[]).map((value) => (
          <DropdownMenuItem key={value} onClick={() => setTheme(value)}>
            {THEME_LABELS[value]}
            <Check
              size={14}
              className={cn('ms-auto', theme !== value && 'hidden')}
            />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
