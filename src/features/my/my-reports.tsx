import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Flag } from 'lucide-react'
import {
  pb,
  REPORT_KINDS,
  REPORT_STATUS_LABELS,
  timeAgo,
  type ReportRecord,
} from '@/lib/pb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { Main } from '@/components/layout/main'
import { ListPager } from '@/components/list-pager'
import { LoadError } from '@/components/load-error'

const results = {
  pending: '等待管理员核查。',
  hidden: '核查时，平台已将这条内容隐藏。',
  dismissed: '平台已结束核查，未通过此举报隐藏内容。',
}

export function MyReports() {
  const [page, setPage] = useState(1)
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['my-reports', page],
    queryFn: ({ signal }) =>
      pb
        .collection('reports')
        .getList<ReportRecord>(page, 12, { signal, sort: '-created,-id' }),
    refetchInterval: 30_000,
  })
  return (
    <Main pageTitle='我的举报' className='max-w-4xl'>
      <h1 className='mb-6 text-2xl font-bold sm:text-3xl'>我的举报</h1>
      {isPending ? (
        <Skeleton className='h-52 rounded-xl' />
      ) : isError ? (
        <LoadError title='举报记录加载失败' onRetry={() => refetch()} />
      ) : !data.items.length ? (
        <EmptyState
          icon={Flag}
          title='还没有举报记录'
          description='发现可疑商品、许愿或公开留言时，可点击旁边的旗帜提交举报。'
        >
          <Button asChild>
            <Link to='/'>去逛集市</Link>
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className='divide-y rounded-2xl border bg-card'>
            {data.items.map((report) => (
              <article className='space-y-2 p-5 sm:p-6' key={report.id}>
                <div className='flex items-center gap-2 text-xs text-muted-foreground'>
                  <Badge
                    variant={
                      report.status === 'pending' ? 'outline' : 'secondary'
                    }
                  >
                    {REPORT_STATUS_LABELS[report.status]}
                  </Badge>
                  {REPORT_KINDS[report.kind]} · {timeAgo(report.created)}提交
                </div>
                <h2 className='line-clamp-2 font-semibold'>
                  {report.targetLabel}
                </h2>
                <p className='text-sm leading-6 whitespace-pre-wrap text-muted-foreground'>
                  举报原因 · {report.reason}
                </p>
                <p className='text-sm'>{results[report.status]}</p>
              </article>
            ))}
          </div>
          <ListPager
            page={page}
            totalPages={data.totalPages}
            onPageChange={(next) => {
              setPage(next)
              window.scrollTo({ top: 0 })
            }}
          />
        </>
      )}
    </Main>
  )
}
