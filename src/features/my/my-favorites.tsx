import { useEffect } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Heart, PackageX, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { Main } from '@/components/layout/main'
import { ListPager } from '@/components/list-pager'
import { LoadError } from '@/components/load-error'
import { useMyFavorites, useToggleFavorite } from '@/features/market/api'
import { ItemCard } from '@/features/market/components/item-card'

export function MyFavorites() {
  const navigate = useNavigate({ from: '/my/favorites' })
  const { page = 1 } = useSearch({ from: '/_authenticated/my/favorites' })
  const { data, isLoading, isError, refetch } = useMyFavorites(page)
  const remove = useToggleFavorite()

  useEffect(() => {
    if (data && page > Math.max(data.totalPages, 1)) {
      navigate({
        search: { page: data.totalPages || undefined },
        replace: true,
      })
    }
  }, [data, page, navigate])

  return (
    <Main pageTitle='我的收藏'>
      <div className='mb-6 flex items-baseline gap-3'>
        <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>
          我的收藏
        </h1>
        {data && (
          <span className='text-sm text-muted-foreground'>
            {data.totalItems} 件
          </span>
        )}
      </div>
      {isLoading ? (
        <div className='item-grid'>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className='aspect-[4/5] rounded-xl' />
          ))}
        </div>
      ) : isError && !data ? (
        <LoadError title='收藏加载失败' onRetry={() => refetch()} />
      ) : !data?.totalItems ? (
        <EmptyState
          icon={Heart}
          title='收藏夹还是空的'
          description='在集市点一下商品图片上的爱心，就能在这里找到它。'
        >
          <Button asChild>
            <Link to='/'>
              <Store /> 去逛集市
            </Link>
          </Button>
        </EmptyState>
      ) : (
        <>
          <h2 className='sr-only'>已收藏的商品</h2>
          <div className='item-grid'>
            {data.items.map((fav, i) =>
              fav.expand?.item ? (
                <ItemCard
                  key={fav.id}
                  item={fav.expand.item}
                  favoriteId={fav.id}
                  priority={i < 4}
                />
              ) : (
                <div
                  key={fav.id}
                  className='grid content-center justify-items-center gap-2 rounded-xl border border-dashed px-2 py-8 text-center text-sm text-muted-foreground'
                >
                  <PackageX className='size-6' /> 商品暂不可见
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={remove.isPending}
                    onClick={() =>
                      remove.mutate({ itemId: fav.item, favoriteId: fav.id })
                    }
                  >
                    移出收藏
                  </Button>
                </div>
              )
            )}
          </div>
          <ListPager
            page={page}
            totalPages={data.totalPages}
            onPageChange={(next) => navigate({ search: { page: next } })}
          />
        </>
      )}
    </Main>
  )
}
