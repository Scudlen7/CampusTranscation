import { useEffect } from 'react'
import { Outlet } from '@tanstack/react-router'
import { ShieldAlert } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { getCookie } from '@/lib/cookies'
import { pb, type UsersRecord } from '@/lib/pb'
import { LayoutProvider } from '@/context/layout-provider'
import { SearchProvider } from '@/context/search-provider'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { SkipToMain } from '@/components/skip-to-main'
import { useNotificationRealtime } from '@/features/wishes/api'
import { MarketNav } from './market-nav'

type AuthenticatedLayoutProps = {
  children?: React.ReactNode
}

export function AuthenticatedLayout({ children }: AuthenticatedLayoutProps) {
  const user = useAuthStore((state) => state.auth.user)
  const userId = user?.id
  const isAdmin = user?.isAdmin
  const defaultOpen = getCookie('sidebar_state') !== 'false'
  useNotificationRealtime()

  useEffect(() => {
    if (!userId || isAdmin) return
    const controller = new AbortController()
    async function refreshRestriction() {
      const record = pb.authStore.record
      const token = pb.authStore.token
      if (!record || record.id !== userId) return
      try {
        const { marketRestricted } = await pb
          .collection('users')
          .getOne<
            Pick<UsersRecord, 'marketRestricted'>
          >(record.id, { fields: 'marketRestricted', signal: controller.signal })
        const current = pb.authStore.record
        if (
          !controller.signal.aborted &&
          current?.id === record.id &&
          pb.authStore.token === token &&
          current.marketRestricted === record.marketRestricted &&
          current.marketRestricted !== marketRestricted
        ) {
          pb.authStore.save(token, { ...current, marketRestricted })
        }
      } catch {
        // 请求失败时保留当前会话，由服务端继续校验交易权限。
      }
    }

    void refreshRestriction()
    window.addEventListener('focus', refreshRestriction)
    return () => {
      controller.abort()
      window.removeEventListener('focus', refreshRestriction)
    }
  }, [userId, isAdmin])

  const content = children ?? <Outlet />
  return (
    <SearchProvider isAdmin={isAdmin}>
      <SkipToMain />
      {isAdmin ? (
        <LayoutProvider>
          <SidebarProvider defaultOpen={defaultOpen}>
            <AppSidebar />
            <SidebarInset className='@container/content min-w-0'>
              {content}
            </SidebarInset>
          </SidebarProvider>
        </LayoutProvider>
      ) : (
        <div className='market-shell min-h-svh'>
          <MarketNav />
          {user?.marketRestricted && (
            <div
              role='status'
              className='market-width mt-4 flex items-center gap-2 text-sm text-destructive'
            >
              <ShieldAlert className='size-5 shrink-0' />
              账号受限期间可浏览和处理已有交易，暂时不能发布内容、留言或发起新意向。
            </div>
          )}
          {content}
        </div>
      )}
    </SearchProvider>
  )
}
