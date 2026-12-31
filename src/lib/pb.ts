import PocketBase, { LocalAuthStore, type SendOptions } from 'pocketbase'

const PB_URL = import.meta.env.VITE_POCKETBASE_URL || 'http://127.0.0.1:8090'

const demo = import.meta.env.DEV && import.meta.env.VITE_CAMPUS_DEMO === '1'
export const pb = new PocketBase(
  PB_URL,
  demo ? new LocalAuthStore('campus-demo-auth') : undefined
)

// Each demo restart creates new accounts, invalidating tokens from the previous database.
if (demo) {
  const instance = import.meta.env.VITE_CAMPUS_DEMO_ID
  if (instance && localStorage.getItem('campus-demo-instance') !== instance) {
    pb.authStore.clear()
    localStorage.setItem('campus-demo-instance', instance)
  }
}
pb.autoCancellation(false)
pb.autoClearAuthStore(false)

/**
 * 会话失效时的补偿回调（401 兜底用）。
 * auth-store 里没有 pb 之外的外部依赖，注册放在 pb 模块可避开循环引用，
 * 同时保证 401 处理是**同步**完成的（authStore.token 立刻被清掉）。
 */
let onSessionRejected: (() => void) | undefined
export function registerSessionRejectedHandler(handler: () => void) {
  onSessionRejected = handler
}

pb.afterSend = (response, data, options?: SendOptions) => {
  // 旧请求返回 401 时，用户可能已经重新登录。
  if (
    response.status === 401 &&
    pb.authStore.token &&
    new Headers(options?.headers).get('Authorization') === pb.authStore.token
  ) {
    pb.authStore.clear()
    // 顺带清掉 zustand 里的 user，避免侧边栏残留已失效的账号
    onSessionRejected?.()
  }
  return data
}

// ---------------------------------------------------------------------------
// 类型定义（与 server/pb_migrations 中的集合结构对应）
// ---------------------------------------------------------------------------

export interface UsersRecord {
  id: string
  email: string
  name: string
  nickname: string
  phone: string
  wechat: string
  campus: string
  bio: string
  avatar: string
  isAdmin: boolean
  marketRestricted: boolean
  /** 是否关闭"许愿匹配提醒" */
  muteWishMatch: boolean
  /** 是否关闭"交易与留言提醒" */
  muteOrderUpdate: boolean
  created: string
  updated: string
}

/** 校区选项（与 server/pb_migrations 中的 users.campus 取值保持一致） */
export const CAMPUSES = ['普陀校区', '闵行校区', '滴水湖校区'] as const
export type Campus = (typeof CAMPUSES)[number]

export interface CategoryRecord {
  id: string
  name: string
  slug: string
  sort: number
}

export const ITEM_STATUSES = [
  'on_sale',
  'reserved',
  'sold',
  'off_shelf',
] as const
export type ItemStatus = (typeof ITEM_STATUSES)[number]

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  on_sale: '在售',
  reserved: '已预订',
  sold: '已售出',
  off_shelf: '已下架',
}

export const ITEM_CONDITIONS = [
  '全新',
  '几乎全新',
  '轻微使用痕迹',
  '明显使用痕迹',
] as const
export type ItemCondition = (typeof ITEM_CONDITIONS)[number]

export interface ItemsRecord {
  id: string
  title: string
  description: string
  price: number
  originalPrice: number
  condition: ItemCondition
  campus?: Campus | ''
  category: string // categories collection id
  seller: string // users collection id
  images: string[]
  location: string
  status: ItemStatus
  moderationHidden: boolean
  views: number
  created: string
  updated: string
}

export const ORDER_STATUSES = [
  'pending',
  'accepted',
  'completed',
  'cancelled',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: '待处理',
  accepted: '已接受',
  completed: '已完成',
  cancelled: '已取消',
}

export interface OrdersRecord {
  id: string
  item: string
  buyer: string
  seller: string
  price: number
  message: string
  status: OrderStatus
  created: string
  updated: string
}

export interface FavoritesRecord {
  id: string
  user: string
  item: string
  created: string
}

// ---------------------------------------------------------------------------
// 心仪许愿栏
// ---------------------------------------------------------------------------

export const WISH_STATUSES = ['open', 'fulfilled', 'closed'] as const
export type WishStatus = (typeof WISH_STATUSES)[number]

export const WISH_STATUS_LABELS: Record<WishStatus, string> = {
  open: '许愿中',
  fulfilled: '已实现',
  closed: '已关闭',
}

export interface WishesRecord {
  id: string
  title: string
  description: string
  category: string // categories collection id，可为空
  budgetMax: number
  user: string // users collection id
  status: WishStatus
  moderationHidden: boolean
  views: number
  created: string
  updated: string
}

export type NotificationType = 'wish_match' | 'order_update' | 'comment'

/** 站内通知（许愿匹配 / 交易进展 / 商品留言） */
export interface NotificationsRecord {
  id: string
  user: string
  type?: NotificationType
  wish?: string
  item: string
  order?: string
  message: string
  read: boolean
  created: string
  updated: string
}

/** 商品公开留言 */
export interface ItemCommentsRecord {
  id: string
  item: string
  user: string
  content: string
  moderationHidden: boolean
  created: string
  updated: string
}

type ListingProfile = Pick<
  UsersRecord,
  'id' | 'nickname' | 'avatar' | 'campus' | 'bio'
>
type TradeProfile = Pick<UsersRecord, 'id' | 'nickname'> &
  Partial<Pick<UsersRecord, 'phone' | 'wechat'>>

export const REPORT_KINDS = {
  items: '商品',
  wishes: '许愿',
  item_comments: '留言',
}
export const REPORT_STATUS_LABELS = {
  pending: '待核查',
  hidden: '已隐藏',
  dismissed: '已结案',
}
export interface ReportRecord {
  id: string
  kind: keyof typeof REPORT_KINDS
  target: string
  targetLabel: string
  reason: string
  status: keyof typeof REPORT_STATUS_LABELS
  created: string
  updated: string
  subject?: {
    id: string
    collectionName: string
    title: string
    description: string
    hidden: boolean
    images: string[]
    author: string
  }
}

export interface TradeMessage {
  id: string
  order: string
  sender: string
  content: string
  created: string
}

export type ExpandItemSeller = ItemsRecord & {
  sellerProfile?: ListingProfile
  expand?: { category?: CategoryRecord }
}
export type ExpandOrderRelations = OrdersRecord & {
  buyerProfile?: TradeProfile
  sellerProfile?: TradeProfile
  expand?: { item?: ItemsRecord }
}
export type ExpandFavoriteItem = FavoritesRecord & {
  expand: { item?: ExpandItemSeller }
}
/** 许愿（含许愿者公开资料、分类） */
export type ExpandWish = WishesRecord & {
  userProfile?: ListingProfile
  expand?: { category?: CategoryRecord }
}
/** 通知（含关联的许愿、商品与交易） */
export type ExpandNotification = NotificationsRecord & {
  expand?: {
    wish?: WishesRecord
    item?: ExpandItemSeller
    order?: OrdersRecord
  }
}
/** 商品留言（含留言者公开资料） */
export type ExpandItemComment = ItemCommentsRecord & {
  userProfile?: ListingProfile
}

// ---------------------------------------------------------------------------
// 工具函数
// ---------------------------------------------------------------------------

/** 获取文件完整 URL（带缩略图参数用于列表展示） */
export function pbFileUrl(
  record: { collectionId?: string; collectionName?: string; id: string },
  filename: string,
  opts?: { thumb?: string }
): string {
  const thumb = opts?.thumb
  const useOriginal = thumb === '600x600f' && filename.startsWith('compact_')
  return pb.files.getURL(record, filename, {
    thumb: useOriginal ? undefined : thumb,
  })
}

/** 可用于展示用户信息的宽松结构（兼容 authStore.record / AuthUser） */
type UserLike =
  | {
      nickname?: string
      name?: string
      email?: string
      avatar?: string
      id?: string
    }
  | null
  | undefined

/** 头像 URL（带缩略图） */
export function userAvatarUrl(user: UserLike): string | undefined {
  if (!user?.avatar || !user?.id) return undefined
  return pbFileUrl({ id: user.id, collectionName: 'users' }, user.avatar, {
    thumb: '100x100',
  })
}

/** 用户显示名：优先昵称 > 姓名 > 邮箱前缀 */
export function userDisplayName(user: UserLike): string {
  if (!user) return '未知用户'
  return user.nickname || user.name || (user.email?.split('@')[0] ?? '同学')
}

export function meetingPlace(campus?: string, location?: string) {
  if (campus && location?.startsWith(campus)) return location
  return [campus, location].filter(Boolean).join(' · ')
}

/** 价格格式化：¥ + 千分位 */
export function formatPrice(price: number): string {
  if (Number.isInteger(price)) {
    return `¥${price.toLocaleString('zh-CN')}`
  }
  return `¥${price.toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}`
}

/** 相对时间 */
export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(diff)) return ''
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes}分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}小时前`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}天前`
  const months = Math.floor(days / 30)
  if (days < 365) return `${Math.min(months, 11)}个月前`
  return `${Math.floor(months / 12)}年前`
}
