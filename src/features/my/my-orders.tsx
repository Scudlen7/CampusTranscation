import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Check,
  CheckCircle2,
  Handshake,
  Package,
  ShoppingCart,
  UserRound,
  X,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import {
  formatPrice,
  pbFileUrl,
  timeAgo,
  userDisplayName,
  ORDER_STATUS_LABELS,
  type ExpandOrderRelations,
} from '@/lib/pb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { LoadError } from '@/components/load-error'
import { useMyOrders, useUpdateOrderStatus } from '@/features/market/api'

const STATUS_VARIANT: Record<
  string,
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  pending: 'secondary',
  accepted: 'default',
  completed: 'outline',
  cancelled: 'destructive',
}

type OrderTab = 'bought' | 'sold'

export function MyOrders({
  tab,
  onTabChange,
}: {
  tab: OrderTab
  onTabChange: (tab: OrderTab) => void
}) {
  const { auth } = useAuthStore()
  const { data, isLoading, isError, refetch } = useMyOrders()
  const updateStatus = useUpdateOrderStatus()
  const [cancelTarget, setCancelTarget] = useState<ExpandOrderRelations | null>(
    null
  )

  const myId = auth.user?.id

  const orders = useMemo(() => {
    const all = data?.items ?? []
    return all.filter((o) =>
      tab === 'bought' ? o.buyer === myId : o.seller === myId
    )
  }, [data, tab, myId])

  return (
    <>
      <Header fixed>
        <span className='text-sm font-medium'>我的交易</span>
      </Header>

      <Main>
        <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
          <div>
            <h1 className='text-lg font-semibold'>我的交易</h1>
            <p className='text-sm text-muted-foreground'>
              买卖双方的意向单都在这里管理
            </p>
          </div>
          <Tabs
            value={tab}
            onValueChange={(v) => onTabChange(v === 'sold' ? 'sold' : 'bought')}
          >
            <TabsList>
              <TabsTrigger value='bought'>
                <ShoppingCart className='size-4' /> 我买到的
              </TabsTrigger>
              <TabsTrigger value='sold'>
                <Package className='size-4' /> 我卖出的
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {isLoading ? (
          <div className='grid gap-3'>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className='h-32 rounded-xl' />
            ))}
          </div>
        ) : isError && !data ? (
          <LoadError title='交易记录加载失败' onRetry={() => refetch()} />
        ) : orders.length === 0 ? (
          <Card className='border-dashed'>
            <CardHeader className='items-center text-center'>
              <ShoppingCart className='mx-auto mb-2 size-10 text-muted-foreground' />
              <CardTitle className='text-base'>
                {tab === 'bought' ? '还没有买入记录' : '还没有卖出记录'}
              </CardTitle>
              <CardDescription>
                {tab === 'bought'
                  ? '在市场看中喜欢的商品，发起购买意向吧'
                  : '发布商品后，同学的购买意向会出现在这里'}
              </CardDescription>
            </CardHeader>
            {tab === 'bought' && (
              <CardContent className='flex justify-center'>
                <Button variant='outline' asChild>
                  <Link to='/'>去逛市场</Link>
                </Button>
              </CardContent>
            )}
          </Card>
        ) : (
          <div className='grid gap-3'>
            {orders.map((order) => {
              const item = order.expand?.item
              const isBuyer = order.buyer === myId
              const counterpart = isBuyer
                ? order.sellerProfile
                : order.buyerProfile
              return (
                <Card key={order.id} className='gap-3'>
                  <CardContent className='grid gap-3 py-0'>
                    <div className='flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
                      <Badge variant={STATUS_VARIANT[order.status]}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </Badge>
                      <span>{timeAgo(order.created)}</span>
                      <span className='ms-auto flex items-center gap-1'>
                        <UserRound className='size-3.5' />
                        {isBuyer ? '卖家' : '买家'}：
                        {counterpart?.id === myId
                          ? '我'
                          : userDisplayName(counterpart)}
                        {order.status !== 'cancelled' && counterpart?.phone
                          ? ` · ${counterpart.phone}`
                          : ''}
                        {order.status !== 'cancelled' && counterpart?.wechat
                          ? ` · 微信 ${counterpart.wechat}`
                          : ''}
                      </span>
                    </div>

                    <div className='flex flex-wrap items-center gap-3'>
                      {item?.images?.[0] ? (
                        <Link to='/items/$id' params={{ id: order.item }}>
                          <img
                            src={pbFileUrl(item, item.images[0], {
                              thumb: '150x150',
                            })}
                            alt={item.title}
                            className='size-14 rounded-md object-cover'
                          />
                        </Link>
                      ) : null}
                      <div className='grid min-w-0 flex-1 gap-1'>
                        <Link
                          to='/items/$id'
                          params={{ id: order.item }}
                          className='line-clamp-1 text-sm font-medium hover:text-primary'
                        >
                          {item?.title ?? '商品已被删除'}
                        </Link>
                        <span className='text-sm font-bold text-primary'>
                          {formatPrice(order.price)}
                        </span>
                      </div>

                      {/* 状态流转操作 */}
                      <div className='ms-auto flex flex-wrap gap-2'>
                        {isBuyer && order.status === 'pending' && (
                          <Button
                            size='sm'
                            variant='outline'
                            onClick={() => setCancelTarget(order)}
                          >
                            <X /> 取消意向
                          </Button>
                        )}
                        {!isBuyer && order.status === 'pending' && (
                          <>
                            <Button
                              size='sm'
                              disabled={
                                updateStatus.isPending || item?.moderationHidden
                              }
                              onClick={() =>
                                updateStatus.mutate({
                                  order,
                                  status: 'accepted',
                                })
                              }
                            >
                              <Check /> 接受
                            </Button>
                            <Button
                              size='sm'
                              variant='outline'
                              disabled={updateStatus.isPending}
                              onClick={() =>
                                updateStatus.mutate({
                                  order,
                                  status: 'cancelled',
                                })
                              }
                            >
                              <X /> 拒绝
                            </Button>
                          </>
                        )}
                        {order.status === 'accepted' && (
                          <Button
                            size='sm'
                            disabled={updateStatus.isPending}
                            onClick={() =>
                              updateStatus.mutate({
                                order,
                                status: 'completed',
                              })
                            }
                          >
                            <CheckCircle2 /> 确认完成交易
                          </Button>
                        )}
                        {order.status === 'accepted' && (
                          <Button
                            size='sm'
                            variant='outline'
                            disabled={updateStatus.isPending}
                            onClick={() =>
                              updateStatus.mutate({
                                order,
                                status: 'cancelled',
                              })
                            }
                          >
                            <X /> 取消交易
                          </Button>
                        )}
                        {order.status === 'completed' && (
                          <span className='flex items-center gap-1 text-xs text-muted-foreground'>
                            <Handshake className='size-3.5' /> 交易完成
                          </span>
                        )}
                        {order.status === 'cancelled' && (
                          <span className='text-xs text-muted-foreground'>
                            已取消（联系方式已隐藏）
                          </span>
                        )}
                      </div>
                    </div>

                    {order.message && (
                      <p className='rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground'>
                        {isBuyer ? '我' : userDisplayName(order.buyerProfile)}：
                        {order.message}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </Main>

      <ConfirmDialog
        open={!!cancelTarget}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title='取消购买意向'
        desc='确定要撤回这笔购买意向吗？'
        confirmText='取消意向'
        destructive
        handleConfirm={() => {
          if (cancelTarget)
            updateStatus.mutate({
              order: cancelTarget,
              status: 'cancelled',
            })
          setCancelTarget(null)
        }}
      />
    </>
  )
}
