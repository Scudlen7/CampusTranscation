import { Outlet } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ThemeSwitch } from '@/components/theme-switch'
import { SettingsTabs } from './components/settings-tabs'

export function Settings() {
  const isAdmin = useAuthStore((state) => state.auth.user?.isAdmin)
  return (
    <>
      {isAdmin && (
        <Header fixed>
          <span className='me-auto font-semibold'>账号设置</span>
          <ThemeSwitch />
        </Header>
      )}
      <Main pageTitle='账号设置' className='max-w-5xl'>
        <h1 className='mb-5 text-2xl font-bold tracking-tight sm:text-3xl'>
          设置
        </h1>
        <div className='grid items-start gap-5 md:grid-cols-[13rem_1fr] md:gap-10'>
          <SettingsTabs />
          <Outlet />
        </div>
      </Main>
    </>
  )
}
