import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate } from '@tanstack/react-router'
import {
  ChevronLeft,
  ChevronRight,
  Handshake,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { ClientResponseError } from 'pocketbase'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import {
  formatPrice,
  ITEM_STATUS_LABELS,
  pb,
  timeAgo,
  userDisplayName,
  WISH_STATUS_LABELS,
  type ExpandItemSeller,
  type ExpandWish,
} from '@/lib/pb'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'

const metrics = [
  { key: 'users', label: '注册用户', icon: Users },
  { key: 'items', label: '商品总数', icon: Package },
  { key: 'wishes', label: '许愿总数', icon: Sparkles },
  { key: 'orders', label: '交易意向', icon: Handshake },
] as const

type Overview = Record<(typeof metrics)[number]['key'], number>
type ContentKind = 'items' | 'wishes'

export function AdminDashboard() {
  const isAdmin = useAuthStore((state) => state.auth.user?.isAdmin)
  const overview = useQuery({
    queryKey: ['campus-admin', 'overview'],
    queryFn: ({ signal }) =>
      pb.send<Overview>('/api/campus-admin/overview', { signal }),
    enabled: isAdmin === true,
    retry: false,
  })

  if (
    !isAdmin ||
    (overview.error instanceof ClientResponseError &&
      overview.error.status === 403)
  ) {
    return <Navigate to='/403' replace />
  }

  return (
    <>
      <Header fixed>
        <span className='flex items-center gap-2 text-sm font-medium'>
          <ShieldCheck className='size-4 text-primary' /> 平台管理
        </span>
      </Header>
      <Main className='space-y-6'>
        <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>
          管理后台
        </h1>

        {overview.isError ? (
          <div role='alert' className='flex items-center gap-3 text-sm'>
            平台概况加载失败。
            <Button
              size='sm'
              variant='outline'
              onClick={() => void overview.refetch()}
            >
              重试
            </Button>
          </div>
        ) : (
          <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
            {metrics.map(({ key, label, icon: Icon }) => (
              <Card key={key} className='gap-3 py-4'>
                <CardHeader className='flex items-center justify-between gap-2'>
                  <CardTitle className='text-sm font-medium text-muted-foreground'>
                    {label}
                  </CardTitle>
                  <Icon className='size-4 text-primary' aria-hidden />
                </CardHeader>
                <CardContent>
                  {overview.data ? (
                    <p className='text-2xl font-semibold tabular-nums'>
                      {overview.data[key].toLocaleString('zh-CN')}
                    </p>
                  ) : (
                    <Skeleton className='h-8 w-12' />
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {overview.isSuccess && (
          <Tabs defaultValue='items'>
            <TabsList aria-label='管理内容类型'>
              <TabsTrigger value='items'>
                <Package /> 商品管理
              </TabsTrigger>
              <TabsTrigger value='wishes'>
                <Sparkles /> 许愿管理
              </TabsTrigger>
            </TabsList>
            <TabsContent value='items'>
              <ContentReview kind='items' />
            </TabsContent>
            <TabsContent value='wishes'>
              <ContentReview kind='wishes' />
            </TabsContent>
          </Tabs>
        )}
      </Main>
    </>
  )
}

function ContentReview({ kind }: { kind: ContentKind }) {
  const [keyword, setKeyword] = useState('')
  const [visibility, setVisibility] = useState('all')
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<ExpandItemSeller | ExpandWish | null>(
    null
  )
  const search = useDebouncedValue(keyword.trim(), 250)
  const queryClient = useQueryClient()
  const contentType = kind === 'items' ? '商品' : '许愿'

  const records = useQuery({
    queryKey: ['campus-admin', kind, search, visibility, page],
    queryFn: ({ signal }) => {
      const filter = []
      if (search)
        filter.push(
          pb.filter('(title ~ {:search} || description ~ {:search})', {
            search,
          })
        )
      if (visibility !== 'all')
        filter.push(`moderationHidden = ${visibility === 'hidden'}`)
      return pb
        .collection(kind)
        .getList<ExpandItemSeller | ExpandWish>(page, 12, {
          filter: filter.join(' && '),
          sort: '-created,-id',
          expand: 'category',
          signal,
        })
    },
  })

  const moderation = useMutation({
    mutationFn: ({ id, moderationHidden }: ExpandItemSeller | ExpandWish) =>
      pb.send(`/api/campus-admin/moderation/${kind}/${id}`, {
        method: 'PATCH',
        body: { hidden: !moderationHidden },
      }),
    onSuccess: async (_result, record) => {
      const affectedQueries =
        kind === 'items'
          ? [
              'market-items',
              'item',
              'my-items',
              'my-favorites',
              'my-orders',
              'notifications',
            ]
          : ['wishes', 'my-wishes', 'notifications']
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['campus-admin', kind] }),
        ...affectedQueries.map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] })
        ),
      ])
      toast.success(record.moderationHidden ? '已恢复展示' : '已隐藏')
      setTarget(null)
    },
    onError: (error) => {
      toast.error(
        error instanceof ClientResponseError && error.status === 403
          ? '管理员权限已失效'
          : '操作失败，请刷新后重试'
      )
    },
  })

  const action = target?.moderationHidden ? '恢复展示' : '隐藏'
  const confirmText = target?.moderationHidden
    ? `恢复后，${contentType}会按原状态展示。`
    : kind === 'items'
      ? '隐藏后，商品会从市场移除，暂停接收新意向。已接受的交易仍可处理。'
      : '隐藏后，许愿会从许愿墙移除，并暂停匹配通知。'

  return (
    <Card className='mt-2'>
      <CardContent className='space-y-4'>
        <div className='flex flex-wrap gap-2'>
          <div className='relative min-w-0 flex-1 sm:max-w-sm'>
            <Search
              className='pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground'
              aria-hidden
            />
            <Input
              aria-label={`搜索${contentType}`}
              className='ps-9'
              placeholder='搜索标题或描述'
              value={keyword}
              onChange={(event) => {
                setKeyword(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <Select
            value={visibility}
            onValueChange={(value) => {
              setVisibility(value)
              setPage(1)
            }}
          >
            <SelectTrigger aria-label='隐藏状态'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>全部内容</SelectItem>
              <SelectItem value='visible'>未隐藏</SelectItem>
              <SelectItem value='hidden'>已隐藏</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {records.isPending ? (
          <Skeleton className='h-32 w-full' />
        ) : records.isError ? (
          <div role='alert' className='flex items-center gap-3 py-4 text-sm'>
            {contentType}列表加载失败。
            <Button
              size='sm'
              variant='outline'
              onClick={() => void records.refetch()}
            >
              重试
            </Button>
          </div>
        ) : records.data.items.length === 0 ? (
          <p className='rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground'>
            没有符合条件的{contentType}。
          </p>
        ) : (
          <ul className='divide-y rounded-lg border'>
            {records.data.items.map((record) => {
              const isItem = 'seller' in record
              const publisher = isItem
                ? record.sellerProfile
                : record.userProfile
              const status = isItem
                ? ITEM_STATUS_LABELS[record.status]
                : WISH_STATUS_LABELS[record.status]
              return (
                <li
                  key={record.id}
                  className='grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start'
                >
                  <div className='min-w-0 space-y-2'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <h3 className='font-medium wrap-anywhere'>
                        {isItem ? (
                          <Link
                            to='/items/$id'
                            params={{ id: record.id }}
                            className='hover:text-primary hover:underline'
                          >
                            {record.title}
                          </Link>
                        ) : (
                          record.title
                        )}
                      </h3>
                      <Badge variant='secondary'>{status}</Badge>
                      {record.moderationHidden && (
                        <Badge variant='destructive'>已隐藏</Badge>
                      )}
                    </div>
                    <div className='flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground'>
                      <span>{userDisplayName(publisher)}</span>
                      {record.expand?.category && (
                        <span>{record.expand.category.name}</span>
                      )}
                      <span>
                        {isItem
                          ? formatPrice(record.price)
                          : record.budgetMax
                            ? `预算 ≤ ${formatPrice(record.budgetMax)}`
                            : '预算不限'}
                      </span>
                      <span>{timeAgo(record.created)}</span>
                    </div>
                    {record.description && (
                      <details className='text-sm text-muted-foreground'>
                        <summary className='w-fit cursor-pointer'>
                          查看描述
                        </summary>
                        <p className='mt-1 wrap-anywhere whitespace-pre-wrap'>
                          {record.description}
                        </p>
                      </details>
                    )}
                  </div>
                  <Button
                    className='justify-self-start'
                    size='sm'
                    variant='outline'
                    aria-label={`${record.moderationHidden ? '恢复展示' : '隐藏'} ${record.title}`}
                    onClick={() => setTarget(record)}
                  >
                    {record.moderationHidden ? '恢复展示' : '隐藏'}
                  </Button>
                </li>
              )
            })}
          </ul>
        )}

        {records.data && (
          <div
            className='flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground'
            aria-label='分页'
          >
            <span>
              共 {records.data.totalItems} 条 · 第 {page} 页
            </span>
            <div className='flex gap-2'>
              <Button
                size='icon'
                variant='outline'
                aria-label='上一页'
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                size='icon'
                variant='outline'
                aria-label='下一页'
                disabled={page >= records.data.totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open && !moderation.isPending) setTarget(null)
        }}
        title={`${action}「${target?.title ?? ''}」`}
        desc={confirmText}
        cancelBtnText='取消'
        confirmText={action}
        destructive={!target?.moderationHidden}
        isLoading={moderation.isPending}
        handleConfirm={() => {
          if (target) moderation.mutate(target)
        }}
      />
    </Card>
  )
}
