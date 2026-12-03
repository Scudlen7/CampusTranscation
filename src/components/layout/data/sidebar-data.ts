import {
  Gift,
  Heart,
  Package,
  PackagePlus,
  Settings,
  ShoppingCart,
  Sparkles,
  Store,
  UserCog,
} from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  navGroups: [
    {
      title: '逛集市',
      items: [
        {
          title: '市场',
          url: '/',
          icon: Store,
        },
        {
          title: '发布商品',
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
      ],
    },
    {
      title: '其他',
      items: [
        {
          title: '设置',
          icon: Settings,
          items: [
            {
              title: '个人资料',
              url: '/settings',
              icon: UserCog,
            },
            {
              title: '账号设置',
              url: '/settings/account',
              icon: Settings,
            },
          ],
        },
      ],
    },
  ],
}
