import { useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  ImageOff,
  Store,
} from 'lucide-react'
import { pbFileUrl, type ItemsRecord } from '@/lib/pb'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'

export function ItemGallery({ item }: { item: ItemsRecord }) {
  const images = item.images ?? []
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState<string>()
  const start = useRef<{ x: number; y: number }>(undefined)
  const current = Math.min(index, images.length - 1)
  const file = images[current]
  const many = images.length > 1

  function move(step: number) {
    if (many) setIndex((current + step + images.length) % images.length)
  }

  const controls = {
    onKeyDown: (event: React.KeyboardEvent) => {
      if (!many || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      event.preventDefault()
      move(event.key === 'ArrowLeft' ? -1 : 1)
    },
    onTouchStart: (event: React.TouchEvent) => {
      const point = event.touches[0]
      start.current =
        event.touches.length === 1
          ? { x: point.clientX, y: point.clientY }
          : undefined
    },
    onTouchMove: (event: React.TouchEvent) => {
      if (event.touches.length > 1) start.current = undefined
    },
    onTouchEnd: (event: React.TouchEvent) => {
      if (!start.current) return
      const point = event.changedTouches[0]
      const dx = point.clientX - start.current.x
      if (
        Math.abs(dx) > 48 &&
        Math.abs(dx) > Math.abs(point.clientY - start.current.y) * 1.5
      )
        move(dx < 0 ? 1 : -1)
      start.current = undefined
    },
  }
  function picture() {
    return file && failed !== file ? (
      <img
        src={pbFileUrl(item, file)}
        alt={item.title + '，第 ' + (current + 1) + ' 张'}
        fetchPriority='high'
        className='size-full object-contain select-none'
        draggable={false}
        onError={() => setFailed(file)}
      />
    ) : (
      <span className='grid size-full content-center justify-items-center gap-3 text-sm text-muted-foreground'>
        {file ? (
          <>
            <ImageOff className='size-8' />
            图片暂时无法加载
          </>
        ) : (
          <>
            <Store className='size-10' />
            卖家未上传图片
          </>
        )}
      </span>
    )
  }

  const arrows = many && (
    <>
      {[-1, 1].map((step) => (
        <button
          key={step}
          type='button'
          aria-label={step === -1 ? '上一张' : '下一张'}
          onClick={() => move(step)}
          className={cn(
            'absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/75',
            step === -1 ? 'left-3' : 'right-3'
          )}
        >
          {step === -1 ? (
            <ChevronLeft className='size-5' />
          ) : (
            <ChevronRight className='size-5' />
          )}
        </button>
      ))}
      <span
        aria-live='polite'
        className='absolute bottom-3 left-3 rounded-full bg-black/65 px-3 py-1 text-xs font-medium text-white tabular-nums'
      >
        {current + 1} / {images.length}
      </span>
    </>
  )

  return (
    <div className='min-w-0' role='group' aria-label='商品图片'>
      <div
        {...controls}
        className='relative aspect-[4/3] max-h-[65svh] w-full touch-pan-y touch-pinch-zoom overflow-hidden rounded-2xl bg-muted max-md:max-h-[45svh]'
      >
        {file && failed !== file ? (
          <button
            type='button'
            aria-label='查看大图'
            onClick={() => setOpen(true)}
            className='size-full cursor-zoom-in rounded-2xl focus-visible:-outline-offset-4'
          >
            {picture()}
            <span className='absolute end-3 bottom-3 grid size-9 place-items-center rounded-full bg-black/60 text-white'>
              <Expand className='size-4' />
            </span>
          </button>
        ) : (
          picture()
        )}
        {arrows}
      </div>
      {many && (
        <div
          className='relative mt-3 flex gap-2 overflow-x-auto pb-1'
          aria-label='选择商品图片'
        >
          {images.map((image, i) => (
            <button
              type='button'
              key={image}
              aria-label={'查看第 ' + (i + 1) + ' 张'}
              aria-pressed={i === current}
              onClick={() => setIndex(i)}
              ref={(node) => {
                if (node && i === current) {
                  const row = node.parentElement
                  if (row && row.scrollWidth > row.clientWidth)
                    row.scrollLeft =
                      node.offsetLeft - (row.clientWidth - node.offsetWidth) / 2
                }
              }}
              className='size-14 shrink-0 overflow-hidden rounded-xl border-2 border-transparent p-0.5 opacity-70 transition-opacity hover:opacity-100 focus-visible:-outline-offset-2 aria-pressed:border-primary aria-pressed:opacity-100 sm:size-17'
            >
              <img
                src={pbFileUrl(item, image, { thumb: '150x150' })}
                className='size-full rounded-lg object-cover'
                alt=''
              />
            </button>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          aria-describedby={undefined}
          className='h-[92dvh] max-w-[96vw] touch-pan-y touch-pinch-zoom overflow-hidden rounded-2xl border-0 bg-black/90 p-0 text-white sm:max-w-[96vw] [&>button:last-child]:rounded-full [&>button:last-child]:bg-black/60 [&>button:last-child]:p-3'
          {...controls}
        >
          <DialogTitle className='sr-only'>{item.title}</DialogTitle>
          <div className='absolute inset-0'>{picture()}</div>
          {arrows}
        </DialogContent>
      </Dialog>
    </div>
  )
}
