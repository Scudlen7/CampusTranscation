import { useQuery } from '@tanstack/react-query'
import { Link, Navigate } from '@tanstack/react-router'
import { ShieldCheck } from 'lucide-react'
import { ClientResponseError } from 'pocketbase'
import { useAuthStore } from '@/stores/auth-store'
import { pb } from '@/lib/pb'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { adminSections } from '@/components/layout/data/sidebar-data'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { AdminRecords } from './records'
import { type AdminSection } from './records-data'

type Overview = Record<Exclude<AdminSection, 'history'>, number>

export function AdminDashboard({
  section,
  title = '平台概况',
}: {
  section?: AdminSection
  title?: string
}) {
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
          <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
            {adminSections.map(
              ({ id, title: label, icon: Icon }) =>
                id !== 'history' && (
                  <Link
                    key={id}
                    to='/admin/$section'
                    params={{ section: id }}
                    className='rounded-xl focus-visible:ring-2 focus-visible:ring-ring'
                  >
                    <Card className='h-full gap-3 py-4 hover:border-primary/50'>
                      <CardHeader className='flex items-center justify-between gap-2'>
                        <CardTitle className='text-sm font-medium text-muted-foreground'>
                          {label}
                        </CardTitle>
                        <Icon className='size-4 text-primary' aria-hidden />
                      </CardHeader>
                      <CardContent>
                        {overview.data ? (
                          <p className='text-2xl font-semibold tabular-nums'>
                            {overview.data[id].toLocaleString('zh-CN')}
                          </p>
                        ) : (
                          <Skeleton className='h-8 w-12' />
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                )
            )}
          </div>
        )}
      </Main>
    </>
  )
}
