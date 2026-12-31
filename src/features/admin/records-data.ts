import {
  ITEM_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  WISH_STATUS_LABELS,
  REPORT_STATUS_LABELS,
  type ExpandItemComment,
  type ReportRecord,
  type ExpandItemSeller,
  type ExpandWish,
  type OrdersRecord,
  type UsersRecord,
} from '@/lib/pb'

export type AdminSection =
  | 'users'
  | 'items'
  | 'wishes'
  | 'orders'
  | 'history'
  | 'reports'
  | 'item_comments'

type Account = Pick<
  UsersRecord,
  'id' | 'email' | 'nickname' | 'name' | 'campus' | 'isAdmin' | 'created'
> & {
  marketRestricted: boolean
}
type Trade = Pick<
  OrdersRecord,
  'id' | 'status' | 'message' | 'price' | 'created' | 'updated'
> & {
  itemId: string
  itemTitle: string
  buyerName: string
  buyerId: string
  sellerName: string
  sellerId: string
}
type History = {
  id: string
  actorName: string
  actor: string
  target: string
  targetLabel: string
  kind: Exclude<AdminSection, 'history'>
  created: string
  action: AdminAction
  reason: string
}
export type AdminRecord =
  | Account
  | ExpandItemComment
  | ReportRecord
  | Trade
  | History
  | ExpandItemSeller
  | ExpandWish

export const actionLabels = {
  hide: '隐藏',
  restore: '恢复展示',
  restrict: '限制账号',
  unrestrict: '解除限制',
  cancel: '取消意向',
  dismiss: '结束核查',
}
export type AdminAction = keyof typeof actionLabels

export const actionDescriptions: Record<AdminAction, string> = {
  hide: '将隐藏公开内容，已接受的交易仍可处理。',
  dismiss: '将这条举报标记为已结案，保留内容当前的展示状态。',
  restore: '内容将按原有状态恢复展示。',
  restrict:
    '账号将暂停发布商品、发布许愿和发起新购买意向。仍可登录和处理已有交易。',
  unrestrict: '账号将恢复发布和发起购买意向的权限。',
  cancel: '这笔意向将标记为已取消。若它占用了商品预订，系统会同步释放。',
}

const visibility = { hidden: '已隐藏', visible: '未隐藏' }
export const recordLists: Record<
  AdminSection,
  {
    collection: string
    search: string[]
    placeholder: string
    filters: Record<string, string>
  }
> = {
  reports: {
    collection: 'reports',
    search: ['targetLabel', 'reason', 'target', 'id'],
    placeholder: '举报对象、原因或编号',
    filters: REPORT_STATUS_LABELS,
  },
  item_comments: {
    collection: 'item_comments',
    search: ['content', 'user', 'item', 'id'],
    placeholder: '留言、作者或商品 ID',
    filters: visibility,
  },
  users: {
    collection: 'admin_accounts',
    search: ['email', 'nickname', 'name', 'id'],
    placeholder: '邮箱、姓名或账号 ID',
    filters: { restricted: '已限制', active: '正常账号', admin: '管理员' },
  },
  items: {
    collection: 'items',
    search: ['title', 'description', 'id', 'seller'],
    placeholder: '标题、描述或卖家 ID',
    filters: { ...visibility, ...ITEM_STATUS_LABELS },
  },
  wishes: {
    collection: 'wishes',
    search: ['title', 'description', 'id', 'user'],
    placeholder: '标题、描述或发布者 ID',
    filters: { ...visibility, ...WISH_STATUS_LABELS },
  },
  orders: {
    collection: 'admin_trades',
    search: [
      'id',
      'itemTitle',
      'buyerName',
      'sellerName',
      'buyerId',
      'sellerId',
    ],
    placeholder: '商品、买卖方或意向 ID',
    filters: ORDER_STATUS_LABELS,
  },
  history: {
    collection: 'admin_actions',
    search: ['targetLabel', 'reason', 'actorName', 'target'],
    placeholder: '对象、原因或管理员',
    filters: actionLabels,
  },
}

export const filters: Record<string, string> = {
  hidden: 'moderationHidden = true',
  visible: 'moderationHidden = false',
  restricted: 'marketRestricted = true',
  active: 'marketRestricted = false && isAdmin = false',
  admin: 'isAdmin = true',
}

export const dateTime = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
