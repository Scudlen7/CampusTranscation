import { Link } from '@tanstack/react-router'
import {
  BadgeCheck,
  ChevronDown,
  Gift,
  Flag,
  Check,
  ChevronsUpDown,
  Heart,
  LogOut,
  Package,
  Palette,
  Search,
  Settings,
  ShoppingCart,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { userAvatarUrl, userDisplayName } from '@/lib/pb'
import { cn } from '@/lib/utils'
import { useSearch } from '@/context/search-provider'
import { THEME_LABELS, useTheme, type Theme } from '@/context/theme-provider'
import useDialogState from '@/hooks/use-dialog-state'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SidebarMenuButton } from '@/components/ui/sidebar'
import { SignOutDialog } from '@/components/sign-out-dialog'

export function NavUser() {
  const [open, setOpen] = useDialogState()
  const { setOpen: setCommandOpen } = useSearch()
  const { auth } = useAuthStore()
  const { theme, resolvedTheme, setTheme } = useTheme()
  const user = auth.user
  const displayName = userDisplayName(user)
  const avatarUrl = userAvatarUrl(user)

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          {user?.isAdmin ? (
            <SidebarMenuButton
              size='lg'
              className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'
            >
              <Avatar className='h-8 w-8 rounded-lg'>
                {avatarUrl ? (
                  <AvatarImage src={avatarUrl} alt={displayName} />
                ) : null}
                <AvatarFallback className='rounded-lg'>
                  {displayName.slice(0, 1)}
                </AvatarFallback>
              </Avatar>
              <div className='grid flex-1 text-start text-sm leading-tight'>
                <span className='truncate font-semibold'>{displayName}</span>
                <span className='truncate text-xs'>{user?.email}</span>
              </div>
              <ChevronsUpDown className='ms-auto size-4' />
            </SidebarMenuButton>
          ) : (
            <button
              aria-label={displayName + '，个人菜单'}
              className='flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-full hover:bg-muted'
            >
              <Avatar className='size-9'>
                {avatarUrl && <AvatarImage src={avatarUrl} alt='' />}
                <AvatarFallback className='bg-accent text-sm font-bold text-primary'>
                  {displayName.slice(0, 1)}
                </AvatarFallback>
              </Avatar>
              <ChevronDown className='hidden size-4 text-muted-foreground lg:block' />
            </button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          navigationLabel='个人导航'
          aria-label='个人菜单'
          className='w-(--radix-dropdown-menu-trigger-width) max-w-[calc(100vw-1rem)] min-w-56 rounded-lg'
          side={user?.isAdmin ? 'right' : 'bottom'}
          align='end'
          sideOffset={4}
        >
          <DropdownMenuLabel className='p-0 font-normal'>
            <div className='flex items-center gap-2 px-1 py-1.5 text-start text-sm'>
              <Avatar className='h-8 w-8 rounded-lg'>
                {avatarUrl ? (
                  <AvatarImage src={avatarUrl} alt={displayName} />
                ) : null}
                <AvatarFallback className='rounded-lg'>
                  {displayName.slice(0, 1)}
                </AvatarFallback>
              </Avatar>
              <div className='grid flex-1 text-start text-sm leading-tight'>
                <span className='truncate font-semibold'>{displayName}</span>
                <span className='truncate text-xs'>{user?.email}</span>
              </div>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {!user?.isAdmin && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                  <Link to='/my/items'>
                    <Package />
                    我的发布
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to='/my/wishes'>
                    <Gift />
                    我的许愿
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to='/my/favorites'>
                    <Heart />
                    我的收藏
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to='/my/orders'>
                    <ShoppingCart />
                    我的交易
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to='/my/reports'>
                    <Flag />
                    我的举报
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Link to='/settings'>
                <BadgeCheck />
                个人资料
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to='/settings/account'>
                <Settings />
                账号与密码
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setCommandOpen(true)}>
              <Search />
              快捷搜索
              <kbd className='ms-auto hidden text-xs text-muted-foreground md:block'>
                Ctrl / ⌘ K
              </kbd>
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Palette />
                主题
                <span className='ms-auto text-xs text-muted-foreground'>
                  {THEME_LABELS[theme === 'system' ? resolvedTheme : theme]}
                </span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className='min-w-40'>
                {(Object.keys(THEME_LABELS) as Theme[]).map((value) => (
                  <DropdownMenuItem
                    key={value}
                    className='py-2'
                    onClick={() => setTheme(value)}
                  >
                    {THEME_LABELS[value]}
                    <Check
                      className={cn(
                        'ms-auto size-4',
                        theme === value ? '' : 'invisible'
                      )}
                    />
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant='destructive' onClick={() => setOpen(true)}>
            <LogOut />
            退出登录
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SignOutDialog open={!!open} onOpenChange={setOpen} />
    </>
  )
}
