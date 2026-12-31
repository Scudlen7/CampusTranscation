import { useEffect, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import {
  IMAGE_TYPES,
  MAX_IMAGES,
  photoProblem,
  setCover,
  type Photo,
} from './item-form-data'

type PhotoPickerProps = {
  photos: Photo[]
  onChange: (photos: Photo[]) => void
  disabled: boolean
  error?: boolean
}

export function PhotoPicker({
  photos,
  onChange,
  disabled,
  error,
}: PhotoPickerProps) {
  const input = useRef<HTMLInputElement>(null)
  const urls = useRef(new Set<string>())
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const pending = urls.current
    return () => pending.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  function add(files: FileList | null) {
    if (!files || disabled) return
    const next = [...photos]
    const problems = new Set<string>()
    for (const file of Array.from(files)) {
      const problem = photoProblem(file)
      if (problem) {
        problems.add(problem)
        continue
      }
      if (next.length >= MAX_IMAGES) {
        problems.add('最多上传 9 张图片')
        break
      }
      const src = URL.createObjectURL(file)
      urls.current.add(src)
      next.push({ src, value: file })
    }
    problems.forEach((message) => toast.warning(message))
    if (next.length !== photos.length) onChange(next)
  }

  function remove(index: number) {
    const { src } = photos[index]
    if (urls.current.delete(src)) URL.revokeObjectURL(src)
    onChange(photos.filter((_, i) => index !== i))
  }

  return (
    <fieldset className='min-w-0 space-y-3' disabled={disabled}>
      <legend className='flex w-full items-center justify-between font-semibold'>
        商品照片
        <span className='text-sm font-normal text-muted-foreground'>
          {photos.length} / {MAX_IMAGES}
        </span>
      </legend>
      <div
        className={cn(
          'grid grid-cols-3 gap-2 rounded-xl sm:grid-cols-5',
          dragging && 'ring-2 ring-primary'
        )}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null))
            setDragging(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          add(e.dataTransfer.files)
        }}
      >
        {photos.map(({ src }, i) => (
          <div
            key={src}
            className='relative aspect-square overflow-hidden rounded-xl border bg-muted'
          >
            <img
              src={src}
              className='size-full object-cover'
              alt={'商品图 ' + (i + 1)}
            />
            <button
              type='button'
              aria-label={'删除图片 ' + (i + 1)}
              onClick={() => remove(i)}
              className='absolute end-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-black/65 text-white hover:bg-destructive'
            >
              <X className='size-4' />
            </button>
            {i === 0 ? (
              <span className='absolute start-0 bottom-0 rounded-tr-lg bg-primary px-2 py-1 text-xs font-medium text-primary-foreground'>
                封面
              </span>
            ) : (
              <button
                type='button'
                aria-label={'将第 ' + (i + 1) + ' 张设为封面'}
                onClick={() => onChange(setCover(photos, i))}
                className='absolute inset-x-0 bottom-0 bg-black/65 p-2 text-xs font-semibold text-white hover:bg-black/80 focus-visible:-outline-offset-2'
              >
                设为封面
              </button>
            )}
          </div>
        ))}
        {photos.length < MAX_IMAGES && (
          <button
            type='button'
            data-add-photo
            onClick={() => input.current?.click()}
            className={cn(
              'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-muted-foreground/60 bg-muted/50 px-2 text-sm font-medium transition-colors hover:border-primary hover:bg-secondary/50',
              photos.length ? 'aspect-square' : 'col-span-full min-h-36',
              error && 'border-destructive'
            )}
          >
            <ImagePlus className='size-6 text-primary' />
            <span>{photos.length ? '添加图片' : '选择实物照片'}</span>
            {!photos.length && (
              <span className='hidden text-xs font-normal text-muted-foreground sm:block'>
                也可以将多张照片拖到这里
              </span>
            )}
          </button>
        )}
      </div>
      <input
        ref={input}
        type='file'
        accept={IMAGE_TYPES.join(',')}
        multiple
        hidden
        aria-label='商品照片文件'
        onChange={(e) => {
          add(e.target.files)
          e.target.value = ''
        }}
      />
      {error && (
        <p className='text-sm text-destructive' role='alert'>
          请至少上传一张商品照片
        </p>
      )}
      <p className='text-xs leading-5 text-muted-foreground'>
        首图为封面。JPG、PNG、WebP，每张最多 5 MB。
      </p>
    </fieldset>
  )
}
