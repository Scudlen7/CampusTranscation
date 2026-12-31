import { afterEach, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { ThemeProvider, useTheme } from './theme-provider'

function Status() {
  const { resolvedTheme } = useTheme()
  return <span>{resolvedTheme}</span>
}

afterEach(() => {
  vi.restoreAllMocks()
  document.documentElement.classList.remove('light', 'dark', 'warm')
  document.documentElement.style.colorScheme = ''
})

it('keeps the visible theme and the document in sync when system appearance changes', async () => {
  const media = Object.assign(new EventTarget(), { matches: false })
  vi.spyOn(window, 'matchMedia').mockReturnValue(media as MediaQueryList)
  const screen = await render(
    <ThemeProvider storageKey='test-system-color'>
      <Status />
    </ThemeProvider>
  )
  await expect.element(screen.getByText('light')).toBeInTheDocument()
  media.matches = true
  media.dispatchEvent(new Event('change'))
  await expect.element(screen.getByText('dark')).toBeInTheDocument()
  expect(document.documentElement.classList.contains('dark')).toBe(true)
})
