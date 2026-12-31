import { useEffect, useRef } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Props = {
  value?: string
  onSearch: (value?: string) => void
  placeholder: string
  children?: React.ReactNode
}

export function ListingSearch({
  value = '',
  onSearch,
  placeholder,
  children,
}: Props) {
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<number>(undefined)
  useEffect(() => {
    if (input.current) input.current.value = value
    return () => window.clearTimeout(timer.current)
  }, [value])

  function submit() {
    window.clearTimeout(timer.current)
    const next = input.current?.value.trim() ?? ''
    if (next !== value) onSearch(next || undefined)
  }

  return (
    <form
      role='search'
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      className='flex min-w-0 items-center gap-1 rounded-full border border-black/10 bg-card p-1 shadow-sm focus-within:ring-2 focus-within:ring-ring sm:gap-2 sm:p-1.5'
    >
      {children}
      {!children && <Search className='ms-3 size-4 text-muted-foreground' />}
      <input
        ref={input}
        type='search'
        defaultValue={value}
        aria-label={placeholder}
        placeholder={placeholder}
        maxLength={60}
        onChange={(event) => {
          window.clearTimeout(timer.current)
          if (!(event.nativeEvent as InputEvent).isComposing)
            timer.current = window.setTimeout(submit, 350)
        }}
        onCompositionEnd={() => {
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(submit, 350)
        }}
        className='h-10 min-w-0 flex-1 bg-transparent ps-1 text-sm text-foreground outline-none placeholder:text-muted-foreground sm:text-[15px]'
      />
      <Button
        type='submit'
        aria-label='搜索'
        className='h-10 gap-1.5 rounded-full px-3 sm:has-[>svg]:px-5'
      >
        <Search className='size-[1.125rem]' />
        <span className='hidden sm:inline'>搜索</span>
      </Button>
    </form>
  )
}
