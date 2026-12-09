import { Link, useLocation } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { settingsNavItems } from '../settings-nav'

/**
 * 设置页内的分段导航：横向标签，作用范围仅限设置页，
 * 与左侧全局侧边栏的「设置」子项一一对应（同一份 settingsNavItems）。
 * 这样左侧是全局唯一的层级入口，右侧只负责在当前组内快速切换。
 */
export function SettingsTabs() {
  const { pathname } = useLocation()

  return (
    <nav
      aria-label='设置分类'
      className='-mx-1 flex gap-1 overflow-x-auto rounded-lg bg-muted/60 p-1'
    >
      {settingsNavItems.map(({ title, href, icon: Icon }) => {
        const active =
          pathname === href ||
          (href !== '/settings' && pathname.startsWith(`${href}/`))
        return (
          <Link
            key={href}
            to={href}
            // 「个人资料」指向 /settings，而其他分类都是它的子路径，
            // 必须精确匹配，否则任何设置子页都会把它一并点亮
            activeOptions={{ exact: true }}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              active
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className='size-4' />
            {title}
          </Link>
        )
      })}
    </nav>
  )
}
