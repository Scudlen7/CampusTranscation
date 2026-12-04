import { Link } from '@tanstack/react-router'
import { Eye, Heart, MapPin, Store } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import {
  formatPrice,
  pbFileUrl,
  timeAgo,
  userDisplayName,
  type ExpandItemSeller,
} from '@/lib/pb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'

const CONDITION_VARIANTS: Record<string, string> = {
  全新: 'default',
  几乎全新: 'secondary',
  轻微使用痕迹: 'outline',
  明显使用痕迹: 'outline',
}

type ItemCardProps = {
  item: ExpandItemSeller
  favorited?: boolean
  onToggleFavorite?: (itemId: string, favorited: boolean) => void
  hideFavorite?: boolean
}

export function ItemCard({
  item,
  favorited = false,
  onToggleFavorite,
  hideFavorite = false,
}: ItemCardProps) {
  const { auth } = useAuthStore()
  const isMine = auth.user?.id === item.seller
  const cover = item.images?.[0]
  const coverUrl = cover
    ? pbFileUrl(item, cover, { thumb: '600x450' })
    : undefined
  const seller = item.sellerProfile

  return (
    <Card className='group gap-0 overflow-hidden py-0 transition-shadow hover:shadow-lg'>
      <Link
        to='/items/$id'
        params={{ id: item.id }}
        className='block aspect-[4/3] overflow-hidden bg-muted'
      >
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={item.title}
            loading='lazy'
            className='size-full object-cover transition-transform duration-300 group-hover:scale-105'
          />
        ) : (
          <div className='flex size-full items-center justify-center text-muted-foreground'>
            <Store className='size-10' />
          </div>
        )}
        {item.status !== 'on_sale' && (
          <div className='relative'>
            <Badge
              variant='destructive'
              className='absolute -top-[calc(100%+1.5rem)] left-2 backdrop-blur'
            >
              {item.status === 'sold'
                ? '已售出'
                : item.status === 'reserved'
                  ? '已预订'
                  : '已下架'}
            </Badge>
          </div>
        )}
      </Link>
      <CardContent className='grid gap-1.5 p-3'>
        <Link
          to='/items/$id'
          params={{ id: item.id }}
          className='line-clamp-2 text-sm leading-snug font-medium hover:text-primary'
        >
          {item.title}
        </Link>
        <div className='flex items-baseline gap-2'>
          <span className='text-lg font-bold text-primary'>
            {formatPrice(item.price)}
          </span>
          {item.originalPrice ? (
            <span className='text-xs text-muted-foreground line-through'>
              {formatPrice(item.originalPrice)}
            </span>
          ) : null}
        </div>
        <div className='flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground'>
          <Badge
            variant={
              (CONDITION_VARIANTS[item.condition] ?? 'outline') as
                | 'default'
                | 'secondary'
                | 'outline'
            }
            className='px-1.5 text-[11px] font-normal'
          >
            {item.condition}
          </Badge>
          {item.expand?.category && (
            <span className='text-muted-foreground/70'>
              {item.expand.category.name}
            </span>
          )}
          {(item.campus || seller?.campus) && (
            <span className='text-muted-foreground/70'>
              {item.campus || seller?.campus}
            </span>
          )}
          {item.location && (
            <span className='flex items-center gap-0.5 truncate'>
              <MapPin className='size-3' />
              {item.location}
            </span>
          )}
        </div>
      </CardContent>
      <CardFooter className='flex items-center justify-between p-3 pt-0 text-xs text-muted-foreground'>
        <span className='truncate'>
          {isMine ? '我发布的' : userDisplayName(seller)} ·{' '}
          {timeAgo(item.created)}
        </span>
        <span className='flex shrink-0 items-center gap-2'>
          <span className='flex items-center gap-0.5'>
            <Eye className='size-3' />
            {item.views ?? 0}
          </span>
          {!hideFavorite && !isMine && onToggleFavorite ? (
            <Button
              variant='ghost'
              size='icon'
              className='size-6 text-muted-foreground hover:text-destructive'
              onClick={() => onToggleFavorite(item.id, favorited)}
              aria-label={favorited ? '取消收藏' : '收藏'}
            >
              <Heart
                className={
                  favorited
                    ? 'size-3.5 fill-destructive text-destructive'
                    : 'size-3.5'
                }
              />
            </Button>
          ) : null}
        </span>
      </CardFooter>
    </Card>
  )
}
