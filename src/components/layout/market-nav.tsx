import { Link } from '@tanstack/react-router'
import { Heart, Plus, Store, Handshake, Sparkles } from 'lucide-react'
import { Logo } from '@/assets/logo'
import { Button } from '@/components/ui/button'
import { NavUser } from './nav-user'
import { NotificationsBell } from './notifications-bell'

const links = [
  { to: '/', title: '逛集市', icon: Store },
  { to: '/wishes', title: '许愿墙', icon: Sparkles },
  { to: '/items/new', title: '发布', icon: Plus },
  { to: '/my/orders', title: '我的交易', icon: Handshake },
  { to: '/my/favorites', title: '我的收藏', icon: Heart },
] as const

export function MarketNav() {
  return (
    <header className='sticky top-0 z-30 border-b bg-card'>
      <div className='market-width flex h-15 items-center gap-2 md:h-18 md:gap-4'>
        <Link
          to='/'
          className='flex shrink-0 items-center gap-2 rounded-md text-xl font-bold tracking-tight text-foreground'
        >
          <Logo aria-hidden='true' className='size-9' />
          校园集市
        </Link>
        <nav aria-label='主导航' className='market-nav'>
          {links.map(({ to, title, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: true, includeSearch: false }}
              className={to === '/items/new' ? 'md:hidden' : undefined}
            >
              <Icon
                className={
                  to === '/items/new' ? 'size-8 md:hidden' : 'size-5 md:hidden'
                }
              />
              {title}
            </Link>
          ))}
        </nav>
        <Button
          asChild
          className='ms-auto hidden h-10 rounded-full px-5 font-semibold md:inline-flex'
        >
          <Link to='/items/new'>
            <Plus className='size-5' /> 发布闲置
          </Link>
        </Button>
        <div className='flex shrink-0 items-center gap-2 max-md:ms-auto md:gap-3'>
          <NotificationsBell />
          <NavUser />
        </div>
      </div>
    </header>
  )
}
