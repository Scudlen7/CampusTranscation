import { useEffect } from 'react'
import { Outlet } from '@tanstack/react-router'
import { ShieldAlert } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { getCookie } from '@/lib/cookies'
import { pb, type UsersRecord } from '@/lib/pb'
import { cn } from '@/lib/utils'
import { LayoutProvider } from '@/context/layout-provider'
import { SearchProvider } from '@/context/search-provider'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { SkipToMain } from '@/components/skip-to-main'
import { useNotificationRealtime } from '@/features/wishes/api'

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

  return (
    <SearchProvider isAdmin={isAdmin}>
      <LayoutProvider>
        <SidebarProvider defaultOpen={defaultOpen}>
          <SkipToMain />
          <AppSidebar />
          <SidebarInset
            className={cn(
              // Set content container, so we can use container queries
              '@container/content',

              // If layout is fixed, set the height
              // to 100svh to prevent overflow
              'has-data-[layout=fixed]:h-svh',

              // If layout is fixed and sidebar is inset,
              // set the height to 100svh - spacing (total margins) to prevent overflow
              'peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]'
            )}
          >
            {user?.marketRestricted && !isAdmin && (
              <div
                role='status'
                className='flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-destructive'
              >
                <ShieldAlert className='size-4 shrink-0' />
                <span>
                  你的账号当前处于交易受限状态：暂时无法发布商品、许愿、留言或发起新购买意向，仍可浏览并处理已有交易。
                </span>
              </div>
            )}
            {children ?? <Outlet />}
          </SidebarInset>
        </SidebarProvider>
      </LayoutProvider>
    </SearchProvider>
  )
}
