import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Heart, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ListPager } from '@/components/list-pager'
import { LoadError } from '@/components/load-error'
import {
  useMyFavorites,
  useMyFavoriteIds,
  useToggleFavorite,
} from '@/features/market/api'
import { ItemCard } from '@/features/market/components/item-card'

const PAGE_SIZE = 12

export function MyFavorites() {
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useMyFavorites()
  const { data: favoriteIds } = useMyFavoriteIds()
  const toggleFavorite = useToggleFavorite()

  const [page, setPage] = useState(1)

  // 数据库已有唯一索引，这里再做一次按商品去重，兼容历史遗留数据
  const allItems = useMemo(
    () =>
      (data?.items ?? [])
        .map((fav) => fav.expand?.item)
        .filter((item): item is NonNullable<typeof item> => !!item)
        .filter(
          (item, index, list) =>
            list.findIndex((other) => other.id === item.id) === index
        ),
    [data]
  )

  const totalPages = Math.max(1, Math.ceil(allItems.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const items = allItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  function goToPage(next: number) {
    setPage(next)
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      <Header fixed>
        <span className='text-sm font-medium'>我的收藏</span>
      </Header>

      <Main>
        <div className='mb-4'>
          <h1 className='text-lg font-semibold'>我的收藏</h1>
          <p className='text-sm text-muted-foreground'>
            共 {allItems.length} 件 · 卖家重新上架或降价了你都能看到
          </p>
        </div>

        {isLoading ? (
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className='h-72 rounded-xl' />
            ))}
          </div>
        ) : isError && !data ? (
          <LoadError title='收藏加载失败' onRetry={() => refetch()} />
        ) : allItems.length === 0 ? (
          <Card className='border-dashed'>
            <CardHeader className='items-center text-center'>
              <Heart className='mx-auto mb-2 size-10 text-muted-foreground' />
              <CardTitle className='text-base'>收藏夹还是空的</CardTitle>
              <CardDescription>
                在市场里看到心仪的商品，点❤️收藏起来慢慢挑
              </CardDescription>
            </CardHeader>
            <CardContent className='flex justify-center'>
              <Button variant='outline' onClick={() => navigate({ to: '/' })}>
                <Store /> 去逛市场
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'>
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

        <ListPager
          page={safePage}
          totalPages={totalPages}
          onPageChange={goToPage}
        />
      </Main>
    </>
  )
}
