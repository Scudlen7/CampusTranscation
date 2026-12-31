import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Heart, MapPin, Store } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import {
  formatPrice,
  pbFileUrl,
  timeAgo,
  userDisplayName,
  ITEM_STATUS_LABELS,
  type ExpandItemSeller,
} from '@/lib/pb'
import { cn } from '@/lib/utils'
import { useToggleFavorite } from '../api'

type ItemCardProps = {
  item: ExpandItemSeller
  favoriteId?: string
  priority?: boolean
  disabled?: boolean
}

export function ItemCard({
  item,
  favoriteId,
  priority,
  disabled,
}: ItemCardProps) {
  const isMine = useAuthStore((s) => s.auth.user?.id === item.seller)
  const toggle = useToggleFavorite()
  const [failed, setFailed] = useState<string>()
  const saved = toggle.isPending ? !toggle.variables.favoriteId : !!favoriteId
  const cover = item.images?.[0]
  const campus = item.campus || item.sellerProfile?.campus
  const seller = isMine ? '我发布的' : userDisplayName(item.sellerProfile)

  return (
    <article className='group relative min-w-0'>
      <Link
        to='/items/$id'
        params={{ id: item.id }}
        className='block rounded-xl'
      >
        <div className='relative grid aspect-square place-items-center overflow-hidden rounded-xl bg-muted sm:aspect-[6/5]'>
          {cover && failed !== cover ? (
            <img
              src={pbFileUrl(item, cover, { thumb: '600x600f' })}
              onError={() => setFailed(cover)}
              alt=''
              loading={priority ? 'eager' : 'lazy'}
              className='absolute inset-0 size-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.035]'
            />
          ) : (
            <span className='grid justify-items-center gap-2 text-sm text-muted-foreground'>
              <Store className='size-8' /> 暂无图片
            </span>
          )}
          {item.status !== 'on_sale' && (
            <span className='absolute start-2.5 top-2.5 rounded-md bg-black/75 px-2 py-1 text-xs font-medium text-white'>
              {ITEM_STATUS_LABELS[item.status]}
            </span>
          )}
        </div>
        <div className='mt-2.5 grid grid-cols-1 gap-1.5 px-0.5 md:mt-3'>
          <h3
            className='truncate text-sm font-semibold group-hover:text-primary sm:text-base'
            title={item.title}
          >
            {item.title}
          </h3>
          <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
            <span
              className={cn(
                'text-xl leading-6 font-bold tracking-tight text-price tabular-nums sm:text-[1.35rem]',
                item.price >= 1_000_000 && 'max-[375px]:text-base'
              )}
            >
              {formatPrice(item.price)}
            </span>
            {item.originalPrice > item.price && (
              <del className='text-xs text-muted-foreground'>
                {formatPrice(item.originalPrice)}
              </del>
            )}
            <span className='ms-auto hidden text-xs text-muted-foreground sm:block'>
              {item.condition}
            </span>
          </div>
          <div className='flex min-w-0 items-center gap-1 text-xs text-muted-foreground max-[360px]:flex-wrap sm:mt-1 sm:gap-2'>
            {campus && (
              <span className='flex shrink-0 items-center gap-1'>
                <MapPin className='size-3.5' />
                {campus}
              </span>
            )}
            <span className='hidden truncate sm:inline'>{seller}</span>
            <span className='ms-auto shrink-0'>{timeAgo(item.created)}</span>
          </div>
        </div>
      </Link>
      {!isMine && (
        <button
          type='button'
          aria-pressed={saved}
          aria-label={saved ? '取消收藏' : '收藏'}
          disabled={disabled || toggle.isPending}
          onClick={() => toggle.mutate({ itemId: item.id, favoriteId })}
          className={cn(
            'absolute end-2 top-2 grid size-9 place-items-center rounded-full bg-white/95 text-[#27413a] shadow-sm transition-colors hover:bg-white hover:text-[#ba2d43] active:scale-95 sm:end-3 sm:top-3',
            saved && 'text-[#ba2d43]'
          )}
        >
          <Heart className={cn('size-[1.125rem]', saved && 'fill-current')} />
        </button>
      )}
    </article>
  )
}
