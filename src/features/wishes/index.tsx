import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Pencil, Search, SearchX, Sparkles } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import {
  formatPrice,
  timeAgo,
  userAvatarUrl,
  userDisplayName,
  type ExpandWish,
} from '@/lib/pb'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ListPager } from '@/components/list-pager'
import { LoadError } from '@/components/load-error'
import { useCategories } from '@/features/market/api'
import { useWishes } from './api'
import { WishFormDialog } from './wish-form-dialog'

export function Wishes() {
  const navigate = useNavigate()
  const { auth } = useAuthStore()
  const { data: categories } = useCategories()
  const search = useSearch({ from: '/_authenticated/wishes/' })

  const [keyword, setKeyword] = useState('')
  const [categoryId, setCategoryId] = useState<string | undefined>()
  // null = 新建许愿；非 null = 编辑该许愿
  const [editing, setEditing] = useState<ExpandWish | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const debouncedKeyword = useDebouncedValue(keyword, 400)

  // 关键词变了也要回第 1 页。必须跳过首次挂载，
  // 否则直接打开 /wishes?page=3 会被立刻重置回第 1 页。
  const initialKeyword = useRef(debouncedKeyword)
  useEffect(() => {
    if (initialKeyword.current === debouncedKeyword) return
    initialKeyword.current = debouncedKeyword
    if (search.page && search.page !== 1) goToPage(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedKeyword])

  // 从市场"没找到？去许愿"跳转而来（?wish=搜索词）：直接打开许愿表单并带入搜索词
  const pendingTitle = search.wish
  const dialogOpen = formOpen || !!pendingTitle

  function closeDialog(open: boolean) {
    setFormOpen(open)
    if (!open && pendingTitle) {
      navigate({ to: '/wishes', search: {}, replace: true })
    }
  }

  const { data, isLoading, isFetching, isError, refetch } = useWishes({
    keyword: debouncedKeyword,
    categoryId,
    page: search.page ?? 1,
  })
  const wishes = data?.items ?? []
  const page = data?.page ?? 1
  const totalPages = data?.totalPages ?? 0

  /** 换页时滚回顶部，否则从第 2 页起会停在列表底部 */
  function goToPage(next: number) {
    navigate({
      to: '/wishes',
      search: (prev) => ({ ...prev, page: next === 1 ? undefined : next }),
    })
    window.scrollTo({ top: 0 })
  }

  /** 换分类或改关键词后结果集变了，必须回到第 1 页，否则会停在空页 */
  function changeCategory(next: string | undefined) {
    setCategoryId(next)
    if (search.page && search.page !== 1) goToPage(1)
  }

  function openForm(wish: ExpandWish | null) {
    setEditing(wish)
    setFormOpen(true)
  }

  return (
    <>
      <Header fixed>
        <div className='flex w-full items-center gap-2'>
          <div className='relative flex-1 md:max-w-72'>
            <Search className='absolute inset-y-0 start-2 my-auto size-4 text-muted-foreground' />
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder='搜索许愿…'
              className='ps-8'
            />
          </div>
          <Button
            variant='outline'
            size='sm'
            className='ms-auto'
            onClick={() => navigate({ to: '/my/wishes' })}
          >
            <Pencil /> 我的许愿
          </Button>
          <Button size='sm' onClick={() => openForm(null)}>
            <Sparkles /> 我许个愿
          </Button>
        </div>
      </Header>

      <WishFormDialog
        open={dialogOpen}
        onOpenChange={closeDialog}
        wish={pendingTitle ? null : editing}
        initialTitle={pendingTitle}
      />

      <Main>
        <div className='mb-4 flex flex-wrap items-center gap-2'>
          <h1 className='text-lg font-semibold'>许愿墙</h1>
          <p className='text-sm text-muted-foreground'>
            没淘到想要的？许个愿，卖家发布相关商品时会提醒你
          </p>
        </div>

        {/* 分类 chips */}
        <div className='mb-6 flex flex-wrap gap-1.5'>
          <Button
            variant={!categoryId ? 'default' : 'outline'}
            size='sm'
            className='h-7 rounded-full px-3 text-xs'
            onClick={() => changeCategory(undefined)}
          >
            全部分类
          </Button>
          {categories?.map((c) => (
            <Button
              key={c.id}
              variant={categoryId === c.id ? 'default' : 'outline'}
              size='sm'
              className='h-7 rounded-full px-3 text-xs'
              onClick={() =>
                changeCategory(categoryId === c.id ? undefined : c.id)
              }
            >
              {c.name}
            </Button>
          ))}
        </div>

        {isLoading ? (
          <div className='@container/content grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'>
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className='h-56 rounded-xl' />
            ))}
          </div>
        ) : isError && !data ? (
          <LoadError title='许愿加载失败' onRetry={() => refetch()} />
        ) : wishes.length === 0 ? (
          <Card className='border-dashed'>
            <CardHeader className='items-center text-center'>
              <SearchX className='mx-auto mb-2 size-10 text-muted-foreground' />
              <CardTitle className='text-base'>
                {keyword || categoryId ? '没有找到相关许愿' : '还没有人许愿'}
              </CardTitle>
              <CardDescription>
                {keyword || categoryId
                  ? '试试换个关键词，或者看看全部分类'
                  : '成为第一个许愿的人，说不定学长学姐手里正好有'}
              </CardDescription>
            </CardHeader>
            <CardContent className='flex justify-center'>
              <Button onClick={() => openForm(null)}>
                <Sparkles /> 我许个愿
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div
            className={cn(
              '@container/content grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
              isFetching && 'opacity-60'
            )}
          >
            {wishes.map((wish) => (
              <WishCard
                key={wish.id}
                wish={wish}
                isMine={wish.user === auth.user?.id}
                onEdit={() => openForm(wish)}
              />
            ))}
          </div>
        )}

        {wishes.length > 0 && (
          <p className='mt-4 text-center text-xs text-muted-foreground'>
            共 {data?.totalItems ?? 0} 条许愿 ·
            卖家能提供的话，点「我有，去发布」
          </p>
        )}
        <ListPager
          page={page}
          totalPages={totalPages}
          onPageChange={goToPage}
        />
      </Main>
    </>
  )
}

function WishCard({
  wish,
  isMine,
  onEdit,
}: {
  wish: ExpandWish
  isMine: boolean
  onEdit: () => void
}) {
  const navigate = useNavigate()
  const owner = wish.userProfile
  const avatarUrl = owner?.avatar ? userAvatarUrl(owner) : undefined

  return (
    <Card className='group gap-0 py-0 transition-shadow hover:shadow-lg'>
      <CardHeader className='gap-1.5 p-3 pb-0'>
        <CardTitle className='line-clamp-2 text-sm leading-snug font-medium'>
          {wish.title}
        </CardTitle>
        {wish.description ? (
          <CardDescription className='line-clamp-2 text-xs leading-relaxed'>
            {wish.description}
          </CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className='flex flex-wrap items-center gap-1.5 p-3 text-xs text-muted-foreground'>
        {wish.expand?.category && (
          <Badge variant='secondary' className='px-1.5 text-[11px] font-normal'>
            {wish.expand.category.name}
          </Badge>
        )}
        {wish.budgetMax ? (
          <span className='font-medium text-primary'>
            预算 ≤ {formatPrice(wish.budgetMax)}
          </span>
        ) : (
          <span>价格不限</span>
        )}
        <span className='ms-auto'>{timeAgo(wish.created)}</span>
      </CardContent>
      <CardFooter className='items-center justify-between gap-2 p-3 pt-0 text-xs text-muted-foreground'>
        <span className='flex min-w-0 items-center gap-1.5'>
          <Avatar className='size-5'>
            {avatarUrl && <AvatarImage src={avatarUrl} alt='' />}
            <AvatarFallback className='text-[10px]'>
              {(owner?.nickname || '同').slice(0, 1)}
            </AvatarFallback>
          </Avatar>
          <span className='truncate'>
            {isMine ? '我的许愿' : userDisplayName(owner)}
            {owner?.campus ? ` · ${owner.campus}` : ''}
          </span>
        </span>
        {isMine ? (
          <Button
            variant='ghost'
            size='sm'
            className='h-7 px-2 text-xs'
            onClick={onEdit}
          >
            <Pencil /> 编辑
          </Button>
        ) : (
          <Button
            variant='outline'
            size='sm'
            className='h-7 px-2 text-xs'
            onClick={() =>
              navigate({
                to: '/items/new',
                search: {
                  title: wish.title,
                  category: wish.category || undefined,
                },
              })
            }
          >
            我有，去发布
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
