import { useEffect, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import {
  ChevronLeft,
  ChevronRight,
  Search,
  SearchX,
  Sparkles,
} from 'lucide-react'
import {
  usePreferencesStore,
  type MarketSort,
} from '@/stores/preferences-store'
import { CAMPUSES, ITEM_CONDITIONS } from '@/lib/pb'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import {
  type MarketSearch,
  useCategories,
  useMarketItems,
  useMyFavoriteIds,
  useToggleFavorite,
} from './api'
import { ItemCard } from './components/item-card'

export function Market() {
  const navigate = useNavigate()
  const search = useSearch({ from: '/_authenticated/' })

  // 本地输入态（搜索/价格），防抖后写入 URL
  const [keyword, setKeyword] = useState(search.q ?? '')
  const [minPrice, setMinPrice] = useState(search.min ?? '')
  const [maxPrice, setMaxPrice] = useState(search.max ?? '')
  const debouncedKeyword = useDebouncedValue(keyword, 400)
  const debouncedMin = useDebouncedValue(minPrice, 600)
  const debouncedMax = useDebouncedValue(maxPrice, 600)

  const { data: categories } = useCategories()
  const { data: favoriteIds } = useMyFavoriteIds()
  const toggleFavorite = useToggleFavorite()
  // 用户在「设置 → 浏览设置」里的偏好
  const pageSize = usePreferencesStore((s) => s.pageSize)
  const defaultSort = usePreferencesStore((s) => s.defaultSort)

  const filters = {
    keyword: search.q,
    categoryId: search.cat,
    campus: search.campus,
    condition: (search.cond ?? 'all') as
      | 'all'
      | (typeof ITEM_CONDITIONS)[number],
    minPrice: search.min ? Number(search.min) : undefined,
    maxPrice: search.max ? Number(search.max) : undefined,
    sort: (search.sort ?? defaultSort) as MarketSort,
    page: search.page ?? 1,
  }

  const { data, isLoading, isError, refetch } = useMarketItems(
    filters,
    pageSize
  )

  // 防抖同步搜索与价格到 URL
  useEffect(() => {
    if ((search.q ?? '') === debouncedKeyword) return
    navigate({
      to: '/',
      search: (prev) => ({
        ...prev,
        q: debouncedKeyword || undefined,
        page: undefined,
      }),
      replace: true,
    })
  }, [debouncedKeyword, navigate, search.q])

  useEffect(() => {
    if ((search.min ?? '') === debouncedMin) return
    navigate({
      to: '/',
      search: (prev) => ({
        ...prev,
        min: debouncedMin || undefined,
        page: undefined,
      }),
      replace: true,
    })
  }, [debouncedMin, navigate, search.min])

  useEffect(() => {
    if ((search.max ?? '') === debouncedMax) return
    navigate({
      to: '/',
      search: (prev) => ({
        ...prev,
        max: debouncedMax || undefined,
        page: undefined,
      }),
      replace: true,
    })
  }, [debouncedMax, navigate, search.max])

  function setSearch(patch: MarketSearch) {
    navigate({
      to: '/',
      search: (prev) => ({ ...prev, ...patch, page: undefined }),
      replace: true,
    })
  }

  const totalItems = data?.totalItems ?? 0
  const totalPages = data?.totalPages ?? 0
  const page = data?.page ?? 1
  const items = data?.items ?? []

  return (
    <>
      <Header fixed>
        <div className='flex w-full items-center gap-2'>
          <div className='relative flex-1 md:max-w-72'>
            <Search className='absolute inset-y-0 start-2 my-auto size-4 text-muted-foreground' />
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder='搜索商品关键词…'
              className='ps-8'
            />
          </div>
          <div className='ms-auto flex items-center gap-2 text-sm text-muted-foreground'>
            <span className='hidden md:inline'>共 {totalItems} 件在售</span>
          </div>
        </div>
      </Header>

      <Main>
        <div className='mb-4 flex flex-wrap items-center gap-2'>
          <h1 className='text-lg font-semibold'>校园集市</h1>
          <p className='text-sm text-muted-foreground'>
            学长学姐的好物，等你来淘
          </p>
        </div>

        {/* 分类 chips */}
        <div className='mb-3 flex flex-wrap gap-1.5'>
          <Button
            variant={!search.cat ? 'default' : 'outline'}
            size='sm'
            className='h-7 rounded-full px-3 text-xs'
            onClick={() => setSearch({ cat: undefined })}
          >
            全部分类
          </Button>
          {categories?.map((c) => (
            <Button
              key={c.id}
              variant={search.cat === c.id ? 'default' : 'outline'}
              size='sm'
              className='h-7 rounded-full px-3 text-xs'
              onClick={() =>
                setSearch({ cat: search.cat === c.id ? undefined : c.id })
              }
            >
              {c.name}
            </Button>
          ))}
        </div>

        {/* 筛选行 */}
        <div className='mb-6 flex flex-wrap items-center gap-2'>
          <Select
            value={search.campus ?? 'all'}
            onValueChange={(v) =>
              setSearch({ campus: CAMPUSES.find((campus) => campus === v) })
            }
          >
            <SelectTrigger
              size='sm'
              aria-label='筛选校区'
              className='w-32 text-xs'
            >
              <SelectValue placeholder='校区' />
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
          <Select
            value={search.cond ?? 'all'}
            onValueChange={(v) =>
              setSearch({ cond: v === 'all' ? undefined : v })
            }
          >
            <SelectTrigger
              size='sm'
              aria-label='筛选成色'
              className='w-32 text-xs'
            >
              <SelectValue placeholder='成色' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>全部成色</SelectItem>
              {ITEM_CONDITIONS.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className='flex items-center gap-1 text-xs text-muted-foreground'>
            <Input
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value.replace(/\D/g, ''))}
              placeholder='最低价'
              inputMode='numeric'
              className='h-8 w-20 text-xs'
            />
            <span>—</span>
            <Input
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))}
              placeholder='最高价'
              inputMode='numeric'
              className='h-8 w-20 text-xs'
            />
            <span>¥</span>
          </div>
          <Select
            value={search.sort ?? defaultSort}
            onValueChange={(v) => setSearch({ sort: v })}
          >
            <SelectTrigger
              size='sm'
              aria-label='排序方式'
              className='ms-auto w-32 text-xs'
            >
              <SelectValue placeholder='排序' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='newest'>最新发布</SelectItem>
              <SelectItem value='price_asc'>价格从低到高</SelectItem>
              <SelectItem value='price_desc'>价格从高到低</SelectItem>
              <SelectItem value='popular'>最多浏览</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* 商品网格 */}
        {isLoading ? (
          <div className='@container/content grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'>
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className='h-72 rounded-xl' />
            ))}
          </div>
        ) : isError && !data ? (
          <div className='grid justify-items-center gap-2 py-10'>
            <p role='status' className='text-sm text-muted-foreground'>
              商品加载失败
            </p>
            <Button variant='outline' size='sm' onClick={() => refetch()}>
              重试
            </Button>
          </div>
        ) : items.length === 0 ? (
          <Card className='border-dashed'>
            <CardHeader className='items-center text-center'>
              <SearchX className='mx-auto mb-2 size-10 text-muted-foreground' />
              <CardTitle className='text-base'>没有找到相关商品</CardTitle>
              <CardDescription>
                试试换个关键词，或者放宽筛选条件
              </CardDescription>
            </CardHeader>
            <CardContent className='flex flex-wrap justify-center gap-2'>
              <Button
                variant='outline'
                size='sm'
                onClick={() => {
                  setKeyword('')
                  setMinPrice('')
                  setMaxPrice('')
                  navigate({ to: '/', search: {}, replace: true })
                }}
              >
                清空筛选
              </Button>
              <Button
                size='sm'
                onClick={() =>
                  navigate({
                    to: '/wishes',
                    search: keyword ? { wish: keyword } : {},
                  })
                }
              >
                <Sparkles /> 没找到？去许愿
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className='@container/content grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'>
            {items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                favorited={favoriteIds?.has(item.id)}
                onToggleFavorite={(id, fav) =>
                  toggleFavorite.mutate({ itemId: id, favorited: fav })
                }
              />
            ))}
          </div>
        )}

        {/* 分页 */}
        {totalPages > 1 && (
          <div className='mt-6 flex items-center justify-center gap-2'>
            <Button
              variant='outline'
              size='sm'
              disabled={page <= 1}
              onClick={() =>
                navigate({
                  to: '/',
                  search: (prev) => ({ ...prev, page: page - 1 }),
                })
              }
            >
              <ChevronLeft /> 上一页
            </Button>
            <span className='text-sm text-muted-foreground'>
              {page} / {totalPages}
            </span>
            <Button
              variant='outline'
              size='sm'
              disabled={page >= totalPages}
              onClick={() =>
                navigate({
                  to: '/',
                  search: (prev) => ({ ...prev, page: page + 1 }),
                })
              }
            >
              下一页 <ChevronRight />
            </Button>
          </div>
        )}
        {totalItems > 0 && (
          <p className='mt-2 text-center text-xs text-muted-foreground'>
            每页 {pageSize} 件 · 共 {totalItems} 件
          </p>
        )}
      </Main>
    </>
  )
}
