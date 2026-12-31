import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Bell, BellOff, CheckCheck, Loader2 } from 'lucide-react'
import { pbFileUrl, timeAgo } from '@/lib/pb'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { ListPager } from '@/components/list-pager'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '@/features/wishes/api'

export function NotificationsBell() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const { data: unread = 0 } = useUnreadNotificationCount()
  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const { data, isLoading, isError, refetch } = useNotifications(
    open,
    page,
    unreadOnly
  )
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()
  const notifications = data?.items ?? []

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setPage(1)
          setUnreadOnly(false)
        }
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='relative size-10 rounded-full'
          aria-label={unread > 0 ? `通知，${unread} 条未读` : '通知'}
        >
          <Bell className='size-5' />
          {unread > 0 && (
            <span className='absolute -end-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ba2d43] px-1 text-[10px] font-semibold text-white'>
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label='通知列表'
        align='end'
        className='max-h-[var(--radix-popover-content-available-height)] w-90 max-w-[calc(100vw-1.5rem)] overflow-y-auto p-0'
      >
        <div className='flex items-center justify-between border-b px-3 py-2'>
          <span className='me-auto text-sm font-medium'>通知</span>
          <Button
            size='sm'
            variant={unreadOnly ? 'secondary' : 'ghost'}
            className='h-8 px-2 text-xs'
            aria-pressed={unreadOnly}
            onClick={() => {
              setPage(1)
              setUnreadOnly(!unreadOnly)
            }}
          >
            只看未读
          </Button>
          {unread > 0 && (
            <Button
              variant='ghost'
              size='sm'
              className='h-7 px-2 text-xs'
              disabled={markAll.isPending}
              onClick={() => markAll.mutate()}
            >
              {markAll.isPending ? (
                <Loader2 className='animate-spin' />
              ) : (
                <CheckCheck />
              )}
              全部已读
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className='grid gap-2 p-3'>
            <Skeleton className='h-12' />
            <Skeleton className='h-12' />
            <Skeleton className='h-12' />
          </div>
        ) : isError && !data ? (
          <p className='px-4 py-10 text-center text-sm text-muted-foreground'>
            加载通知失败{' '}
            <button
              className='ms-2 font-medium text-primary underline'
              onClick={() => refetch()}
            >
              重试
            </button>
          </p>
        ) : notifications.length === 0 ? (
          <div className='flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground'>
            <BellOff className='size-8' />
            {unreadOnly ? '暂无未读通知' : '暂无通知'}
            <span className='text-xs'>
              许愿匹配、交易动态和商品新留言都会在这里提醒你
            </span>
          </div>
        ) : (
          <ScrollArea key={page} className='h-[min(20rem,48dvh)]'>
            <ul className='divide-y'>
              {notifications.map((n) => {
                const item = n.expand?.item
                const cover = item?.images?.[0]
                return (
                  <li key={n.id}>
                    <button
                      type='button'
                      className='flex w-full items-start gap-2 px-3 py-2.5 text-start transition-colors hover:bg-muted'
                      onClick={() => {
                        if (!n.read) markRead.mutate(n.id)
                        setOpen(false)
                        if (n.type === 'order_update') {
                          navigate({
                            to: '/my/orders',
                            search: {
                              ...(n.order && { order: n.order }),
                              tab:
                                n.expand?.order?.seller === n.user
                                  ? 'sold'
                                  : 'bought',
                            },
                          })
                        } else if (item || n.item) {
                          navigate({
                            to: '/items/$id',
                            params: { id: item?.id ?? n.item },
                          })
                        }
                      }}
                    >
                      <span
                        className={
                          n.read
                            ? 'mt-1.5 size-2 shrink-0 rounded-full bg-transparent'
                            : 'mt-1.5 size-2 shrink-0 rounded-full bg-primary'
                        }
                        aria-hidden
                      />
                      {cover && item ? (
                        <img
                          src={pbFileUrl(item, cover, { thumb: '80x80' })}
                          alt=''
                          className='size-10 shrink-0 rounded-md object-cover'
                        />
                      ) : null}
                      <span className='min-w-0 flex-1'>
                        <span
                          className={
                            n.read
                              ? 'line-clamp-2 text-xs leading-relaxed text-muted-foreground'
                              : 'line-clamp-2 text-xs leading-relaxed font-medium'
                          }
                        >
                          {n.message}
                        </span>
                        <span className='mt-0.5 block text-[11px] text-muted-foreground'>
                          {timeAgo(n.created)}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </ScrollArea>
        )}

        {data && (
          <ListPager
            page={page}
            totalPages={Math.max(page, data.totalPages)}
            onPageChange={setPage}
            className='mt-0 gap-2 border-t py-2'
          />
        )}
        <div className='flex items-center justify-around border-t p-2 text-center'>
          <Link
            to='/my/wishes'
            className='text-xs text-muted-foreground hover:text-foreground hover:underline'
            onClick={() => setOpen(false)}
          >
            我的许愿
          </Link>
          <Link
            to='/my/orders'
            className='text-xs text-muted-foreground hover:text-foreground hover:underline'
            onClick={() => setOpen(false)}
          >
            我的交易
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
