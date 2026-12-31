import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { ClientResponseError } from 'pocketbase'
import { toast } from 'sonner'
import { pb } from '@/lib/pb'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { RecordRow } from './record-row'
import {
  actionDescriptions,
  actionLabels,
  filters,
  recordLists,
  type AdminAction,
  type AdminRecord,
  type AdminSection,
} from './records-data'

type Target = { id: string; label: string; action: AdminAction }

export function AdminRecords({
  section,
  preview = false,
}: {
  section: AdminSection
  preview?: boolean
}) {
  const [keyword, setKeyword] = useState('')
  const [filter, setFilter] = useState(
    section === 'reports' ? 'pending' : 'all'
  )
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<Target | null>(null)
  const [reason, setReason] = useState('')
  const search = useDebouncedValue(keyword.trim(), 250)
  const queryClient = useQueryClient()
  const { placeholder, filters: filterOptions } = recordLists[section]

  const records = useQuery({
    queryKey: ['campus-admin', section, search, filter, page, preview],
    refetchInterval: section === 'reports' || preview ? 30_000 : false,
    queryFn: ({ signal }) => {
      const { collection, search: fields } = recordLists[section]
      const conditions = []
      if (search) {
        conditions.push(
          pb.filter(
            '(' +
              fields.map((field) => field + ' ~ {:search}').join(' || ') +
              ')',
            { search }
          )
        )
      }
      if (filter !== 'all') {
        conditions.push(
          (section === 'reports' ? undefined : filters[filter]) ??
            pb.filter(
              section === 'history' ? 'action = {:value}' : 'status = {:value}',
              { value: filter }
            )
        )
      }
      return pb
        .collection(collection)
        .getList<AdminRecord>(page, preview ? 4 : 12, {
          filter: conditions.join(' && '),
          sort: '-created,-id',
          expand:
            section === 'items' || section === 'wishes'
              ? 'category'
              : undefined,
          signal,
        })
    },
  })

  const mutation = useMutation({
    mutationFn: ({ id, action }: Target) =>
      pb.send('/api/campus-admin/actions/' + section + '/' + id, {
        method: 'PATCH',
        body: { action, reason: reason.trim() },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['campus-admin'] })
      setTarget(null)
      toast.success('处置已保存')
    },
    onError: (error) =>
      toast.error(
        error instanceof ClientResponseError &&
          [400, 403].includes(error.status)
          ? error.response.message
          : '处置失败，请刷新后重试'
      ),
  })

  return (
    <Card className='min-w-0'>
      <CardContent className='space-y-4 px-4 sm:px-6'>
        {preview ? (
          <div className='flex flex-wrap items-center gap-2'>
            <h2 className='text-lg font-semibold'>
              {section === 'reports' ? '待核查举报' : '最近处置'}
            </h2>
            {section === 'reports' && records.data && (
              <span className='text-sm text-muted-foreground'>
                {records.data.totalItems} 条
              </span>
            )}
            <Link
              className='ms-auto text-sm font-medium text-primary hover:underline'
              to='/admin/$section'
              params={{ section }}
            >
              查看全部
            </Link>
          </div>
        ) : (
          <div className='flex flex-wrap gap-2'>
            <div className='relative min-w-0 flex-1 basis-full sm:max-w-md sm:basis-72'>
              <Search
                className='pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground'
                aria-hidden
              />
              <Input
                aria-label='搜索记录'
                className='ps-9'
                placeholder={placeholder}
                value={keyword}
                onChange={(event) => {
                  setKeyword(event.target.value)
                  setPage(1)
                }}
              />
            </div>
            <Select
              value={filter}
              onValueChange={(value) => {
                setFilter(value)
                setPage(1)
              }}
            >
              <SelectTrigger aria-label='筛选记录'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>全部记录</SelectItem>
                {Object.entries(filterOptions).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {records.isPending ? (
          <Skeleton className='h-32 w-full' />
        ) : records.isError ? (
          <div role='alert' className='flex items-center gap-3 py-4 text-sm'>
            列表加载失败。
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
            {preview
              ? section === 'reports'
                ? '当前没有待核查的举报。'
                : '还没有处置记录。'
              : '没有符合条件的记录。'}
          </p>
        ) : (
          <ul className='divide-y border-t'>
            {records.data.items.map((record) => (
              <RecordRow
                key={record.id}
                record={record}
                onAction={(action, label) => {
                  setReason('')
                  setTarget({ id: record.id, action, label })
                }}
              />
            ))}
          </ul>
        )}

        {!preview && records.data && (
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
          if (!open && !mutation.isPending) setTarget(null)
        }}
        title={
          target && actionLabels[target.action] + '「' + target.label + '」'
        }
        desc={
          target?.action === 'hide' && section === 'reports'
            ? '将隐藏这条内容并处理针对它的所有待核查举报。处置原因仅供管理员查看。'
            : target
              ? actionDescriptions[target.action]
              : ''
        }
        cancelBtnText='返回'
        confirmText={target && actionLabels[target.action]}
        destructive={
          target?.action !== 'restore' &&
          target?.action !== 'unrestrict' &&
          target?.action !== 'dismiss'
        }
        disabled={!reason.trim()}
        isLoading={mutation.isPending}
        handleConfirm={() => {
          if (target && reason.trim()) mutation.mutate(target)
        }}
      >
        <div className='grid gap-2'>
          <Label htmlFor='admin-action-reason'>处置原因</Label>
          <Textarea
            id='admin-action-reason'
            maxLength={300}
            required
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={mutation.isPending}
          />
        </div>
      </ConfirmDialog>
    </Card>
  )
}
