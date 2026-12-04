import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Heart,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  Send,
  Store,
  Trash2,
  X,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import {
  formatPrice,
  pbFileUrl,
  timeAgo,
  userAvatarUrl,
  userDisplayName,
  ITEM_STATUS_LABELS,
} from '@/lib/pb'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import {
  useCreateItemComment,
  useCreateOrder,
  useDeleteItemComment,
  useItem,
  useItemComments,
  useMyFavoriteIds,
  useOpenOrder,
  useToggleFavorite,
  useTrackView,
  useUpdateItemStatus,
} from '@/features/market/api'

export function ItemDetail({ id }: { id: string }) {
  const navigate = useNavigate()
  const { auth } = useAuthStore()
  const { data: item, isLoading, isError } = useItem(id)
  const { data: favoriteIds } = useMyFavoriteIds()
  const toggleFavorite = useToggleFavorite()
  const { mutate: trackView } = useTrackView(id)
  const updateItemStatus = useUpdateItemStatus()
  const createOrder = useCreateOrder()
  const itemVisible = !!item && !item.moderationHidden
  const commentsQuery = useItemComments(id, itemVisible)
  const createComment = useCreateItemComment(id)
  const deleteComment = useDeleteItemComment(id)
  const isMine = auth.user?.id === item?.seller
  const restricted = auth.user?.marketRestricted === true
  const buyable =
    item?.status === 'on_sale' &&
    !item.moderationHidden &&
    !isMine &&
    !restricted &&
    !auth.user?.isAdmin
  const openOrder = useOpenOrder(id, buyable)

  const [activeImage, setActiveImage] = useState(0)
  const [orderOpen, setOrderOpen] = useState(false)
  const [orderMessage, setOrderMessage] =
    useState('你好，我想要这件商品，方便面交吗？')
  const [commentText, setCommentText] = useState('')

  // 浏览量 +1（每个商品只记一次）
  const viewedRef = useRef(false)
  useEffect(() => {
    if (itemVisible && !viewedRef.current) {
      viewedRef.current = true
      trackView()
    }
  }, [itemVisible, trackView])

  if (isLoading) {
    return (
      <>
        <Header>
          <Skeleton className='h-8 w-40' />
        </Header>
        <Main>
          <div className='grid gap-6 lg:grid-cols-[3fr_2fr]'>
            <Skeleton className='aspect-[4/3] rounded-xl' />
            <div className='grid gap-4'>
              <Skeleton className='h-10 w-3/4' />
              <Skeleton className='h-8 w-1/3' />
              <Skeleton className='h-24' />
            </div>
          </div>
        </Main>
      </>
    )
  }

  if (isError || !item) {
    return (
      <Main className='flex flex-col items-center justify-center gap-3 py-24'>
        <Package className='size-12 text-muted-foreground' />
        <p className='text-lg font-medium'>商品不存在或暂不可见</p>
        <Button variant='outline' onClick={() => navigate({ to: '/' })}>
          返回市场
        </Button>
      </Main>
    )
  }

  const seller = item.sellerProfile
  const images = item.images ?? []
  const currentUrl =
    images.length > 0 ? pbFileUrl(item, images[activeImage]) : undefined
  const favorited = favoriteIds?.has(item.id) ?? false
  const comments = commentsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const commentCount = commentsQuery.data?.pages[0]?.totalItems

  function handleOrderSubmit() {
    createOrder.mutate(
      { item: item!, message: orderMessage },
      { onSuccess: () => setOrderOpen(false) }
    )
  }

  return (
    <>
      <Header>
        <Button
          variant='ghost'
          size='sm'
          className='-ms-2'
          onClick={() => {
            if (window.history.length > 1) window.history.back()
            else navigate({ to: '/' })
          }}
        >
          <ArrowLeft /> 返回
        </Button>
      </Header>

      <Main>
        <div className='grid gap-6 lg:grid-cols-[3fr_2fr]'>
          {/* 图片区 */}
          <div className='grid gap-3'>
            <div className='relative aspect-[4/3] overflow-hidden rounded-xl bg-muted'>
              {currentUrl ? (
                <img
                  src={currentUrl}
                  alt={item.title}
                  className='size-full object-contain'
                />
              ) : (
                <div className='flex size-full items-center justify-center text-muted-foreground'>
                  <Store className='size-16' />
                </div>
              )}
              {(item.moderationHidden || item.status !== 'on_sale') && (
                <Badge variant='destructive' className='absolute top-3 left-3'>
                  {item.moderationHidden
                    ? '管理员已隐藏'
                    : ITEM_STATUS_LABELS[item.status]}
                </Badge>
              )}
            </div>
            {images.length > 1 && (
              <div className='flex gap-2 overflow-x-auto pb-1'>
                {images.map((img, i) => (
                  <button
                    key={img}
                    onClick={() => setActiveImage(i)}
                    className={
                      'size-16 shrink-0 overflow-hidden rounded-md border-2 ' +
                      (i === activeImage
                        ? 'border-primary'
                        : 'border-transparent opacity-70 hover:opacity-100')
                    }
                  >
                    <img
                      src={pbFileUrl(item, img, { thumb: '150x150' })}
                      alt={`图片 ${i + 1}`}
                      className='size-full object-cover'
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 信息区 */}
          <div className='grid content-start gap-4'>
            <div className='grid gap-2'>
              <h1 className='text-xl leading-snug font-semibold'>
                {item.title}
              </h1>
              <div className='flex items-baseline gap-3'>
                <span className='text-3xl font-bold text-primary'>
                  {formatPrice(item.price)}
                </span>
                {item.originalPrice ? (
                  <span className='text-sm text-muted-foreground line-through'>
                    原价 {formatPrice(item.originalPrice)}
                  </span>
                ) : null}
              </div>
              <div className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
                <Badge variant='secondary'>{item.condition}</Badge>
                {item.expand?.category && (
                  <Link
                    to='/'
                    search={{ cat: item.expand.category.id }}
                    className='text-xs underline-offset-2 hover:text-primary hover:underline'
                  >
                    {item.expand.category.name}
                  </Link>
                )}
                {(item.campus || seller?.campus) && (
                  <Badge variant='outline' className='font-normal'>
                    {item.campus || seller?.campus}
                  </Badge>
                )}
                {item.location && (
                  <span className='flex items-center gap-0.5'>
                    <MapPin className='size-3.5' />
                    {item.location}
                  </span>
                )}
                <span className='flex items-center gap-0.5'>
                  <Eye className='size-3.5' />
                  {item.views ?? 0} 次浏览
                </span>
                <span>发布于 {timeAgo(item.created)}</span>
              </div>
            </div>

            <Separator />

            <Card className='gap-3'>
              <CardHeader className='pb-0'>
                <CardTitle className='text-sm text-muted-foreground'>
                  商品描述
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className='text-sm leading-relaxed whitespace-pre-wrap'>
                  {item.description}
                </p>
              </CardContent>
            </Card>

            {/* 卖家卡片 */}
            <Card className='gap-3'>
              <CardContent className='grid gap-3 pt-0'>
                <div className='flex items-center gap-3'>
                  <Avatar className='size-11'>
                    {userAvatarUrl(seller) ? (
                      <AvatarImage
                        src={userAvatarUrl(seller)}
                        alt={userDisplayName(seller)}
                      />
                    ) : null}
                    <AvatarFallback>
                      {userDisplayName(seller).slice(0, 1)}
                    </AvatarFallback>
                  </Avatar>
                  <div className='grid flex-1 text-sm leading-tight'>
                    <span className='font-medium'>
                      {isMine ? '我' : userDisplayName(seller)}
                    </span>
                    <span className='text-xs text-muted-foreground'>
                      {seller?.campus ?? '未知校区'} · {timeAgo(item.created)}
                      发布
                    </span>
                  </div>
                </div>
                {seller?.bio && (
                  <p className='text-xs text-muted-foreground'>{seller.bio}</p>
                )}
              </CardContent>
            </Card>

            {/* 操作区 */}
            <div className='grid grid-cols-[1fr_auto] gap-2'>
              {isMine ? (
                <>
                  <Button
                    onClick={() =>
                      navigate({
                        to: '/items/$id/edit',
                        params: { id: item.id },
                      })
                    }
                  >
                    <Pencil /> 编辑商品
                  </Button>
                  <Button
                    variant='outline'
                    disabled={
                      item.status === 'reserved' || updateItemStatus.isPending
                    }
                    onClick={() =>
                      updateItemStatus.mutate({
                        id: item.id,
                        status:
                          item.status === 'on_sale' ? 'off_shelf' : 'on_sale',
                      })
                    }
                  >
                    {item.status === 'reserved'
                      ? '请在我的交易处理'
                      : item.status === 'on_sale'
                        ? '下架'
                        : '恢复在售'}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    disabled={
                      !buyable || openOrder.isPending || openOrder.data === true
                    }
                    onClick={() => setOrderOpen(true)}
                  >
                    <MessageCircle />
                    {openOrder.data
                      ? '已发起购买意向'
                      : restricted
                        ? '账号受限，暂不可购买'
                        : buyable
                          ? '我想要 · 发起意向'
                          : '暂不可购买'}
                  </Button>
                  <Button
                    variant='outline'
                    disabled={!favoriteIds || toggleFavorite.isPending}
                    onClick={() =>
                      toggleFavorite.mutate({
                        itemId: item.id,
                        favorited,
                      })
                    }
                    aria-label={favorited ? '取消收藏' : '收藏'}
                    aria-pressed={favorited}
                  >
                    <Heart
                      className={
                        favorited
                          ? 'fill-destructive text-destructive'
                          : undefined
                      }
                    />
                  </Button>
                </>
              )}
            </div>
            {!isMine && item.status === 'reserved' && (
              <p className='text-xs text-muted-foreground'>
                该商品已有买家发起意向，可以收藏等候，若交易取消会重新上架
              </p>
            )}
          </div>
        </div>

        {/* 公开咨询留言区 */}
        {!item.moderationHidden && (
          <Card className='mt-6 gap-4'>
            <CardHeader className='pb-0'>
              <CardTitle className='text-base'>
                商品咨询与留言
                {commentCount !== undefined && ` (${commentCount})`}
              </CardTitle>
            </CardHeader>
            <CardContent className='grid gap-4'>
              {!auth.user?.isAdmin && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const trimmed = commentText.trim()
                    if (!trimmed || restricted || createComment.isPending)
                      return
                    createComment.mutate(trimmed, {
                      onSuccess: () => setCommentText(''),
                    })
                  }}
                  className='flex flex-col gap-2 sm:flex-row'
                >
                  <Textarea
                    aria-label='商品留言'
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={
                      restricted
                        ? '账号交易受限中，暂不可发表留言'
                        : '问问卖家成色细节、面交时间或校内自提地点…'
                    }
                    disabled={restricted || createComment.isPending}
                    rows={2}
                    maxLength={300}
                    className='min-h-16 flex-1 resize-none'
                  />
                  <Button
                    type='submit'
                    className='sm:self-end'
                    disabled={
                      restricted ||
                      createComment.isPending ||
                      !commentText.trim()
                    }
                  >
                    <Send /> 发送留言
                  </Button>
                </form>
              )}

              {commentsQuery.isLoading ? (
                <div className='grid gap-2'>
                  <Skeleton className='h-14' />
                  <Skeleton className='h-14' />
                </div>
              ) : commentsQuery.isError && !commentsQuery.data ? (
                <div className='grid justify-items-center gap-2 py-4'>
                  <p role='status' className='text-sm text-muted-foreground'>
                    留言加载失败
                  </p>
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() => commentsQuery.refetch()}
                  >
                    重试
                  </Button>
                </div>
              ) : comments.length === 0 ? (
                <p className='py-4 text-center text-sm text-muted-foreground'>
                  暂无留言，有疑问可以先在这里问问卖家
                </p>
              ) : (
                <ul className='divide-y'>
                  {comments.map((comment) => {
                    const profile = comment.userProfile
                    const isSellerComment = comment.user === item.seller
                    const canDelete = auth.user?.id === comment.user || isMine
                    return (
                      <li
                        key={comment.id}
                        className='flex items-start gap-3 py-3 first:pt-0 last:pb-0'
                      >
                        <Avatar className='size-8 shrink-0'>
                          {userAvatarUrl(profile) ? (
                            <AvatarImage
                              src={userAvatarUrl(profile)}
                              alt={userDisplayName(profile)}
                            />
                          ) : null}
                          <AvatarFallback className='text-xs'>
                            {userDisplayName(profile).slice(0, 1)}
                          </AvatarFallback>
                        </Avatar>
                        <div className='min-w-0 flex-1 space-y-1'>
                          <div className='flex flex-wrap items-center gap-1.5 text-xs'>
                            <span className='font-medium'>
                              {userDisplayName(profile)}
                            </span>
                            {isSellerComment && (
                              <Badge
                                variant='secondary'
                                className='px-1.5 py-0 text-[10px]'
                              >
                                卖家
                              </Badge>
                            )}
                            {profile?.campus && (
                              <span className='text-muted-foreground'>
                                {profile.campus}
                              </span>
                            )}
                            <span className='text-muted-foreground'>
                              · {timeAgo(comment.created)}
                            </span>
                          </div>
                          <p className='text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap'>
                            {comment.content}
                          </p>
                        </div>
                        {canDelete && (
                          <Button
                            type='button'
                            variant='ghost'
                            size='icon'
                            className='size-7 shrink-0 text-muted-foreground hover:text-destructive'
                            aria-label='删除留言'
                            disabled={deleteComment.isPending}
                            onClick={() => deleteComment.mutate(comment.id)}
                          >
                            <Trash2 className='size-3.5' />
                          </Button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
              {commentsQuery.hasNextPage && (
                <div className='grid justify-items-center gap-2'>
                  {commentsQuery.isFetchNextPageError && (
                    <p role='status' className='text-sm text-muted-foreground'>
                      更早的留言加载失败
                    </p>
                  )}
                  <Button
                    variant='outline'
                    size='sm'
                    disabled={commentsQuery.isFetching}
                    onClick={() => commentsQuery.fetchNextPage()}
                  >
                    {commentsQuery.isFetchingNextPage
                      ? '加载中…'
                      : commentsQuery.isFetchNextPageError
                        ? '重试'
                        : '加载更早的留言'}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </Main>

      {/* 下单意向弹窗 */}
      <Dialog open={orderOpen} onOpenChange={setOrderOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>向卖家发起购买意向</DialogTitle>
            <DialogDescription>
              发起意向后，可以在「我的交易」查看卖家联系方式及状态。
            </DialogDescription>
          </DialogHeader>
          <div className='grid gap-3'>
            <div className='flex items-center gap-3 rounded-lg border p-3'>
              {images[0] ? (
                <img
                  src={pbFileUrl(item, images[0], { thumb: '150x150' })}
                  alt={item.title}
                  className='size-12 rounded-md object-cover'
                />
              ) : null}
              <div className='grid flex-1 text-sm leading-tight'>
                <span className='line-clamp-1 font-medium'>{item.title}</span>
                <span className='font-semibold text-primary'>
                  {formatPrice(item.price)}
                </span>
              </div>
            </div>
            <Textarea
              value={orderMessage}
              onChange={(e) => setOrderMessage(e.target.value)}
              placeholder='给卖家留言（面交时间地点等）'
              rows={3}
              maxLength={200}
            />
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setOrderOpen(false)}
              disabled={createOrder.isPending}
            >
              <X /> 取消
            </Button>
            <Button
              onClick={handleOrderSubmit}
              disabled={createOrder.isPending || openOrder.data === true}
            >
              <CheckCircle2 /> 发送意向
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
