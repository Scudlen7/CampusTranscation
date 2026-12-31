import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Heart,
  Link2,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  ShieldCheck,
} from 'lucide-react'
import { ClientResponseError } from 'pocketbase'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import {
  formatPrice,
  meetingPlace,
  timeAgo,
  userAvatarUrl,
  userDisplayName,
  ITEM_STATUS_LABELS,
  type ExpandItemSeller,
} from '@/lib/pb'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '@/components/empty-state'
import { Main } from '@/components/layout/main'
import { LoadError } from '@/components/load-error'
import { ReportButton } from '@/components/report-button'
import {
  useCreateOrder,
  useItem,
  useMarketItems,
  useMyFavoriteIds,
  useOpenOrder,
  useToggleFavorite,
  useTrackView,
  useUpdateItemStatus,
} from '@/features/market/api'
import { ItemCard } from '@/features/market/components/item-card'
import { ItemSummary } from '@/features/my/item-summary'
import { ItemComments } from './item-comments'
import { ItemGallery } from './item-gallery'

export function ItemDetail({ id }: { id: string }) {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.auth.user)
  const { data: item, isLoading, error, refetch } = useItem(id)
  const {
    data: favorites,
    isError: favoritesError,
    refetch: retryFavorites,
  } = useMyFavoriteIds()
  const toggleFavorite = useToggleFavorite()
  const { mutate: trackView } = useTrackView(id)
  const updateItemStatus = useUpdateItemStatus()
  const createOrder = useCreateOrder()
  const visible = !!item && !item.moderationHidden
  const mine = user?.id === item?.seller
  const customer = !!user && !mine && !user.isAdmin
  const buyable =
    visible && item.status === 'on_sale' && customer && !user?.marketRestricted
  const openOrder = useOpenOrder(id, customer && !!item)
  const [orderOpen, setOrderOpen] = useState(false)
  const [message, setMessage] = useState('')
  const viewed = useRef(false)

  useEffect(() => {
    if (visible && !viewed.current) {
      viewed.current = true
      trackView()
    }
  }, [visible, trackView])

  async function share() {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname)
      toast.success('已复制商品链接')
    } catch {
      toast.error('无法自动复制，请复制浏览器地址栏中的链接。')
    }
  }

  if (isLoading)
    return (
      <Main>
        <div className='grid gap-8 md:grid-cols-2'>
          <Skeleton className='aspect-square rounded-2xl' />
          <div className='grid content-start gap-5'>
            <Skeleton className='h-10 w-3/4' />
            <Skeleton className='h-8 w-1/3' />
            <Skeleton className='h-36' />
          </div>
        </div>
      </Main>
    )

  if (!item || (error instanceof ClientResponseError && error.status === 404))
    return (
      <Main>
        {error instanceof ClientResponseError && error.status === 404 ? (
          <EmptyState icon={Package} title='商品不存在或暂不可见'>
            <Button onClick={() => navigate({ to: '/' })}>返回集市</Button>
          </EmptyState>
        ) : (
          <LoadError title='商品加载失败' onRetry={() => refetch()} />
        )}
      </Main>
    )

  const seller = item.sellerProfile
  const saved = toggleFavorite.isPending
    ? !toggleFavorite.variables.favoriteId
    : favorites?.has(id)
  const category = item.expand?.category
  const campus = item.campus || seller?.campus
  const tradeLink = () =>
    navigate({
      to: '/my/orders',
      search: {
        tab: mine ? 'sold' : 'bought',
        order: openOrder.data || undefined,
      },
    })
  const disabledReason = user?.marketRestricted
    ? '账号受限，暂不可购买'
    : item.moderationHidden
      ? '商品已隐藏'
      : ITEM_STATUS_LABELS[item.status]
  return (
    <Main pageTitle={item.title} className='max-w-6xl pt-2 md:pt-4'>
      <div className='mb-2 flex items-center justify-between sm:mb-4'>
        <Button
          variant='ghost'
          size='sm'
          className='-ms-2'
          onClick={() => {
            if (window.history.state?.__TSR_index > 0) window.history.back()
            else navigate({ to: '/' })
          }}
        >
          <ArrowLeft />
          返回
        </Button>
        <div className='flex items-center gap-1'>
          {customer && visible && (
            <ReportButton kind='items' target={item.id} />
          )}
          <Button variant='ghost' size='sm' onClick={share}>
            <Link2 />
            复制链接
          </Button>
        </div>
      </div>
      <div className='grid items-start gap-5 md:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] md:gap-8 lg:gap-14'>
        <ItemGallery item={item} />
        <div className='grid min-w-0 gap-4 sm:gap-5'>
          <div className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
            <Badge variant='secondary' className='text-sm font-medium'>
              {item.condition}
            </Badge>
            {category && (
              <Link
                className='hover:text-primary hover:underline'
                to='/'
                search={{ cat: category.id }}
              >
                {category.name}
              </Link>
            )}
            {(item.moderationHidden || item.status !== 'on_sale') && (
              <Badge variant='outline'>
                {item.moderationHidden
                  ? '管理员已隐藏'
                  : ITEM_STATUS_LABELS[item.status]}
              </Badge>
            )}
            <span className='ms-auto flex items-center gap-1 text-xs'>
              <Eye className='size-4' />
              {item.views ?? 0} 次浏览
            </span>
          </div>
          <h1 className='text-2xl leading-snug font-bold tracking-tight lg:text-3xl'>
            {item.title}
          </h1>
          <div className='flex flex-wrap items-baseline gap-3'>
            <span className='text-3xl font-bold tracking-tight text-price tabular-nums sm:text-4xl'>
              {formatPrice(item.price)}
            </span>
            {item.originalPrice > item.price && (
              <del className='text-sm text-muted-foreground'>
                原价 {formatPrice(item.originalPrice)}
              </del>
            )}
          </div>
          <p className='flex items-start gap-2 text-sm leading-6'>
            <MapPin className='mt-0.5 size-5 shrink-0 text-primary' />
            <span>
              {meetingPlace(campus, item.location) || '面交地点待商量'}
            </span>
          </p>
          {mine ? (
            <div className='flex flex-wrap gap-3'>
              <Button asChild className='flex-1'>
                <Link to='/items/$id/edit' params={{ id }}>
                  <Pencil />
                  编辑商品
                </Link>
              </Button>
              {item.status === 'reserved' ? (
                <Button variant='outline' onClick={tradeLink}>
                  查看交易
                </Button>
              ) : (
                !item.moderationHidden && (
                  <Button
                    variant='outline'
                    disabled={updateItemStatus.isPending}
                    onClick={() =>
                      updateItemStatus.mutate({
                        id,
                        status:
                          item.status === 'on_sale' ? 'off_shelf' : 'on_sale',
                      })
                    }
                  >
                    {item.status === 'on_sale' ? '下架' : '重新上架'}
                  </Button>
                )
              )}
            </div>
          ) : (
            !user?.isAdmin && (
              <>
                <div className='flex gap-3'>
                  <Button
                    className='min-h-12 flex-1 rounded-xl text-base'
                    disabled={
                      !openOrder.data && (!buyable || openOrder.isPending)
                    }
                    onClick={() =>
                      openOrder.data
                        ? tradeLink()
                        : openOrder.isError
                          ? openOrder.refetch()
                          : setOrderOpen(true)
                    }
                  >
                    <MessageCircle />
                    {openOrder.data
                      ? '查看我的交易'
                      : !buyable
                        ? disabledReason
                        : openOrder.isError
                          ? '重试查询交易'
                          : '我想要'}
                  </Button>
                  <Button
                    variant='outline'
                    className='min-h-12 rounded-xl sm:px-6'
                    disabled={
                      (!favorites && !favoritesError) ||
                      toggleFavorite.isPending
                    }
                    onClick={() =>
                      favoritesError
                        ? retryFavorites()
                        : toggleFavorite.mutate({
                            itemId: id,
                            favoriteId: favorites?.get(id),
                          })
                    }
                    aria-label={saved ? '取消收藏' : '收藏'}
                    aria-pressed={!!saved}
                  >
                    <Heart
                      className={
                        saved
                          ? 'fill-[#ba2d43] text-[#ba2d43] dark:fill-[#ff93a1] dark:text-[#ff93a1]'
                          : undefined
                      }
                    />
                    {favoritesError ? '重新加载' : saved ? '已收藏' : '收藏'}
                  </Button>
                </div>
                {item.status === 'reserved' && !openOrder.data && (
                  <p className='text-sm text-muted-foreground'>
                    这件商品已被预订。如果交易取消，它会重新上架。
                  </p>
                )}
                {buyable && (
                  <p className='-mt-1 flex items-start gap-2 text-sm leading-5 text-muted-foreground'>
                    <ShieldCheck className='size-4.5 shrink-0 text-primary' />
                    无需线上付款，请当面验货后再交易。
                  </p>
                )}
              </>
            )
          )}
          <section className='grid gap-2 border-t pt-5'>
            <h2 className='font-semibold'>商品描述</h2>
            <p className='text-[15px] leading-7 whitespace-pre-wrap'>
              {item.description}
            </p>
          </section>
          <section className='flex min-w-0 items-start gap-3 border-t pt-5'>
            <Avatar className='size-11'>
              {userAvatarUrl(seller) && (
                <AvatarImage src={userAvatarUrl(seller)} alt='' />
              )}
              <AvatarFallback className='bg-secondary font-semibold text-primary'>
                {userDisplayName(seller).slice(0, 1)}
              </AvatarFallback>
            </Avatar>
            <div className='min-w-0 text-sm leading-6'>
              <p className='font-semibold'>
                {mine ? '我发布的' : userDisplayName(seller)}
              </p>
              <p className='text-xs text-muted-foreground'>
                {[seller?.campus, timeAgo(item.created) + '发布']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {seller?.bio && (
                <p className='mt-2 text-muted-foreground'>{seller.bio}</p>
              )}
            </div>
          </section>
        </div>
      </div>
      {visible && <ItemComments id={id} seller={item.seller} />}
      {visible && item.category && (
        <SimilarItems item={item} favorites={favorites} />
      )}
      <Dialog
        open={orderOpen}
        onOpenChange={(open) => {
          if (!createOrder.isPending) setOrderOpen(open)
        }}
      >
        <DialogContent className='max-h-[90dvh] overflow-y-auto rounded-2xl bg-card sm:max-w-md'>
          <DialogHeader className='text-start'>
            <DialogTitle>向卖家发起购买意向</DialogTitle>
            <DialogDescription className='leading-6'>
              卖家接受后，双方才能在「我的交易」里私聊并查看联系方式。
            </DialogDescription>
          </DialogHeader>
          {orderOpen && <ItemSummary item={item} price={item.price} />}
          <label className='grid gap-2 text-sm font-medium'>
            给卖家留言（选填）
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder='比如，今晚六点可以在图书馆门口面交吗？'
              maxLength={200}
              className='min-h-24 resize-none font-normal'
            />
          </label>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setOrderOpen(false)}
              disabled={createOrder.isPending}
            >
              取消
            </Button>
            <Button
              disabled={createOrder.isPending || !!openOrder.data || !buyable}
              onClick={() => {
                createOrder.mutate(
                  { item, message: message.trim() },
                  {
                    onSuccess: (order) => {
                      setOrderOpen(false)
                      navigate({
                        to: '/my/orders',
                        search: { tab: 'bought', order: order.id },
                      })
                    },
                  }
                )
              }}
            >
              <CheckCircle2 />
              发送意向
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Main>
  )
}

function SimilarItems({
  item,
  favorites,
}: {
  item: ExpandItemSeller
  favorites?: Map<string, string>
}) {
  const { data } = useMarketItems({ cat: item.category }, 5)
  const items = data?.items.filter((other) => other.id !== item.id).slice(0, 4)
  if (!items?.length) return null
  return (
    <section className='mt-8 border-t pt-6'>
      <div className='mb-5 flex items-center justify-between gap-2'>
        <h2 className='text-xl font-bold'>同类闲置</h2>
        <Link
          to='/'
          search={{ cat: item.category }}
          className='flex items-center gap-1 text-sm font-medium text-primary hover:underline'
        >
          查看全部
          <ArrowRight className='size-4' />
        </Link>
      </div>
      <div className='item-grid'>
        {items.map((other) => (
          <ItemCard
            key={other.id}
            item={other}
            favoriteId={favorites?.get(other.id)}
            disabled={!favorites}
          />
        ))}
      </div>
    </section>
  )
}
