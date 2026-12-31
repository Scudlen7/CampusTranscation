import {
  Gift,
  Flag,
  MessagesSquare,
  ClipboardList,
  Handshake,
  Heart,
  Package,
  PackagePlus,
  Settings,
  ShoppingCart,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
} from 'lucide-react'
import { settingsNavItems } from '@/features/settings/settings-nav'
import { type SidebarData } from '../types'

export const adminSections = [
  { id: 'reports', title: '举报处理', icon: Flag },
  { id: 'users', title: '账户管理', icon: Users },
  { id: 'items', title: '商品管理', icon: Package },
  { id: 'wishes', title: '许愿管理', icon: Sparkles },
  { id: 'item_comments', title: '公开留言', icon: MessagesSquare },
  { id: 'orders', title: '交易意向', icon: Handshake },
  { id: 'history', title: '处置记录', icon: ClipboardList },
] as const

export const adminSidebarData: SidebarData = {
  navGroups: [
    {
      title: '平台管理',
      items: [
        { title: '平台概况', url: '/admin', icon: ShieldCheck },
        ...adminSections.map(({ id, title, icon }) => ({
          title,
          url: `/admin/${id}`,
          icon,
        })),
      ],
    },
  ],
}

export const sidebarData: SidebarData = {
  navGroups: [
    {
      title: '逛集市',
      items: [
        {
          title: '逛集市',
          url: '/',
          icon: Store,
        },
        {
          title: '发布闲置',
          url: '/items/new',
          icon: PackagePlus,
        },
        {
          title: '许愿墙',
          url: '/wishes',
          icon: Sparkles,
        },
      ],
    },
    {
      title: '我的',
      items: [
        {
          title: '我的发布',
          url: '/my/items',
          icon: Package,
        },
        {
          title: '我的收藏',
          url: '/my/favorites',
          icon: Heart,
        },
        {
          title: '我的交易',
          url: '/my/orders',
          icon: ShoppingCart,
        },
        {
          title: '我的许愿',
          url: '/my/wishes',
          icon: Gift,
        },
        { title: '我的举报', url: '/my/reports', icon: Flag },
      ],
    },
    {
      title: '其他',
      items: [
        {
          title: '设置',
          icon: Settings,
          // 与设置页内的分段导航共用同一份定义，保证名称与顺序一致
          items: settingsNavItems.map(({ title, href, icon }) => ({
            title,
            url: href,
            icon,
          })),
        },
      ],
    },
  ],
}
