import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { ChevronDownIcon } from '@radix-ui/react-icons'
import { zodResolver } from '@hookform/resolvers/zod'
import { fonts } from '@/config/fonts'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useFont } from '@/context/font-provider'
import { useTheme, THEME_LABELS } from '@/context/theme-provider'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

const FONT_LABELS: Record<(typeof fonts)[number], string> = {
  inter: 'Inter（简洁现代）',
  manrope: 'Manrope（圆润友好）',
  system: '跟随系统默认',
}

const appearanceFormSchema = z.object({
  theme: z.enum(['light', 'warm', 'dark']),
  font: z.enum(fonts),
})

type AppearanceFormValues = z.infer<typeof appearanceFormSchema>

/** 外观页只切换三种具体主题；cookie 里是 system 时按当前实际生效的主题回显 */
const THEME_PREVIEWS = [
  {
    value: 'light',
    label: '浅色',
    shell: 'bg-[#ecedef]',
    panel: 'bg-white',
    line: 'bg-[#ecedef]',
    dot: 'bg-[#ecedef]',
  },
  {
    value: 'warm',
    label: '暖色',
    shell: 'bg-[#f3e9d9]',
    panel: 'bg-[#fdf9f3]',
    line: 'bg-[#e6d5bd]',
    dot: 'bg-[#c7683f]',
  },
  {
    value: 'dark',
    label: '深色',
    shell: 'bg-slate-950',
    panel: 'bg-slate-800',
    line: 'bg-slate-400',
    dot: 'bg-slate-400',
  },
] as const

export function AppearanceForm() {
  const { font, setFont } = useFont()
  const { theme, resolvedTheme, setTheme } = useTheme()

  // cookie 为 system 时，按当前实际生效的浅色/深色回显
  const currentTheme = (theme === 'system' ? resolvedTheme : theme) as
    | 'light'
    | 'warm'
    | 'dark'

  const defaultValues: Partial<AppearanceFormValues> = {
    theme: currentTheme,
    font,
  }

  const form = useForm<AppearanceFormValues>({
    resolver: zodResolver(appearanceFormSchema),
    defaultValues,
  })

  function onSubmit(data: AppearanceFormValues) {
    if (data.font != font) setFont(data.font)
    toast.success('字体设置已保存')
  }

  /** 主题卡片点选后立即生效，不需要再点保存 */
  function handleThemeChange(value: string) {
    const next = value as 'light' | 'warm' | 'dark'
    form.setValue('theme', next)
    if (next != currentTheme) {
      setTheme(next)
      toast.success(`已切换到${THEME_LABELS[next]}`)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-8'>
        <FormField
          control={form.control}
          name='font'
          render={({ field }) => (
            <FormItem>
              <FormLabel>字体</FormLabel>
              <div className='relative w-max'>
                <FormControl>
                  <select
                    className={cn(
                      buttonVariants({ variant: 'outline' }),
                      'w-50 appearance-none font-normal',
                      'dark:bg-background dark:hover:bg-background'
                    )}
                    {...field}
                  >
                    {fonts.map((font) => (
                      <option key={font} value={font}>
                        {FONT_LABELS[font]}
                      </option>
                    ))}
                  </select>
                </FormControl>
                <ChevronDownIcon className='absolute inset-e-3 top-2.5 h-4 w-4 opacity-50' />
              </div>
              <FormDescription>选择页面使用的字体。</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='theme'
          render={({ field }) => (
            <FormItem>
              <FormLabel>主题</FormLabel>
              <FormDescription>点选后立即生效，无需保存。</FormDescription>
              <FormMessage />
              <RadioGroup
                onValueChange={handleThemeChange}
                defaultValue={field.value}
                className='grid w-full max-w-lg grid-cols-3 gap-4 pt-2'
              >
                {THEME_PREVIEWS.map((preview) => (
                  <FormItem key={preview.value}>
                    {/* FormLabel 默认是横排 flex，这里要改成纵向：预览图在上、名称在下 */}
                    <FormLabel className='flex w-full flex-col items-stretch gap-0 [&:has([data-state=checked])>div]:border-primary'>
                      <FormControl>
                        <RadioGroupItem
                          value={preview.value}
                          className='sr-only'
                        />
                      </FormControl>
                      <div className='items-center rounded-md border-2 border-muted p-1 hover:border-accent'>
                        <div
                          className={cn(
                            'space-y-2 rounded-sm p-2',
                            preview.shell
                          )}
                        >
                          <div
                            className={cn(
                              'space-y-2 rounded-md p-2 shadow-xs',
                              preview.panel
                            )}
                          >
                            <div
                              className={cn(
                                'h-2 w-20 rounded-lg',
                                preview.line
                              )}
                            />
                            <div
                              className={cn(
                                'h-2 w-25 rounded-lg',
                                preview.line
                              )}
                            />
                          </div>
                          <div
                            className={cn(
                              'flex items-center space-x-2 rounded-md p-2 shadow-xs',
                              preview.panel
                            )}
                          >
                            <div
                              className={cn(
                                'h-4 w-4 rounded-full',
                                preview.dot
                              )}
                            />
                            <div
                              className={cn(
                                'h-2 w-25 rounded-lg',
                                preview.line
                              )}
                            />
                          </div>
                        </div>
                      </div>
                      <span className='mt-2 block text-center text-sm font-normal whitespace-nowrap'>
                        {preview.label}
                      </span>
                    </FormLabel>
                  </FormItem>
                ))}
              </RadioGroup>
            </FormItem>
          )}
        />

        <Button type='submit'>保存字体设置</Button>
      </form>
    </Form>
  )
}
