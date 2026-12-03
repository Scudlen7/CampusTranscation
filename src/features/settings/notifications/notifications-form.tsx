import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Bell, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { pb, type UsersRecord } from '@/lib/pb'
import { Switch } from '@/components/ui/switch'

export function NotificationsForm() {
  const user = pb.authStore.record as UsersRecord | null
  // muteWishMatch 为 true 表示关闭提醒；页面上展示的是「开启提醒」
  const [enabled, setEnabled] = useState(!(user?.muteWishMatch ?? false))
  const [saving, setSaving] = useState(false)

  async function toggle(nextEnabled: boolean) {
    const previous = enabled
    setEnabled(nextEnabled)
    setSaving(true)
    try {
      await pb
        .collection('users')
        .update(user!.id, { muteWishMatch: !nextEnabled })
      // 同步本地登录态，避免刷新后才生效
      await pb.collection('users').authRefresh()
      toast.success(nextEnabled ? '已开启许愿匹配提醒' : '已关闭许愿匹配提醒')
    } catch {
      setEnabled(previous)
      toast.error('保存失败，请重试')
    } finally {
      setSaving(false)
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
          checked={enabled}
          onCheckedChange={toggle}
          disabled={saving}
          aria-label='许愿匹配提醒'
        />
      </div>

      <div className='flex flex-row items-center justify-between gap-4 rounded-lg border p-4'>
        <div className='space-y-0.5'>
          <div className='flex items-center gap-2 text-base font-medium'>
            <Bell className='size-4 text-muted-foreground' />
            交易进展提醒
          </div>
          <p className='text-sm text-muted-foreground'>
            买家发起意向、卖家接受或完成交易的进展，可在
            <Link
              to='/my/orders'
              className='underline decoration-dashed underline-offset-4 hover:decoration-solid'
            >
              我的交易
            </Link>
            中查看；主动推送将在后续版本提供
          </p>
        </div>
        <Switch
          checked={false}
          disabled
          aria-label='交易进展提醒（即将推出）'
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
