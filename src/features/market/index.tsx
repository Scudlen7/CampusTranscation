import { useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { MapPin, SearchX, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import smallScene from '@/assets/campus-768.webp'
import campusScene from '@/assets/campus.webp'
import {
  MARKET_SORT_LABELS,
  usePreferencesStore,
  type MarketSort,
} from '@/stores/preferences-store'
import { priceText } from '@/lib/listing'
import { CAMPUSES, ITEM_CONDITIONS } from '@/lib/pb'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { Main } from '@/components/layout/main'
import { ListPager } from '@/components/list-pager'
import { LoadError } from '@/components/load-error'
import { type MarketSearch, useMarketItems, useMyFavoriteIds } from './api'
import { Categories } from './components/categories'
import { ItemCard } from './components/item-card'
import { ListingSearch } from './components/listing-search'
import './market.css'

export function Market() {
  const navigate = useNavigate({ from: '/' })
  const search = useSearch({ from: '/_authenticated/' })
  const {
    data: favorites,
    isError: favoriteError,
    refetch: retryFavorites,
  } = useMyFavoriteIds()
  const { pageSize, defaultSort } = usePreferencesStore()
  const sort = search.sort ?? defaultSort
  const { data, isLoading, isError, refetch, isFetching } = useMarketItems(
    { ...search, sort },
    pageSize
  )
  const filtered = !!(
    search.q ||
    search.campus ||
    search.cat ||
    search.min ||
    search.max ||
    search.cond
  )
  function setFilters(patch: MarketSearch) {
    navigate({
      search: (previous) => ({ ...previous, ...patch, page: undefined }),
      replace: true,
      resetScroll: false,
    })
  }
  const clear = () =>
    navigate({ search: {}, replace: true, resetScroll: false })

  return (
    <Main
      pageTitle={search.q && '搜索“' + search.q + '”'}
      className='pt-3 md:pt-6'
    >
      <section className='campus-banner' aria-label='搜索集市'>
        <picture className='contents'>
          <source media='(max-width: 639px)' srcSet={smallScene} />
          <img
            className='campus-scene'
            width={1800}
            height={600}
            src={campusScene}
            alt=''
            fetchPriority='high'
          />
        </picture>
        <div className='relative w-full sm:max-w-[65%] lg:max-w-[52%]'>
          <h1 className='mb-5 text-xl font-bold tracking-tight min-[375px]:text-2xl sm:mb-6 sm:text-[2rem] lg:text-[2.125rem]'>
            今天想淘点什么？
          </h1>
          <ListingSearch
            placeholder='搜索闲置'
            value={search.q}
            onSearch={(q) => setFilters({ q })}
          >
            <Select
              value={search.campus ?? 'all'}
              onValueChange={(v) =>
                setFilters({ campus: CAMPUSES.find((c) => c === v) })
              }
            >
              <SelectTrigger
                aria-label='筛选校区'
                className='gap-1 rounded-full border-0 bg-transparent px-2 text-[13px] text-foreground shadow-none sm:gap-1.5 sm:px-3 sm:text-sm dark:bg-transparent'
              >
                <MapPin className='hidden text-primary sm:block' />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>全部校区</SelectItem>
                {CAMPUSES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className='h-5 border-s' aria-hidden />
          </ListingSearch>
        </div>
      </section>

      <Categories value={search.cat} onChange={(cat) => setFilters({ cat })} />
      <div className='my-4 flex flex-wrap items-center gap-2 sm:my-5'>
        <h2 className='text-lg font-bold sm:text-xl'>
          {filtered ? '筛选结果' : '在售好物'}
        </h2>
        <span className='text-sm text-muted-foreground' role='status'>
          {data && `${data.totalItems} 件`}
        </span>
        <div className='ms-auto flex items-center gap-1 sm:gap-3'>
          <Filters search={search} apply={setFilters} />
          <Select
            value={sort}
            onValueChange={(v) => setFilters({ sort: v as MarketSort })}
          >
            <SelectTrigger
              aria-label='排序方式'
              className='gap-1 border-none bg-transparent px-1.5 shadow-none sm:px-3 dark:bg-transparent'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align='end'>
              {Object.entries(MARKET_SORT_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {filtered && (
        <div className='mb-4 flex flex-wrap items-center gap-2 text-sm'>
          {search.cond && (
            <button
              className='flex items-center gap-1 rounded-full bg-secondary px-3 py-1.5 text-secondary-foreground'
              onClick={() => setFilters({ cond: undefined })}
            >
              {search.cond}
              <X className='size-3.5' />
            </button>
          )}
          {(search.min || search.max) && (
            <button
              className='flex items-center gap-1 rounded-full bg-secondary px-3 py-1.5 text-secondary-foreground'
              onClick={() => setFilters({ min: undefined, max: undefined })}
            >
              ¥{search.min || 0} – {search.max ? '¥' + search.max : '不限'}{' '}
              <X className='size-3.5' />
            </button>
          )}
          <button
            className='py-1 font-medium text-primary hover:underline'
            onClick={clear}
          >
            清空筛选
          </button>
        </div>
      )}
      {favoriteError && (
        <button
          onClick={() => retryFavorites()}
          className='mb-3 text-sm text-primary underline'
        >
          未能获取收藏状态，点击重试
        </button>
      )}
      {isLoading ? (
        <div className='item-grid' aria-label='正在获取商品'>
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className='aspect-[4/5] rounded-xl' />
          ))}
        </div>
      ) : isError && !data ? (
        <LoadError title='商品加载失败' onRetry={() => refetch()} />
      ) : !data?.items.length ? (
        <EmptyState
          icon={SearchX}
          title={filtered ? '暂时没有符合条件的商品' : '这一页还没有商品'}
          description='把想找的东西写到许愿墙上，有匹配的新品时会通知你。'
        >
          {(filtered || search.page) && (
            <Button variant='outline' onClick={clear}>
              查看全部
            </Button>
          )}
          <Button asChild>
            <Link
              to='/wishes'
              search={{
                wish: search.q || undefined,
                create: true,
                cat: search.cat,
                budget: search.max,
              }}
            >
              <Sparkles /> 去许愿
            </Link>
          </Button>
        </EmptyState>
      ) : (
        <div className='item-grid' aria-busy={isFetching}>
          {data.items.map((item, i) => (
            <ItemCard
              item={item}
              key={item.id}
              favoriteId={favorites?.get(item.id)}
              disabled={!favorites}
              priority={i < 4}
            />
          ))}
        </div>
      )}
      <ListPager
        page={data?.page ?? 1}
        totalPages={data?.totalPages ?? 0}
        onPageChange={(page) => navigate({ search: { ...search, page } })}
      />
    </Main>
  )
}

function Filters({
  search,
  apply,
}: {
  search: MarketSearch
  apply: (patch: MarketSearch) => void
}) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const active = search.cond || search.min || search.max
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v)
        setError('')
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant={active ? 'secondary' : 'ghost'}
          size='sm'
          className='gap-1.5 px-2'
        >
          <SlidersHorizontal /> 筛选
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label='筛选商品'
        align='end'
        collisionPadding={12}
        className='max-h-[var(--radix-popover-content-available-height)] w-88 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-xl p-4 sm:p-5'
      >
        <form
          className='grid gap-3 sm:gap-5'
          onSubmit={(e) => {
            e.preventDefault()
            const values = new FormData(e.currentTarget)
            const min = String(values.get('min') ?? '').trim() || undefined
            const max = String(values.get('max') ?? '').trim() || undefined
            if ([min, max].some((v) => v && !priceText.safeParse(v).success))
              return setError('请输入非负金额，最多 8 位整数和 2 位小数')
            if (min && max && Number(min) > Number(max))
              return setError('最低价不能高于最高价')
            apply({
              min,
              max,
              cond: ITEM_CONDITIONS.find((v) => v === values.get('condition')),
            })
            setOpen(false)
          }}
        >
          <fieldset>
            <legend className='mb-2.5 text-sm font-semibold'>商品成色</legend>
            <div className='flex flex-wrap gap-2'>
              {['', ...ITEM_CONDITIONS].map((v) => (
                <label key={v} className='cursor-pointer'>
                  <input
                    type='radio'
                    className='peer sr-only'
                    name='condition'
                    value={v}
                    defaultChecked={v === (search.cond ?? '')}
                  />
                  <span className='inline-flex rounded-lg border px-3 py-2 text-sm peer-checked:border-primary peer-checked:bg-secondary peer-checked:font-semibold peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring'>
                    {v || '不限'}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className='mb-2.5 text-sm font-semibold'>
              价格范围（元）
            </legend>
            <div className='flex items-center gap-2'>
              <Input
                name='min'
                aria-label='最低价'
                inputMode='decimal'
                placeholder='最低价'
                defaultValue={search.min}
              />
              <span>至</span>
              <Input
                name='max'
                aria-label='最高价'
                inputMode='decimal'
                placeholder='最高价'
                defaultValue={search.max}
              />
            </div>
            {error && (
              <p role='alert' className='mt-2 text-sm text-destructive'>
                {error}
              </p>
            )}
          </fieldset>
          <div className='flex gap-3'>
            <Button
              type='button'
              variant='outline'
              onClick={() => {
                apply({ min: undefined, max: undefined, cond: undefined })
                setOpen(false)
              }}
            >
              重置
            </Button>
            <Button type='submit' className='flex-1'>
              应用筛选
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
