import { useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowUpRight, Pencil, Plus, SearchX, Sparkles } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import {
  formatPrice,
  timeAgo,
  userAvatarUrl,
  userDisplayName,
  type ExpandWish,
} from '@/lib/pb'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { Main } from '@/components/layout/main'
import { ListPager } from '@/components/list-pager'
import { LoadError } from '@/components/load-error'
import { ReportButton } from '@/components/report-button'
import { Categories } from '@/features/market/components/categories'
import { ListingSearch } from '@/features/market/components/listing-search'
import { useWishes } from './api'
import { WishFormDialog } from './wish-form-dialog'

export function Wishes() {
  const navigate = useNavigate({ from: '/wishes/' })
  const user = useAuthStore((s) => s.auth.user)
  const search = useSearch({ from: '/_authenticated/wishes/' })
  const { q, cat, page = 1, wish, budget, create } = search
  const [editing, setEditing] = useState<ExpandWish | 'new'>()
  const { data, isLoading, isFetching, isError, refetch } = useWishes({
    keyword: q,
    categoryId: cat,
    page,
  })
  const filtered = !!(q || cat || page > 1)
  const fromMarket = !!(create || wish)
  const apply = (params: { cat?: string; q?: string }) =>
    navigate({ search: params, replace: true, resetScroll: false })
  function closeDialog(open: boolean) {
    if (open) return
    setEditing(undefined)
    if (fromMarket)
      navigate({
        search: { q, cat, page: search.page },
        replace: true,
        resetScroll: false,
      })
  }

  return (
    <Main pageTitle='许愿墙'>
      <div className='grid grid-cols-1 items-center gap-x-6 gap-y-4 sm:grid-cols-[1fr_auto] lg:grid-cols-[1fr_minmax(16rem,25rem)_auto]'>
        <div>
          <h1 className='flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl'>
            许愿墙
            <Sparkles className='size-6 fill-[#ffc54b] text-[#875508]' />
          </h1>
          <p className='mt-2 text-sm leading-6 text-muted-foreground'>
            写下想找的物品，匹配到新商品时提醒你。
          </p>
        </div>
        <div className='sm:col-span-2 lg:col-span-1'>
          <ListingSearch
            placeholder='搜索同学想找的物品'
            value={q}
            onSearch={(next) => apply({ cat, q: next })}
          />
        </div>
        <div className='flex items-center gap-2 sm:col-start-2 sm:row-start-1 lg:col-start-3'>
          <Button variant='outline' className='max-sm:flex-1' asChild>
            <Link to='/my/wishes'>我的许愿</Link>
          </Button>
          <Button
            className='max-sm:flex-1'
            onClick={() => setEditing('new')}
            disabled={user?.marketRestricted}
          >
            <Plus />
            我许个愿
          </Button>
        </div>
      </div>
      <div className='mt-3 sm:mt-5'>
        <Categories value={cat} onChange={(next) => apply({ q, cat: next })} />
      </div>
      <div className='my-5 flex items-center gap-2'>
        <h2 className='text-lg font-bold sm:text-xl'>
          {q || cat ? '筛选结果' : '同学们在找'}
        </h2>
        <span role='status' className='text-sm text-muted-foreground'>
          {data && data.totalItems + ' 条'}
        </span>
        {filtered && (
          <button
            onClick={() => apply({})}
            className='ms-auto py-1 text-sm font-medium text-primary hover:underline'
          >
            查看全部
          </button>
        )}
      </div>
      {isLoading ? (
        <div className='grid gap-5 md:grid-cols-2 lg:grid-cols-3'>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton className='h-60 rounded-2xl' key={i} />
          ))}
        </div>
      ) : isError && !data ? (
        <LoadError title='许愿加载失败' onRetry={() => refetch()} />
      ) : !data?.items.length ? (
        <EmptyState
          icon={SearchX}
          title={filtered ? '没有找到相关的许愿' : '还没有人许愿'}
        >
          {filtered && (
            <Button variant='outline' onClick={() => apply({})}>
              查看全部许愿
            </Button>
          )}
          {!user?.marketRestricted && (
            <Button onClick={() => setEditing('new')}>
              <Plus />
              我许个愿
            </Button>
          )}
        </EmptyState>
      ) : (
        <div
          className='grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5'
          aria-busy={isFetching}
        >
          {data.items.map((item) => {
            const owner = item.userProfile
            const mine = item.user === user?.id
            return (
              <article
                key={item.id}
                className='flex min-w-0 flex-col rounded-2xl border bg-card p-4 sm:p-6'
              >
                <div className='flex items-center gap-2 sm:gap-2.5'>
                  <Avatar className='size-9'>
                    {owner?.avatar && (
                      <AvatarImage src={userAvatarUrl(owner)} alt='' />
                    )}
                    <AvatarFallback className='bg-secondary text-sm font-semibold text-primary'>
                      {userDisplayName(owner).slice(0, 1)}
                    </AvatarFallback>
                  </Avatar>
                  <div className='min-w-0'>
                    <p className='truncate text-sm font-semibold'>
                      {mine ? '我的许愿' : userDisplayName(owner)}
                    </p>
                    <p className='flex flex-wrap gap-x-1 text-xs leading-5 text-muted-foreground'>
                      {owner?.campus && <span>{owner.campus} ·</span>}
                      <span>{timeAgo(item.created)}</span>
                    </p>
                  </div>
                  <span className='ms-auto shrink-0 text-xs text-muted-foreground'>
                    {item.expand?.category?.name}
                  </span>
                  {!mine && (
                    <ReportButton kind='wishes' compact target={item.id} />
                  )}
                </div>
                <h3 className='mt-5 text-lg leading-7 font-semibold wrap-anywhere'>
                  {item.title}
                </h3>
                {item.description && (
                  <p className='mt-1.5 text-sm leading-6 wrap-anywhere whitespace-pre-wrap text-muted-foreground'>
                    {item.description}
                  </p>
                )}
                <div className='mt-auto flex flex-wrap items-center justify-between gap-2 pt-6'>
                  <p className='text-sm text-muted-foreground'>
                    {item.budgetMax ? (
                      <>
                        预算{' '}
                        <strong className='text-lg text-price'>
                          {formatPrice(item.budgetMax)}
                        </strong>{' '}
                        以内
                      </>
                    ) : (
                      '预算不限'
                    )}
                  </p>
                  {mine ? (
                    <Button
                      size='sm'
                      variant='outline'
                      onClick={() => setEditing(item)}
                    >
                      <Pencil />
                      编辑
                    </Button>
                  ) : (
                    !user?.marketRestricted && (
                      <Button size='sm' variant='secondary' asChild>
                        <Link
                          to='/items/new'
                          search={{
                            title: item.title,
                            category: item.category || undefined,
                          }}
                        >
                          我有，去发布
                          <ArrowUpRight />
                        </Link>
                      </Button>
                    )
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
      <ListPager
        page={page}
        totalPages={data?.totalPages ?? 0}
        onPageChange={(next) => navigate({ search: { q, cat, page: next } })}
      />
      <WishFormDialog
        open={!!editing || fromMarket}
        onOpenChange={closeDialog}
        wish={editing === 'new' ? undefined : editing}
        initialTitle={wish || q}
        initialCategory={cat}
        initialBudget={budget}
      />
    </Main>
  )
}
