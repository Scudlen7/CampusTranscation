import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate } from '@tanstack/react-router'
import { RefreshCw, ShieldCheck } from 'lucide-react'
import { ClientResponseError } from 'pocketbase'
import { useAuthStore } from '@/stores/auth-store'
import { pb } from '@/lib/pb'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { adminSections } from '@/components/layout/data/sidebar-data'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ThemeSwitch } from '@/components/theme-switch'
import { AdminRecords } from './records'
import { type AdminSection } from './records-data'

type Overview = Record<'items' | 'users' | 'wishes' | 'orders', number>

export function AdminDashboard({
  section,
  title = '平台概况',
}: {
  section?: AdminSection
  title?: string
}) {
  const client = useQueryClient()
  const isAdmin = useAuthStore((state) => state.auth.user?.isAdmin)
  const overview = useQuery({
    queryKey: ['campus-admin', 'overview'],
    queryFn: ({ signal }) =>
      pb.send<Overview>('/api/campus-admin/overview', { signal }),
    enabled: isAdmin === true,
    retry: false,
    refetchInterval: section ? false : 30_000,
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
        <div className='ms-auto flex items-center gap-2'>
          <Button
            size='icon'
            variant='ghost'
            aria-label='刷新后台数据'
            disabled={overview.isFetching}
            onClick={() =>
              client.invalidateQueries({ queryKey: ['campus-admin'] })
            }
          >
            <RefreshCw className={overview.isFetching ? 'animate-spin' : ''} />
          </Button>
          <ThemeSwitch />
        </div>
      </Header>
      <Main pageTitle={title} className='space-y-6'>
        <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>
          {title}
        </h1>
        {overview.isError ? (
          <div role='alert' className='flex items-center gap-3 text-sm'>
            后台加载失败。
            <Button
              size='sm'
              variant='outline'
              onClick={() => void overview.refetch()}
            >
              重试
            </Button>
          </div>
        ) : section ? (
          overview.isSuccess ? (
            <AdminRecords section={section} />
          ) : (
            <Skeleton className='h-32' />
          )
        ) : (
          <>
            <div className='grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border lg:grid-cols-4'>
              {adminSections.map(
                ({ id, title: label, icon: Icon }) =>
                  id !== 'history' &&
                  id !== 'reports' &&
                  id !== 'item_comments' && (
                    <Link
                      key={id}
                      to='/admin/$section'
                      params={{ section: id }}
                      className='group grid gap-2 bg-card p-4 hover:bg-accent focus-visible:-outline-offset-2 sm:p-6'
                    >
                      <span className='flex items-center justify-between gap-2 text-sm text-muted-foreground group-hover:text-foreground'>
                        {label}
                        <Icon className='size-4.5 text-primary' aria-hidden />
                      </span>
                      {overview.data ? (
                        <span className='text-3xl font-semibold tabular-nums'>
                          {overview.data[id].toLocaleString('zh-CN')}
                        </span>
                      ) : (
                        <Skeleton className='h-9 w-12' />
                      )}
                    </Link>
                  )
              )}
            </div>
            {overview.isSuccess && (
              <div className='grid items-start gap-5'>
                <AdminRecords section='reports' preview />
                <AdminRecords section='history' preview />
              </div>
            )}
          </>
        )}
      </Main>
    </>
  )
}
