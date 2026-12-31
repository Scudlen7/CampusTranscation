import { useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import {
  CheckCircle2,
  Eye,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import {
  ITEM_STATUSES,
  ITEM_STATUS_LABELS,
  timeAgo,
  type ExpandItemSeller,
} from '@/lib/pb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { Main } from '@/components/layout/main'
import { ListPager } from '@/components/list-pager'
import { LoadError } from '@/components/load-error'
import {
  useDeleteItem,
  useMyItems,
  useUpdateItemStatus,
} from '@/features/market/api'
import { ItemSummary } from './item-summary'
import { StatusFilter } from './status-filter'

export function MyItems() {
  const restricted = useAuthStore((s) => s.auth.user?.marketRestricted)
  const navigate = useNavigate({ from: '/my/items' })
  const { page = 1, status } = useSearch({ from: '/_authenticated/my/items' })
  const { data, isLoading, isError, refetch } = useMyItems(page, status)
  const update = useUpdateItemStatus()
  const remove = useDeleteItem()
  const [target, setTarget] = useState<{
    item: ExpandItemSeller
    action: 'delete' | 'sold'
  }>()
  const deleting = target?.action === 'delete'
  const busy = update.isPending || remove.isPending
  const showAll = () => navigate({ search: {}, replace: true })

  return (
    <Main pageTitle='我的发布' className='max-w-5xl'>
      <div className='mb-6 flex items-center justify-between gap-3'>
        <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>
          我的发布
        </h1>
        {!restricted && (
          <Button asChild>
            <Link to='/items/new'>
              <Plus />
              发布闲置
            </Link>
          </Button>
        )}
      </div>
      <StatusFilter
        options={ITEM_STATUSES}
        labels={ITEM_STATUS_LABELS}
        status={status}
        onChange={(next) =>
          navigate({
            search: { status: next },
            replace: true,
            resetScroll: false,
          })
        }
      />
      {isLoading ? (
        <Skeleton className='h-72 rounded-2xl' />
      ) : isError && !data ? (
        <LoadError title='我的发布加载失败' onRetry={() => refetch()} />
      ) : !data?.items.length ? (
        <EmptyState
          icon={Package}
          title={status || page > 1 ? '暂无符合条件的商品' : '还没有发布过闲置'}
        >
          {status || page > 1 ? (
            <Button variant='outline' onClick={showAll}>
              查看全部发布
            </Button>
          ) : (
            !restricted && (
              <Button asChild>
                <Link to='/items/new'>发布第一件闲置</Link>
              </Button>
            )
          )}
        </EmptyState>
      ) : (
        <>
          <div className='divide-y rounded-2xl border bg-card'>
            {data.items.map((item) => {
              const onSale = item.status === 'on_sale'
              const reserved = item.status === 'reserved'
              return (
                <article
                  key={item.id}
                  className='flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5'
                >
                  <ItemSummary item={item} price={item.price}>
                    <span className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                      <Eye className='size-3.5' />
                      {item.views || 0} · {timeAgo(item.created)}发布
                    </span>
                  </ItemSummary>
                  <div className='flex flex-wrap items-center gap-2'>
                    <Badge
                      variant={onSale ? 'secondary' : 'outline'}
                      className='me-auto sm:me-4'
                    >
                      {ITEM_STATUS_LABELS[item.status]}
                    </Badge>
                    {item.moderationHidden && (
                      <span className='text-xs text-destructive'>
                        管理员已隐藏
                      </span>
                    )}
                    {reserved ? (
                      <Button asChild size='sm'>
                        <Link
                          to='/my/orders'
                          search={{ tab: 'sold', status: 'accepted' }}
                        >
                          查看交易
                        </Link>
                      </Button>
                    ) : (
                      !item.moderationHidden && (
                        <Button
                          variant='outline'
                          size='sm'
                          disabled={busy}
                          onClick={() =>
                            update.mutate({
                              id: item.id,
                              status: onSale ? 'off_shelf' : 'on_sale',
                            })
                          }
                        >
                          {onSale ? '下架' : '重新上架'}
                        </Button>
                      )
                    )}
                    <Button asChild size='sm' variant='outline'>
                      <Link to='/items/$id/edit' params={{ id: item.id }}>
                        <Pencil />
                        编辑
                      </Link>
                    </Button>
                    {!reserved && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant='ghost'
                            size='icon'
                            disabled={busy}
                            aria-label={item.title + '的更多操作'}
                          >
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align='end'>
                          {item.status !== 'sold' && (
                            <DropdownMenuItem
                              onSelect={() =>
                                setTarget({ item, action: 'sold' })
                              }
                            >
                              <CheckCircle2 />
                              标记已售
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            variant='destructive'
                            onSelect={() =>
                              setTarget({ item, action: 'delete' })
                            }
                          >
                            <Trash2 />
                            删除
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
          <ListPager
            page={page}
            totalPages={data.totalPages}
            onPageChange={(next) =>
              navigate({ search: { page: next, status } })
            }
          />
        </>
      )}
      {target && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open && !busy) setTarget(undefined)
          }}
          title={deleting ? '删除商品？' : '标记为已售？'}
          desc={
            <>
              <p className='mb-2 font-medium wrap-anywhere text-foreground'>
                {target.item.title}
              </p>
              {deleting
                ? '相关收藏、留言和交易记录也会被删除，操作无法撤销。只想暂停售卖可以先下架。'
                : '商品将从集市移除，待处理的购买意向会自动结束并通知买家。'}
            </>
          }
          confirmText={deleting ? '删除商品' : '标记已售'}
          destructive={deleting}
          isLoading={busy}
          handleConfirm={() => {
            const done = { onSuccess: () => setTarget(undefined) }
            if (deleting) remove.mutate(target.item.id, done)
            else update.mutate({ id: target.item.id, status: 'sold' }, done)
          }}
        />
      )}
    </Main>
  )
}
