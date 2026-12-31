import { Link } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { Logo } from '@/assets/logo'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/components/ui/sidebar'

export function AppTitle() {
  const { setOpenMobile, isMobile } = useSidebar()
  return (
    <div className='flex min-h-14 items-center gap-2 px-2 group-data-[collapsible=icon]:px-0'>
      <Link
        to='/admin'
        onClick={() => setOpenMobile(false)}
        className='flex min-w-0 flex-1 items-center gap-2 rounded-md'
      >
        <Logo className='size-9 shrink-0 group-data-[collapsible=icon]:size-8' />
        <span className='grid min-w-0 gap-0.5 group-data-[collapsible=icon]:sr-only'>
          <span className='truncate text-lg leading-tight font-bold'>
            校园集市
          </span>
          <span className='text-xs text-muted-foreground'>平台管理后台</span>
        </span>
      </Link>
      {isMobile && (
        <Button
          variant='ghost'
          size='icon'
          aria-label='关闭侧边栏'
          onClick={() => setOpenMobile(false)}
        >
          <X />
        </Button>
      )}
    </div>
  )
}
