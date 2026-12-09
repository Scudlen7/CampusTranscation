import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'
import {
  formatPrice,
  timeAgo,
  WISH_STATUS_LABELS,
  type ExpandWish,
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
  useDeleteWish,
  useMyWishes,
  useUpdateWishStatus,
} from '@/features/wishes/api'
import { WishFormDialog } from '@/features/wishes/wish-form-dialog'

const STATUS_VARIANT: Record<
  string,
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  open: 'default',
  fulfilled: 'secondary',
  closed: 'outline',
}

export function MyWishes() {
  const navigate = useNavigate()
  const { data: wishes, isLoading, isError, refetch } = useMyWishes()
  const updateStatus = useUpdateWishStatus()
  const deleteWish = useDeleteWish()
  const [editing, setEditing] = useState<ExpandWish | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ExpandWish | null>(null)

  const open =
    wishes?.filter((w) => w.status === 'open' && !w.moderationHidden).length ??
    0

  return (
    <>
      <Header fixed>
        <div className='flex w-full items-center'>
          <span className='text-sm font-medium'>我的许愿</span>
          <span className='ms-auto text-sm text-muted-foreground'>
            {open} 条许愿中 · 共 {wishes?.length ?? 0} 条
          </span>
        </div>
      </Header>

      <Main>
        <div className='mb-4 flex items-center justify-between'>
          <div>
            <h1 className='text-lg font-semibold'>我的许愿</h1>
            <p className='text-sm text-muted-foreground'>
              许愿中的愿望会持续匹配新发布的商品，并提醒你
            </p>
          </div>
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <Sparkles /> 我许个愿
          </Button>
        </div>

        {isLoading ? (
          <div className='grid gap-2'>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className='h-16 rounded-lg' />
            ))}
          </div>
        ) : isError && !wishes ? (
          <LoadError title='许愿加载失败' onRetry={() => refetch()} />
        ) : !wishes || wishes.length === 0 ? (
          <Card className='border-dashed'>
            <CardHeader className='items-center text-center'>
              <Sparkles className='mx-auto mb-2 size-10 text-muted-foreground' />
              <CardTitle className='text-base'>还没有许过愿</CardTitle>
              <CardDescription>
                没淘到想要的东西？许个愿，让卖家看到你的需求
              </CardDescription>
            </CardHeader>
            <CardContent className='flex justify-center gap-2'>
              <Button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                <Sparkles /> 我许个愿
              </Button>
              <Button
                variant='outline'
                onClick={() => navigate({ to: '/wishes' })}
              >
                逛逛许愿墙
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className='py-0'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>许愿</TableHead>
                  <TableHead className='w-28'>预算上限</TableHead>
                  <TableHead className='w-24'>状态</TableHead>
                  <TableHead className='w-28'>发布时间</TableHead>
                  <TableHead className='w-10'></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {wishes.map((wish) => (
                  <TableRow key={wish.id}>
                    <TableCell>
                      <div className='flex items-center gap-3'>
                        <span className='line-clamp-2 max-w-96 text-sm font-medium'>
                          {wish.title}
                        </span>
                        {wish.expand?.category && (
                          <Badge
                            variant='outline'
                            className='shrink-0 text-[11px] font-normal'
                          >
                            {wish.expand.category.name}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className='text-sm text-muted-foreground'>
                      {wish.budgetMax
                        ? `≤ ${formatPrice(wish.budgetMax)}`
                        : '不限'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[wish.status]}>
                        {WISH_STATUS_LABELS[wish.status]}
                      </Badge>
                      {wish.moderationHidden && (
                        <Badge variant='outline' className='ms-1'>
                          管理员已隐藏
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className='text-sm text-muted-foreground'>
                      {timeAgo(wish.created)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant='ghost'
                            size='icon'
                            className='size-8'
                            aria-label='许愿操作'
                          >
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align='end'>
                          <DropdownMenuItem
                            onClick={() => {
                              setEditing(wish)
                              setFormOpen(true)
                            }}
                          >
                            <Pencil /> 编辑
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {wish.status === 'open' ? (
                            <>
                              <DropdownMenuItem
                                onClick={() =>
                                  updateStatus.mutate({
                                    id: wish.id,
                                    status: 'fulfilled',
                                  })
                                }
                              >
                                <CheckCircle2 /> 标记已实现
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  updateStatus.mutate({
                                    id: wish.id,
                                    status: 'closed',
                                  })
                                }
                              >
                                <XCircle /> 关闭许愿
                              </DropdownMenuItem>
                            </>
                          ) : (
                            <DropdownMenuItem
                              onClick={() =>
                                updateStatus.mutate({
                                  id: wish.id,
                                  status: 'open',
                                })
                              }
                            >
                              <RotateCcw /> 重新许愿
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant='destructive'
                            onClick={() => setDeleteTarget(wish)}
                          >
                            <Trash2 /> 删除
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

      <WishFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        wish={editing}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title='删除许愿'
        desc={`确定要删除「${deleteTarget?.title}」吗？相关的提醒也会一并删除，该操作不可恢复。`}
        confirmText='删除'
        destructive
        handleConfirm={() => {
          if (deleteTarget) deleteWish.mutate(deleteTarget.id)
          setDeleteTarget(null)
        }}
      />
    </>
  )
}
