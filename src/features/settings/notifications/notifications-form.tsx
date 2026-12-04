import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Bell, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { pb } from '@/lib/pb'
import { Switch } from '@/components/ui/switch'

type Preference = 'muteWishMatch' | 'muteOrderUpdate'

export function NotificationsForm() {
  const user = useAuthStore((state) => state.auth.user)
  const [pending, setPending] = useState<{
    field: Preference
    enabled: boolean
  }>()

  async function toggle(field: Preference, enabled: boolean) {
    if (!user || pending) return
    setPending({ field, enabled })
    try {
      // PocketBase 会用保存结果更新当前账号的 authStore。
      await pb.collection('users').update(user.id, { [field]: !enabled })
      const label =
        field === 'muteWishMatch' ? '许愿匹配提醒' : '交易与留言提醒'
      toast.success(`已${enabled ? '开启' : '关闭'}${label}`)
    } catch {
      toast.error('保存失败，请重试')
    } finally {
      setPending(undefined)
    }
  }

  return (
    <div className='space-y-4'>
      <div className='flex flex-row items-center justify-between gap-4 rounded-lg border p-4'>
        <div className='space-y-0.5'>
          <div className='flex items-center gap-2 text-base font-medium'>
            <Sparkles className='size-4 text-primary' />
            许愿匹配提醒
          </div>
          <p className='text-sm text-muted-foreground'>
            卖家发布了与你许愿相关的商品时，通过页面顶部的铃铛提醒你
          </p>
        </div>
        <Switch
          checked={
            pending?.field === 'muteWishMatch'
              ? pending.enabled
              : !user?.muteWishMatch
          }
          onCheckedChange={(enabled) => toggle('muteWishMatch', enabled)}
          disabled={!user || !!pending}
          aria-label='许愿匹配提醒'
        />
      </div>

      <div className='flex flex-row items-center justify-between gap-4 rounded-lg border p-4'>
        <div className='space-y-0.5'>
          <div className='flex items-center gap-2 text-base font-medium'>
            <Bell className='size-4 text-primary' />
            交易与留言提醒
          </div>
          <p className='text-sm text-muted-foreground'>
            收到购买意向、意向状态变更或商品新留言时，通过页面顶部的铃铛提醒你。交易进展也可在
            <Link
              to='/my/orders'
              className='underline decoration-dashed underline-offset-4 hover:decoration-solid'
            >
              我的交易
            </Link>
            中查看
          </p>
        </div>
        <Switch
          checked={
            pending?.field === 'muteOrderUpdate'
              ? pending.enabled
              : !user?.muteOrderUpdate
          }
          onCheckedChange={(enabled) => toggle('muteOrderUpdate', enabled)}
          disabled={!user || !!pending}
          aria-label='交易与留言提醒'
        />
      </div>

      <p className='text-sm text-muted-foreground'>
        所有的许愿都可以在
        <Link
          to='/my/wishes'
          className='underline decoration-dashed underline-offset-4 hover:decoration-solid'
        >
          我的许愿
        </Link>
        中管理。
      </p>
    </div>
  )
}
