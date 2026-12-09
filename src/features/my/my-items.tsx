import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowUpDown,
  CheckCircle2,
  Eye,
  MoreHorizontal,
  Package,
  Pencil,
  Trash2,
} from 'lucide-react'
import {
  formatPrice,
  pbFileUrl,
  timeAgo,
  ITEM_STATUS_LABELS,
  type ExpandItemSeller,
} from '@/lib/pb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { LoadError } from '@/components/load-error'
import {
  useDeleteItem,
  useMyItems,
  useUpdateItemStatus,
} from '@/features/market/api'

const STATUS_VARIANT: Record<
  string,
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  on_sale: 'default',
  reserved: 'secondary',
  sold: 'outline',
  off_shelf: 'destructive',
}

export function MyItems() {
  const navigate = useNavigate()
  const { data: items, isLoading, isError, refetch } = useMyItems()
  const updateStatus = useUpdateItemStatus()
  const deleteItem = useDeleteItem()
  const [deleteTarget, setDeleteTarget] = useState<ExpandItemSeller | null>(
    null
  )

  const onSale = items?.filter((i) => i.status === 'on_sale').length ?? 0

  return (
    <>
      <Header fixed>
        <div className='flex w-full items-center'>
          <span className='text-sm font-medium'>我的发布</span>
          <span className='ms-auto text-sm text-muted-foreground'>
            {onSale} 件在售 · 共 {items?.length ?? 0} 件
          </span>
        </div>
      </Header>

      <Main>
        <div className='mb-4 flex items-center justify-between'>
          <div>
            <h1 className='text-lg font-semibold'>我的发布</h1>
            <p className='text-sm text-muted-foreground'>
              管理你发布的商品，随时上架下架
            </p>
          </div>
          <Button onClick={() => navigate({ to: '/items/new' })}>
            <Package /> 发布新商品
          </Button>
        </div>

        {isLoading ? (
          <div className='grid gap-2'>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className='h-20 rounded-lg' />
            ))}
          </div>
        ) : isError && !items ? (
          <LoadError title='商品加载失败' onRetry={() => refetch()} />
        ) : !items || items.length === 0 ? (
          <Card className='border-dashed'>
            <CardHeader className='items-center text-center'>
              <Package className='mx-auto mb-2 size-10 text-muted-foreground' />
              <CardTitle className='text-base'>还没有发布过商品</CardTitle>
              <CardDescription>
                宿舍里的闲置物品，拍两张照片就能挂上来
              </CardDescription>
            </CardHeader>
            <CardContent className='flex justify-center'>
              <Button onClick={() => navigate({ to: '/items/new' })}>
                <Package /> 去发布
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className='py-0'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>商品</TableHead>
                  <TableHead className='w-24'>价格</TableHead>
                  <TableHead className='w-24'>状态</TableHead>
                  <TableHead className='w-24'>浏览</TableHead>
                  <TableHead className='w-28'>发布时间</TableHead>
                  <TableHead className='w-10'></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Link
                        to='/items/$id'
                        params={{ id: item.id }}
                        className='flex items-center gap-3'
                      >
                        {item.images?.[0] ? (
                          <img
                            src={pbFileUrl(item, item.images[0], {
                              thumb: '100x100',
                            })}
                            alt={item.title}
                            className='size-12 rounded-md object-cover'
                          />
                        ) : (
                          <div className='flex size-12 items-center justify-center rounded-md bg-muted'>
                            <Package className='size-5 text-muted-foreground' />
                          </div>
                        )}
                        <span className='line-clamp-2 max-w-72 text-sm font-medium'>
                          {item.title}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className='font-semibold text-primary'>
                      {formatPrice(item.price)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[item.status]}>
                        {ITEM_STATUS_LABELS[item.status]}
                      </Badge>
                      {item.moderationHidden && (
                        <Badge variant='outline' className='ms-1'>
                          管理员已隐藏
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className='text-sm text-muted-foreground'>
                      {item.views ?? 0}
                    </TableCell>
                    <TableCell className='text-sm text-muted-foreground'>
                      {timeAgo(item.created)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant='ghost'
                            size='icon'
                            className='size-8'
                          >
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align='end'>
                          <DropdownMenuItem asChild>
                            <Link to='/items/$id' params={{ id: item.id }}>
                              <Eye /> 查看
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link to='/items/$id/edit' params={{ id: item.id }}>
                              <Pencil /> 编辑
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {(item.status === 'off_shelf' ||
                            item.status === 'sold') && (
                            <DropdownMenuItem
                              onClick={() =>
                                updateStatus.mutate({
                                  id: item.id,
                                  status: 'on_sale',
                                })
                              }
                            >
                              <ArrowUpDown />{' '}
                              {item.status === 'sold' ? '恢复在售' : '重新上架'}
                            </DropdownMenuItem>
                          )}
                          {item.status === 'on_sale' && (
                            <DropdownMenuItem
                              onClick={() =>
                                updateStatus.mutate({
                                  id: item.id,
                                  status: 'off_shelf',
                                })
                              }
                            >
                              <ArrowUpDown /> 下架
                            </DropdownMenuItem>
                          )}
                          {item.status !== 'sold' &&
                            item.status !== 'reserved' && (
                              <DropdownMenuItem
                                onClick={() =>
                                  updateStatus.mutate({
                                    id: item.id,
                                    status: 'sold',
                                  })
                                }
                              >
                                <CheckCircle2 /> 标记已售
                              </DropdownMenuItem>
                            )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant='destructive'
                            disabled={item.status === 'reserved'}
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2 />{' '}
                            {item.status === 'reserved'
                              ? '已预订不可删除'
                              : '删除'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </Main>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title='删除商品'
        desc={`确定要删除「${deleteTarget?.title}」吗？该操作不可恢复，相关的收藏和交易意向也会被删除。`}
        confirmText='删除'
        destructive
        handleConfirm={() => {
          if (deleteTarget) deleteItem.mutate(deleteTarget.id)
          setDeleteTarget(null)
        }}
      />
    </>
  )
}
