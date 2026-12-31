import { Link } from '@tanstack/react-router'
import { settingsNavItems } from '../settings-nav'

export function SettingsTabs() {
  return (
    <nav
      aria-label='设置分类'
      className='flex flex-wrap justify-between gap-0.5 sm:justify-start sm:gap-1 md:sticky md:top-24 md:flex-col'
    >
      {settingsNavItems.map(({ title, href, icon: Icon }) => (
        <Link
          key={href}
          to={href}
          activeOptions={{ exact: true }}
          className='inline-flex items-center gap-2.5 rounded-lg px-1 py-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-secondary aria-[current=page]:font-semibold aria-[current=page]:text-primary min-[360px]:px-2 min-[360px]:text-sm sm:px-3 md:px-4 md:py-3 md:text-base'
        >
          <Icon className='hidden size-4.5 md:inline' />
          {title}
        </Link>
      ))}
    </nav>
  )
}
