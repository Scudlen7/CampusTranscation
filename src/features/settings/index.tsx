import { Outlet, useLocation } from '@tanstack/react-router'
import { Separator } from '@/components/ui/separator'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { SettingsTabs } from './components/settings-tabs'
import { settingsNavItems } from './settings-nav'

/** 把当前路径对应到设置分类，用于标题下的引导说明 */
function currentSection(pathname: string) {
  return (
    settingsNavItems
      .filter((item) => item.href !== '/settings')
      .find((item) => pathname.startsWith(item.href)) ??
    settingsNavItems.find((item) => item.href === '/settings')!
  )
}

export function Settings() {
  const { pathname } = useLocation()
  const section = currentSection(pathname)

  return (
    <>
      {/* ===== Top Heading ===== */}
      <Header>
        <ThemeSwitch />
        <ProfileDropdown />
      </Header>

      <Main fixed>
        <div className='space-y-0.5'>
          <h1 className='text-2xl font-bold tracking-tight md:text-3xl'>
            设置
            <span className='ms-2 text-lg font-normal text-muted-foreground'>
              / {section.title}
            </span>
          </h1>
          <p className='text-muted-foreground'>{section.desc}</p>
        </div>
        <Separator className='my-4 lg:my-6' />
        <div className='flex flex-1 flex-col overflow-hidden'>
          <div className='pb-4'>
            <SettingsTabs />
          </div>
          <div className='flex w-full overflow-y-auto p-1'>
            <Outlet />
          </div>
        </div>
      </Main>
    </>
  )
}
