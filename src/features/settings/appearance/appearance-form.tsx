import { useState } from 'react'
import { fonts } from '@/config/fonts'
import { Check, Laptop, Moon, Sun, Sunset } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useFont } from '@/context/font-provider'
import { THEME_LABELS, useTheme } from '@/context/theme-provider'
import { Button } from '@/components/ui/button'

const themes = [
  { id: 'light', icon: Sun, style: 'bg-white text-[#00664f]' },
  { id: 'warm', icon: Sunset, style: 'bg-[#fcf4e3] text-[#924329]' },
  { id: 'dark', icon: Moon, style: 'bg-[#192724] text-[#7de5bd]' },
  { id: 'system', icon: Laptop, style: 'bg-muted text-foreground' },
] as const

const fontOptions = {
  inter: { label: 'Inter', style: 'font-inter' },
  manrope: { label: 'Manrope', style: 'font-manrope' },
  system: { label: '系统默认', style: 'font-system' },
}

export function AppearanceForm() {
  const { font, setFont } = useFont()
  const [selected, setSelected] = useState(font)
  const { theme, setTheme } = useTheme()
  return (
    <div className='space-y-7'>
      <fieldset>
        <legend className='font-semibold'>页面主题</legend>
        <div className='mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4'>
          {themes.map(({ id, icon: Icon, style }) => (
            <label key={id} className='cursor-pointer'>
              <input
                type='radio'
                name='theme'
                className='peer sr-only'
                checked={theme === id}
                onChange={() => setTheme(id)}
              />
              <span
                className={cn(
                  'grid justify-items-center gap-2 rounded-xl border p-4 text-sm font-medium peer-checked:ring-2 peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring',
                  style
                )}
              >
                <Icon className='size-6' />
                {THEME_LABELS[id]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <form
        className='grid gap-5 border-t pt-6'
        onSubmit={(event) => {
          event.preventDefault()
          setFont(selected)
          toast.success('字体设置已保存')
        }}
      >
        <fieldset>
          <legend className='font-semibold'>数字与英文字体</legend>
          <p className='my-2 text-sm text-muted-foreground'>
            中文沿用设备的系统字体。
          </p>
          <div className='grid gap-2'>
            {fonts.map((id) => (
              <label key={id} className='cursor-pointer'>
                <input
                  name='font'
                  type='radio'
                  checked={id === selected}
                  onChange={() => setSelected(id)}
                  className='peer sr-only'
                />
                <span
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 peer-checked:border-primary peer-checked:bg-secondary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring',
                    fontOptions[id].style
                  )}
                >
                  <span className='text-lg font-semibold'>
                    {fontOptions[id].label}
                  </span>
                  <span className='flex items-center gap-3 text-sm'>
                    Campus · ¥129.80
                    <Check
                      className={cn(
                        'size-4 text-primary',
                        id !== selected && 'invisible'
                      )}
                    />
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Button
          className='justify-self-start'
          type='submit'
          disabled={selected === font}
        >
          保存字体设置
        </Button>
      </form>
    </div>
  )
}
