import {
  Bell,
  KeyRound,
  Monitor,
  Palette,
  UserCog,
  type LucideIcon,
} from 'lucide-react'

/**
 * 设置模块的唯一定义来源：
 * 左侧全局侧边栏（sidebar-data.ts）与设置页顶部的分段导航都读它，
 * 保证「设置」下的入口名称、顺序、路径完全一致。
 */
export type SettingsNavItem = {
  title: string
  href: string
  desc: string
  icon: LucideIcon
}

export const settingsNavItems: SettingsNavItem[] = [
  {
    title: '个人资料',
    href: '/settings',
    desc: '昵称、头像、校区与联系方式',
    icon: UserCog,
  },
  {
    title: '账号与密码',
    href: '/settings/account',
    desc: '登录密码与账号安全',
    icon: KeyRound,
  },
  {
    title: '外观',
    href: '/settings/appearance',
    desc: '主题与字体',
    icon: Palette,
  },
  {
    title: '通知',
    href: '/settings/notifications',
    desc: '许愿匹配与交易提醒',
    icon: Bell,
  },
  {
    title: '显示',
    href: '/settings/display',
    desc: '市场每页数量与默认排序',
    icon: Monitor,
  },
]
