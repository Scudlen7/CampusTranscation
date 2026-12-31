import { useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import {
  Check,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import {
  WISH_STATUSES,
  WISH_STATUS_LABELS,
  formatPrice,
  timeAgo,
  type ExpandWish,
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
import { StatusFilter } from '@/features/my/status-filter'
import { useDeleteWish, useMyWishes, useUpdateWishStatus } from './api'
import { WishFormDialog } from './wish-form-dialog'

export function MyWishes() {
  const restricted = useAuthStore((s) => s.auth.user?.marketRestricted)
  const navigate = useNavigate({ from: '/my/wishes' })
  const { page = 1, status } = useSearch({ from: '/_authenticated/my/wishes' })
  const { data, isLoading, isError, refetch } = useMyWishes(page, status)
  const update = useUpdateWishStatus()
  const remove = useDeleteWish()
  const [editing, setEditing] = useState<ExpandWish | 'new'>()
  const [target, setTarget] = useState<ExpandWish>()
  const busy = update.isPending || remove.isPending
  return (
    <Main pageTitle='我的许愿' className='max-w-5xl'>
      <div className='mb-6 flex flex-wrap items-center gap-2'>
        <h1 className='me-auto text-2xl font-bold tracking-tight sm:text-3xl'>
          我的许愿
        </h1>
        <Button variant='ghost' asChild>
          <Link to='/wishes'>许愿墙</Link>
        </Button>
        {!restricted && (
          <Button onClick={() => setEditing('new')}>
            <Plus />
            许愿
          </Button>
        )}
      </div>
      <StatusFilter
        options={WISH_STATUSES}
        labels={WISH_STATUS_LABELS}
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
        <LoadError title='我的许愿加载失败' onRetry={() => refetch()} />
      ) : !data?.items.length ? (
        <EmptyState
          icon={Sparkles}
          title={status || page > 1 ? '暂无符合条件的许愿' : '还没有许过愿'}
        >
          {status || page > 1 ? (
            <Button
              variant='outline'
              onClick={() => navigate({ search: {}, replace: true })}
            >
              查看全部许愿
            </Button>
          ) : (
            !restricted && (
              <Button onClick={() => setEditing('new')}>写下第一个愿望</Button>
            )
          )}
        </EmptyState>
      ) : (
        <>
          <div className='divide-y rounded-2xl border bg-card'>
            {data.items.map((wish) => {
              const open = wish.status === 'open'
              return (
                <article
                  key={wish.id}
                  className='flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-6'
                >
                  <div className='min-w-0 flex-1 space-y-2'>
                    <div className='flex items-center gap-2 text-xs text-muted-foreground'>
                      <Badge variant={open ? 'secondary' : 'outline'}>
                        {WISH_STATUS_LABELS[wish.status]}
                      </Badge>
                      {wish.moderationHidden && (
                        <span className='text-destructive'>管理员已隐藏</span>
                      )}
                      {[wish.expand?.category?.name, timeAgo(wish.created)]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    <h2 className='font-semibold wrap-anywhere sm:text-lg'>
                      {wish.title}
                    </h2>
                    {wish.description && (
                      <p className='text-sm leading-6 wrap-anywhere whitespace-pre-wrap text-muted-foreground'>
                        {wish.description}
                      </p>
                    )}
                    <p className='text-sm'>
                      {wish.budgetMax ? (
                        <>
                          预算上限{' '}
                          <strong className='text-price'>
                            {formatPrice(wish.budgetMax)}
                          </strong>
                        </>
                      ) : (
                        '预算不限'
                      )}
                    </p>
                  </div>
                  <div className='flex flex-wrap items-center justify-end gap-2'>
                    <Button
                      variant='outline'
                      size='sm'
                      onClick={() => setEditing(wish)}
                    >
                      <Pencil />
                      编辑
                    </Button>
                    {!wish.moderationHidden && (
                      <Button
                        size='sm'
                        variant='secondary'
                        disabled={busy}
                        onClick={() =>
                          update.mutate({
                            id: wish.id,
                            status: open ? 'fulfilled' : 'open',
                          })
                        }
                      >
                        {open ? (
                          <>
                            <Check />
                            已找到
                          </>
                        ) : (
                          <>
                            <RotateCcw />
                            重新许愿
                          </>
                        )}
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size='icon'
                          variant='ghost'
                          aria-label={wish.title + '的更多操作'}
                          disabled={busy}
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align='end'>
                        {open && (
                          <DropdownMenuItem
                            onSelect={() =>
                              update.mutate({ id: wish.id, status: 'closed' })
                            }
                          >
                            <X />
                            关闭许愿
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          variant='destructive'
                          onSelect={() => setTarget(wish)}
                        >
                          <Trash2 />
                          删除许愿
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
      <WishFormDialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(undefined)}
        wish={editing === 'new' ? undefined : editing}
      />
      {target && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open && !busy) setTarget(undefined)
          }}
          title='删除许愿？'
          desc={
            '「' + target.title + '」和相关的提醒会一并删除，操作无法撤销。'
          }
          confirmText='删除许愿'
          destructive
          isLoading={busy}
          handleConfirm={() =>
            remove.mutate(target.id, { onSuccess: () => setTarget(undefined) })
          }
        />
      )}
    </Main>
  )
}
