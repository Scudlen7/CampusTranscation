import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { MessagesSquare, Send } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import {
  pb,
  userDisplayName,
  type ExpandOrderRelations,
  type TradeMessage,
} from '@/lib/pb'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { LoadError } from '@/components/load-error'

async function refreshMessages(client: QueryClient, filterText: string) {
  const filter = { queryKey: ['trade-messages', filterText] }
  // An initial request has no cached data, so invalidation alone reuses its stale promise.
  await client.cancelQueries(filter)
  await client.invalidateQueries(filter)
}

type ChatProps = { order: ExpandOrderRelations; onClose: () => void }

export function TradeChat({ order, onClose }: ChatProps) {
  const user = useAuthStore((s) => s.auth.user)
  const name = userDisplayName(
    order.buyer === user?.id ? order.sellerProfile : order.buyerProfile
  )
  const active = order.status === 'accepted'
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const input = useRef<HTMLTextAreaElement>(null)
  const filter = pb.filter('order = {:order}', { order: order.id })
  const query = useInfiniteQuery({
    queryKey: ['trade-messages', filter],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      pb.collection('trade_messages').getList<TradeMessage>(pageParam, 30, {
        filter,
        sort: '-created,-id',
        signal,
      }),
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    refetchInterval: active ? 15_000 : false,
    gcTime: 0,
  })
  const messages = query.data?.pages.flatMap((page) => page.items).reverse()
  const lastId = messages?.[messages.length - 1]?.id

  useEffect(() => {
    if (!active) return
    let disposed = false
    const subscription = pb
      .collection('trade_messages')
      .subscribe<TradeMessage>(
        '*',
        (event) => {
          if (
            !disposed &&
            event.record.order === order.id &&
            event.record.sender !== user?.id
          ) {
            void refreshMessages(queryClient, filter)
          }
        },
        { filter }
      )
      .catch(() => undefined)
    return () => {
      disposed = true
      void subscription.then((unsubscribe) => unsubscribe?.())
    }
  }, [active, order.id, filter, queryClient, user?.id])

  useLayoutEffect(() => {
    if (list.current && follow.current)
      list.current.scrollTop = list.current.scrollHeight
  }, [lastId])

  const send = useMutation({
    mutationFn: (content: string) =>
      pb
        .collection('trade_messages')
        .create({ order: order.id, sender: user?.id, content }),
    onSuccess: () => {
      follow.current = true
      setDraft('')
      input.current?.focus()
      void refreshMessages(queryClient, filter)
    },
    onError: () => queryClient.invalidateQueries({ queryKey: ['my-orders'] }),
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className='h-[min(85dvh,42rem)] grid-rows-[auto_1fr_auto] gap-0 overflow-hidden rounded-2xl bg-card p-0 sm:max-w-xl'
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          list.current?.focus()
        }}
      >
        <DialogHeader className='min-w-0 gap-1.5 border-b px-5 py-4 pe-12 text-start'>
          <DialogTitle className='truncate leading-7'>
            与 {name} 的面交消息
          </DialogTitle>
          <DialogDescription className='truncate'>
            {order.expand?.item?.title || '商品暂不可见'} · 仅交易双方可见
          </DialogDescription>
        </DialogHeader>
        <div
          ref={list}
          role='log'
          aria-label='聊天记录'
          tabIndex={0}
          className='min-h-0 overflow-y-auto overscroll-contain bg-background px-4 py-5 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset'
          onScroll={(event) => {
            const { scrollHeight, scrollTop, clientHeight } =
              event.currentTarget
            follow.current = scrollHeight - scrollTop - clientHeight < 64
          }}
        >
          {query.hasNextPage && (
            <Button
              variant='ghost'
              className='mx-auto mb-3 flex'
              disabled={query.isFetchingNextPage}
              onClick={() => query.fetchNextPage()}
            >
              {query.isFetchNextPageError ? '重试加载更早的消息' : '更早的消息'}
            </Button>
          )}
          {query.isLoading ? (
            <p className='text-center text-sm'>正在读取消息…</p>
          ) : query.isError && !query.data ? (
            <LoadError title='消息加载失败' onRetry={() => query.refetch()} />
          ) : messages?.length ? (
            messages.map((message) => {
              const mine = message.sender === user?.id
              return (
                <div
                  key={message.id}
                  className={cn(
                    'mb-4 grid justify-items-start gap-1.5',
                    mine && 'justify-items-end'
                  )}
                >
                  <span className='max-w-[85%] truncate text-xs text-muted-foreground'>
                    {mine ? '我' : name} ·{' '}
                    {new Date(message.created).toLocaleString('zh-CN', {
                      month: 'numeric',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <p
                    className={cn(
                      'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-6 wrap-anywhere whitespace-pre-wrap',
                      mine
                        ? 'rounded-tr-sm bg-primary text-primary-foreground'
                        : 'rounded-tl-sm border bg-card'
                    )}
                  >
                    {message.content}
                  </p>
                </div>
              )
            })
          ) : (
            <div className='grid h-full content-center justify-items-center gap-2 text-sm text-muted-foreground'>
              <MessagesSquare className='mb-1 size-8' />
              {active ? '一起商量面交的时间和地点吧' : '这笔交易还没有消息'}
            </div>
          )}
        </div>
        {!active || user?.marketRestricted ? (
          <p className='border-t p-5 text-center text-sm text-muted-foreground'>
            {active
              ? '账号受限，暂时无法发送消息'
              : '交易已结束，聊天记录仅供查看'}
          </p>
        ) : (
          <form
            className='grid gap-2 border-t p-4'
            onSubmit={(event) => {
              event.preventDefault()
              if (draft.trim() && !send.isPending) send.mutate(draft.trim())
            }}
          >
            {send.isError && (
              <p role='alert' className='text-sm text-destructive'>
                消息发送失败，内容已保留，请重试。
              </p>
            )}
            <Textarea
              ref={input}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  (e.ctrlKey || e.metaKey) &&
                  !e.nativeEvent.isComposing
                )
                  e.currentTarget.form?.requestSubmit()
              }}
              maxLength={500}
              readOnly={send.isPending}
              aria-label='面交消息'
              placeholder='比如，明天中午十二点在图书馆门口见？'
              className='max-h-28 resize-none'
            />
            <div className='flex items-center justify-between gap-2'>
              <span className='text-xs leading-5 text-muted-foreground'>
                请在公共场所当面验货，勿提前转账。
              </span>
              <Button type='submit' disabled={!draft.trim() || send.isPending}>
                <Send />
                {send.isPending ? '发送中…' : '发送'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
