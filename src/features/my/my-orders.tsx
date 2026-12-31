import { useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import {
  ArrowLeft,
  MessageCircle,
  Package,
  Phone,
  ShoppingBag,
} from 'lucide-react'
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  meetingPlace,
  timeAgo,
  userDisplayName,
  type ExpandOrderRelations,
  type OrderStatus,
} from '@/lib/pb'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { Main } from '@/components/layout/main'
import { ListPager } from '@/components/list-pager'
import { LoadError } from '@/components/load-error'
import { useMyOrders, useUpdateOrderStatus } from '@/features/market/api'
import { ItemSummary } from './item-summary'
import { TradeChat } from './trade-chat'

type Change = {
  order: ExpandOrderRelations
  status: Exclude<OrderStatus, 'pending'>
  label: string
}

export function MyOrders() {
  const navigate = useNavigate({ from: '/my/orders' })
  const {
    tab = 'bought',
    page = 1,
    status,
    order: orderId,
  } = useSearch({ from: '/_authenticated/my/orders' })
  const buyer = tab === 'bought'
  const { data, isLoading, isError, refetch } = useMyOrders(
    tab,
    page,
    status,
    orderId
  )
  const update = useUpdateOrderStatus()
  const [change, setChange] = useState<Change>()
  const [chatId, setChatId] = useState<string>()
  const chat = data?.items.find((o) => o.id === chatId)
  const filtered = !!(status || orderId || page > 1)
  const descriptions = {
    accepted:
      '接受后，商品将为这位买家预留。双方可以站内私聊，并查看彼此填写的电话和微信。',
    completed:
      '请先确认已当面验货、付款并交接。完成后商品将标记为已售，其他待处理意向会自动结束，此操作无法撤销。',
    cancelled:
      change?.order.status === 'accepted'
        ? '取消后商品恢复在售，双方将无法继续发消息或查看联系方式。'
        : '这笔购买意向将结束，对方会收到提醒。',
  }
  return (
    <Main pageTitle='我的交易' className='max-w-5xl'>
      <div className='mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-7'>
        <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>
          我的交易
        </h1>
        <Button variant='outline' asChild>
          <Link to='/my/items'>
            <Package />
            我的发布
          </Link>
        </Button>
      </div>
      <div className='mb-5 flex flex-wrap items-center justify-between gap-2'>
        <nav
          aria-label='交易方向'
          className='flex gap-1 rounded-full border bg-card p-1'
        >
          {(['bought', 'sold'] as const).map((key) => (
            <Link
              key={key}
              to='/my/orders'
              search={{ tab: key }}
              aria-current={tab === key ? 'page' : undefined}
              className={cn(
                'rounded-full px-3 py-2 text-sm font-semibold sm:px-6',
                tab === key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {key === 'bought' ? '我买的' : '我卖的'}
            </Link>
          ))}
        </nav>
        {orderId ? (
          <Button variant='ghost' size='sm' asChild>
            <Link to='/my/orders' search={{ tab }}>
              <ArrowLeft />
              全部交易
            </Link>
          </Button>
        ) : (
          <Select
            value={status ?? 'all'}
            onValueChange={(v) =>
              navigate({
                search: { tab, status: ORDER_STATUSES.find((s) => s === v) },
                replace: true,
                resetScroll: false,
              })
            }
          >
            <SelectTrigger className='h-10 bg-card' aria-label='交易状态'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align='end'>
              <SelectItem value='all'>全部状态</SelectItem>
              {ORDER_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {ORDER_STATUS_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      {isLoading ? (
        <div className='grid gap-4'>
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className='h-44 rounded-2xl' />
          ))}
        </div>
      ) : isError && !data ? (
        <LoadError title='交易记录加载失败' onRetry={() => refetch()} />
      ) : !data?.items.length ? (
        <EmptyState
          icon={buyer ? ShoppingBag : Package}
          title={
            filtered
              ? '暂无符合条件的交易'
              : buyer
                ? '还没有购买意向'
                : '还没有收到购买意向'
          }
          description={
            filtered
              ? undefined
              : buyer
                ? '在商品详情页点「我想要」，就能向卖家发送意向。'
                : '发布闲置后，同学发来的意向会出现在这里。'
          }
        >
          {filtered ? (
            <Button asChild>
              <Link to='/my/orders' search={{ tab }}>
                查看全部交易
              </Link>
            </Button>
          ) : (
            <Button asChild>
              <Link to={buyer ? '/' : '/items/new'}>
                {buyer ? '去逛集市' : '发布闲置'}
              </Link>
            </Button>
          )}
        </EmptyState>
      ) : (
        <div className='grid gap-4'>
          {data.items.map((order) => {
            const item = order.expand?.item
            const other = buyer ? order.sellerProfile : order.buyerProfile
            const pending = order.status === 'pending'
            const active = order.status === 'accepted'
            const canAccept =
              item?.status === 'on_sale' && !item.moderationHidden
            const cancelLabel = active
              ? '取消交易'
              : buyer
                ? '撤回意向'
                : '婉拒'
            return (
              <article
                key={order.id}
                className='min-w-0 rounded-2xl border bg-card px-4 py-4 sm:px-6 sm:py-5'
              >
                <div className='mb-4 flex items-center gap-2 text-sm'>
                  <span
                    className={cn(
                      'shrink-0 font-semibold',
                      active
                        ? 'text-primary'
                        : pending
                          ? 'text-price'
                          : 'text-muted-foreground'
                    )}
                  >
                    {pending && buyer
                      ? '待卖家接受'
                      : ORDER_STATUS_LABELS[order.status]}
                  </span>
                  <span className='truncate border-s ps-2'>
                    {buyer ? '卖家' : '买家'} · {userDisplayName(other)}
                  </span>
                  <time
                    className='ms-auto shrink-0 text-xs text-muted-foreground'
                    dateTime={order.created}
                  >
                    {timeAgo(order.created)}
                  </time>
                </div>
                <div className='flex flex-col gap-4 sm:flex-row sm:items-center'>
                  <ItemSummary item={item} price={order.price}>
                    {item?.location && (
                      <span className='truncate text-xs text-muted-foreground'>
                        {meetingPlace(item.campus, item.location)}
                      </span>
                    )}
                  </ItemSummary>
                  <div className='flex flex-wrap items-center justify-end gap-2 sm:max-w-[50%]'>
                    {(pending || active) && (
                      <Button
                        size='sm'
                        variant='ghost'
                        onClick={() =>
                          setChange({
                            order,
                            status: 'cancelled',
                            label: cancelLabel,
                          })
                        }
                      >
                        {cancelLabel}
                      </Button>
                    )}
                    {!buyer &&
                      pending &&
                      (canAccept ? (
                        <Button
                          size='sm'
                          onClick={() =>
                            setChange({
                              order,
                              status: 'accepted',
                              label: '接受意向',
                            })
                          }
                        >
                          接受意向
                        </Button>
                      ) : (
                        <span className='text-sm text-muted-foreground'>
                          商品暂不可预订
                        </span>
                      ))}
                    {active && (
                      <Button
                        size='sm'
                        variant='outline'
                        onClick={() =>
                          setChange({
                            order,
                            status: 'completed',
                            label: '确认完成',
                          })
                        }
                      >
                        确认完成
                      </Button>
                    )}
                    {!pending && (
                      <Button
                        size='sm'
                        variant={active ? 'default' : 'outline'}
                        onClick={() => setChatId(order.id)}
                      >
                        <MessageCircle />
                        {active ? '面交消息' : '聊天记录'}
                      </Button>
                    )}
                  </div>
                </div>
                {order.message && (
                  <p className='mt-4 rounded-lg bg-muted/70 px-3 py-2.5 text-sm leading-6 wrap-anywhere whitespace-pre-wrap'>
                    <span className='text-muted-foreground'>
                      {buyer ? '我的留言' : '买家留言'} ·{' '}
                    </span>
                    {order.message}
                  </p>
                )}
                {active && (
                  <div className='mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-3 text-sm wrap-anywhere'>
                    {other?.phone && (
                      <span className='inline-flex items-center gap-2'>
                        <Phone className='size-4 text-primary' />
                        {other.phone}
                      </span>
                    )}
                    {other?.wechat && <span>微信 {other.wechat}</span>}
                    <span className='text-xs leading-5 text-muted-foreground'>
                      {other?.phone || other?.wechat
                        ? '交易结束后隐藏联系方式。'
                        : '可在「面交消息」中约时间和地点。'}
                      请当面验货后再付款。
                    </span>
                  </div>
                )}
              </article>
            )
          })}
          <ListPager
            page={page}
            totalPages={data.totalPages}
            onPageChange={(next) =>
              navigate({ search: { tab, status, page: next } })
            }
          />
        </div>
      )}
      {change && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open && !update.isPending) setChange(undefined)
          }}
          title={change.label + '？'}
          desc={
            <>
              <p className='mb-2 font-medium wrap-anywhere text-foreground'>
                {change.order.expand?.item?.title}
              </p>
              {descriptions[change.status]}
            </>
          }
          confirmText={change.label}
          cancelBtnText='再想想'
          destructive={change.status === 'cancelled'}
          isLoading={update.isPending}
          handleConfirm={() =>
            update.mutate(change, { onSettled: () => setChange(undefined) })
          }
        />
      )}
      {chat && (
        <TradeChat
          key={chat.id}
          order={chat}
          onClose={() => setChatId(undefined)}
        />
      )}
    </Main>
  )
}
