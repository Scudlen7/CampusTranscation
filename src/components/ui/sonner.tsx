import { Toaster as Sonner, ToasterProps } from 'sonner'
import { useTheme } from '@/context/theme-provider'
import { useIsMobile } from '@/hooks/use-mobile'

export function Toaster({ ...props }: ToasterProps) {
  const { theme = 'system' } = useTheme()
  const mobile = useIsMobile()

  return (
    <Sonner
      theme={theme === 'warm' ? 'light' : theme}
      position={mobile ? 'top-center' : 'bottom-right'}
      closeButton
      containerAriaLabel='消息提示'
      toastOptions={{ closeButtonAriaLabel: '关闭提示' }}
      mobileOffset={{
        top: 'calc(4.5rem + env(safe-area-inset-top))',
        left: 16,
        right: 16,
      }}
      className='toaster group [&_div[data-content]]:w-full'
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}
