import { useId, useLayoutEffect, useRef, useState } from 'react'
import {
  BookOpen,
  ChevronDown,
  Shapes,
  Trophy,
  Headphones,
  LampDesk,
  Shirt,
  Guitar,
  Flower2,
  LayoutGrid,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCategories } from '../api'

const icons: Record<string, LucideIcon> = {
  books: BookOpen,
  electronics: Headphones,
  daily: LampDesk,
  sports: Trophy,
  fashion: Shirt,
  'music-art': Guitar,
  beauty: Flower2,
  others: Shapes,
}

export function Categories({
  value,
  onChange,
}: {
  value?: string
  onChange: (category?: string) => void
}) {
  const { data, isError, refetch } = useCategories()
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const bar = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const list = bar.current
    if (!list || expanded) return
    const active = list.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    if (active) {
      list.scrollLeft =
        active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2
    }
    const fadeEdges = () => {
      const remaining = list.scrollWidth - list.clientWidth - list.scrollLeft
      const left = list.scrollLeft > 1 ? '28px' : '0px'
      const right = remaining > 1 ? '28px' : '0px'
      list.style.maskImage =
        list.scrollWidth > list.clientWidth
          ? `linear-gradient(to right, transparent, black ${left}, black calc(100% - ${right}), transparent)`
          : ''
    }
    const observer = new ResizeObserver(fadeEdges)
    observer.observe(list)
    list.addEventListener('scroll', fadeEdges)
    fadeEdges()
    return () => {
      observer.disconnect()
      list.removeEventListener('scroll', fadeEdges)
      list.style.maskImage = ''
    }
  }, [value, expanded, data])
  const categories = [{ id: '', slug: 'all', name: '全部' }, ...(data ?? [])]
  return (
    <div className='flex items-start gap-1 border-b py-3 lg:py-4'>
      <div
        id={listId}
        ref={bar}
        className={cn(
          'relative no-scrollbar flex min-w-0 flex-1 scroll-px-7 gap-1 overflow-x-auto sm:gap-2 lg:justify-between',
          expanded && 'max-lg:flex-wrap'
        )}
        role='group'
        aria-label='分类'
      >
        {categories.map(({ id, slug, name }) => {
          const Icon = slug === 'all' ? LayoutGrid : (icons[slug] ?? Shapes)
          const active = id === (value ?? '')
          return (
            <button
              type='button'
              key={id}
              aria-pressed={active}
              onFocus={({ currentTarget }) => {
                if (currentTarget.matches(':focus-visible')) {
                  currentTarget.scrollIntoView({
                    block: 'nearest',
                    inline: 'nearest',
                  })
                }
              }}
              onClick={() => {
                setExpanded(false)
                onChange(id && !active ? id : undefined)
              }}
              className={cn(
                'flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:-outline-offset-2 xl:px-4',
                active
                  ? 'bg-primary text-primary-foreground focus-visible:outline-current'
                  : 'hover:bg-muted hover:text-primary'
              )}
            >
              <Icon className='size-[1.125rem]' strokeWidth={1.8} />
              {name}
            </button>
          )
        })}
        {isError && (
          <button onClick={() => refetch()} className='text-sm text-primary'>
            重新加载分类
          </button>
        )}
      </div>
      {!!data?.length && (
        <button
          type='button'
          aria-label={expanded ? '收起分类' : '展开分类'}
          aria-controls={listId}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className='grid size-10 shrink-0 place-items-center rounded-full hover:bg-muted lg:hidden'
        >
          <ChevronDown
            className={cn(
              'size-5 transition-transform',
              expanded && 'rotate-180'
            )}
          />
        </button>
      )}
    </div>
  )
}
