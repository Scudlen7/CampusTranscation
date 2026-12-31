import { z } from 'zod'
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { ClientResponseError } from 'pocketbase'
import { toast } from 'sonner'
import {
  categoryParam,
  listingFilter,
  pageParam,
  priceParam,
  titleParam,
} from '@/lib/listing'
import {
  CAMPUSES,
  ITEM_CONDITIONS,
  ORDER_STATUS_LABELS,
  pb,
  type CategoryRecord,
  type ExpandFavoriteItem,
  type ExpandItemComment,
  type ExpandItemSeller,
  type ExpandOrderRelations,
  type FavoritesRecord,
  type ItemsRecord,
  type ItemStatus,
  type OrderStatus,
} from '@/lib/pb'

export const marketSearchSchema = z.object({
  q: titleParam,
  cat: categoryParam,
  campus: z.enum(CAMPUSES).optional().catch(undefined),
  cond: z.enum(ITEM_CONDITIONS).optional().catch(undefined),
  min: priceParam,
  max: priceParam,
  sort: z
    .enum(['newest', 'price_asc', 'price_desc', 'popular'])
    .optional()
    .catch(undefined),
  page: pageParam,
})

export type MarketSearch = z.infer<typeof marketSearchSchema>

// ---------------------------------------------------------------------------
// 分类
// ---------------------------------------------------------------------------

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () =>
      pb.collection('categories').getFullList<CategoryRecord>({
        sort: 'sort',
      }),
    staleTime: 5 * 60 * 1000,
  })
}

// ---------------------------------------------------------------------------
// 市场列表
// ---------------------------------------------------------------------------

function buildMarketFilter(f: MarketSearch): string {
  const parts = ["status = 'on_sale'", 'moderationHidden = false']
  parts.push(...listingFilter(f.q, f.cat))
  if (f.campus)
    parts.push(pb.filter('campus = {:campus}', { campus: f.campus }))
  if (f.cond) parts.push(pb.filter('condition = {:cond}', { cond: f.cond }))
  if (f.min) parts.push(pb.filter('price >= {:min}', { min: Number(f.min) }))
  if (f.max) parts.push(pb.filter('price <= {:max}', { max: Number(f.max) }))
  return parts.join(' && ')
}

const SORT_MAP = {
  newest: '-created,-id',
  price_asc: 'price,-created,-id',
  price_desc: '-price,-created,-id',
  popular: '-views,-created,-id',
}

const PAGE_SIZE = 12

export function useMarketItems(filters: MarketSearch, pageSize = PAGE_SIZE) {
  return useQuery({
    queryKey: ['market-items', filters, pageSize],
    queryFn: ({ signal }) =>
      pb
        .collection('items')
        .getList<ExpandItemSeller>(filters.page ?? 1, pageSize, {
          signal,
          filter: buildMarketFilter(filters),
          sort: SORT_MAP[filters.sort ?? 'newest'],
        }),
  })
}

// ---------------------------------------------------------------------------
// 商品详情
// ---------------------------------------------------------------------------

export function useItem(id: string) {
  return useQuery({
    queryKey: ['item', id],
    enabled: !!id,
    queryFn: ({ signal }) =>
      pb.collection('items').getOne<ExpandItemSeller>(id, {
        signal,
        expand: 'category',
      }),
    retry: 1,
  })
}

export function useTrackView(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () =>
      pb.send<{ views: number }>(`/api/market/items/${id}/view`, {
        method: 'POST',
      }),
    onSuccess: ({ views }) => {
      qc.setQueryData<ExpandItemSeller>(['item', id], (item) =>
        item ? { ...item, views: Math.max(item.views, views) } : item
      )
    },
    // 计数失败不影响已加载的详情。
    onError: () => {},
  })
}

// ---------------------------------------------------------------------------
// 商品公开留言
// ---------------------------------------------------------------------------

export function useItemComments(itemId: string) {
  return useInfiniteQuery({
    queryKey: ['item-comments', itemId],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) =>
      pb.collection('item_comments').getList<ExpandItemComment>(pageParam, 50, {
        filter: pb.filter('item = {:item}', { item: itemId }),
        sort: '-created,-id',
        signal,
      }),
    getNextPageParam: ({ page, totalPages }) =>
      page < totalPages ? page + 1 : undefined,
  })
}

export function useCreateItemComment(itemId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (content: string) =>
      pb.collection('item_comments').create({
        item: itemId,
        user: pb.authStore.record?.id,
        content,
      }),
    onSuccess: () => {
      toast.success('留言已发送')
      qc.invalidateQueries({ queryKey: ['item-comments', itemId] })
    },
    onError: (error) => {
      if (pb.authStore.record?.marketRestricted) {
        toast.error('你的账号当前处于交易受限状态，暂不可发表留言')
        return
      }
      toast.error(
        error instanceof ClientResponseError && error.status === 400
          ? error.message
          : '留言发送失败，请重试'
      )
    },
  })
}

export function useDeleteItemComment(itemId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (commentId: string) =>
      pb.collection('item_comments').delete(commentId),
    onSuccess: () => {
      toast.success('留言已删除')
      qc.invalidateQueries({ queryKey: ['item-comments', itemId] })
    },
    onError: () => toast.error('删除失败，请重试'),
  })
}

// ---------------------------------------------------------------------------
// 收藏
// ---------------------------------------------------------------------------

export function useMyFavoriteIds() {
  return useQuery({
    queryKey: ['my-favorite-ids'],
    queryFn: async () => {
      const recs = await pb
        .collection('favorites')
        .getFullList<FavoritesRecord>({
          filter: pb.filter('user = {:user}', {
            user: pb.authStore.record?.id ?? '',
          }),
          fields: 'id,item',
        })
      return new Map(recs.map((r) => [r.item, r.id]))
    },
  })
}

export function useToggleFavorite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      itemId,
      favoriteId,
    }: {
      itemId: string
      favoriteId?: string
    }) => {
      if (favoriteId) return pb.collection('favorites').delete(favoriteId)
      await pb
        .collection('favorites')
        .create({ user: pb.authStore.record?.id, item: itemId })
    },
    onError: () => toast.error('收藏状态未同步，请刷新后重试'),
    onSettled: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['my-favorite-ids'] }),
        qc.invalidateQueries({ queryKey: ['my-favorites'] }),
      ])
    },
  })
}

export function useMyFavorites(page: number) {
  return useQuery({
    queryKey: ['my-favorites', page],
    queryFn: ({ signal }) =>
      pb.collection('favorites').getList<ExpandFavoriteItem>(page, PAGE_SIZE, {
        signal,
        filter: pb.filter('user = {:user}', {
          user: pb.authStore.record?.id ?? '',
        }),
        sort: '-created,-id',
        expand: 'item,item.category',
      }),
  })
}

// ---------------------------------------------------------------------------
// 我的发布
// ---------------------------------------------------------------------------

export function useMyItems(page: number, status?: ItemStatus) {
  const seller = pb.authStore.record?.id
  return useQuery({
    queryKey: ['my-items', seller, page, status],
    queryFn: ({ signal }) =>
      pb.collection('items').getList<ExpandItemSeller>(page, PAGE_SIZE, {
        filter: pb.filter(
          'seller = {:seller}' + (status ? ' && status = {:status}' : ''),
          { seller, status }
        ),
        sort: '-created,-id',
        signal,
        expand: 'category',
      }),
  })
}

export function useDeleteItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => pb.collection('items').delete(id),
    onSuccess: (_result, id) => {
      toast.success('商品已删除')
      qc.invalidateQueries({ queryKey: ['my-orders'] })
      qc.removeQueries({ queryKey: ['item', id] })
      qc.invalidateQueries({ queryKey: ['my-favorite-ids'] })
      qc.invalidateQueries({ queryKey: ['my-items'] })
      qc.invalidateQueries({ queryKey: ['market-items'] })
      qc.invalidateQueries({ queryKey: ['my-favorites'] })
    },
    onError: (error) =>
      toast.error(
        error instanceof ClientResponseError && error.status === 400
          ? error.message
          : '删除失败，请重试'
      ),
  })
}

export function useUpdateItemStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string
      status: ItemsRecord['status']
    }) => pb.collection('items').update(id, { status }),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.status === 'sold'
          ? '已标记为已售，待处理的购买意向已自动结束'
          : '状态已更新'
      )
      qc.invalidateQueries({ queryKey: ['my-items'] })
      qc.invalidateQueries({ queryKey: ['market-items'] })
      qc.invalidateQueries({ queryKey: ['my-favorites'] })
      qc.invalidateQueries({ queryKey: ['item'] })
      // 标记已售会连带把待处理意向改成已取消，交易列表与通知都要刷新
      qc.invalidateQueries({ queryKey: ['my-orders'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
      qc.invalidateQueries({ queryKey: ['unread-notifications'] })
    },
    onError: (error) =>
      toast.error(
        error instanceof ClientResponseError && error.status === 400
          ? error.message
          : '操作失败，请重试'
      ),
  })
}

// ---------------------------------------------------------------------------
// 订单（交易）
// ---------------------------------------------------------------------------

export function useOpenOrder(itemId: string, enabled: boolean) {
  const buyer = pb.authStore.record?.id
  return useQuery({
    queryKey: ['open-order', buyer, itemId],
    enabled: enabled && !!buyer,
    queryFn: async () => {
      const result = await pb.collection('orders').getList(1, 1, {
        filter: pb.filter(
          "item = {:item} && buyer = {:buyer} && (status = 'pending' || status = 'accepted')",
          {
            item: itemId,
            buyer,
          }
        ),
        fields: 'id',
      })
      return result.items[0]?.id ?? null
    },
  })
}

export function useCreateOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      item,
      message,
    }: {
      item: ExpandItemSeller
      message: string
    }) => {
      return pb.collection('orders').create({
        item: item.id,
        buyer: pb.authStore.record?.id,
        seller: item.seller,
        price: item.price,
        message,
        status: 'pending',
      })
    },
    onSuccess: () => {
      toast.success('已向卖家发送购买意向，请在「我的交易」查看进展')
      qc.invalidateQueries({ queryKey: ['my-orders'] })
      qc.invalidateQueries({ queryKey: ['open-order'] })
    },
    onError: (error) => {
      if (pb.authStore.record?.marketRestricted) {
        toast.error('你的账号当前处于交易受限状态，暂不可发起新购买意向')
      } else {
        toast.error(
          error instanceof ClientResponseError && error.status === 400
            ? error.message
            : '下单失败，请重试'
        )
      }
      qc.invalidateQueries({ queryKey: ['open-order'] })
      qc.invalidateQueries({ queryKey: ['item'] })
    },
  })
}

export type OrderTab = 'bought' | 'sold'

export function useMyOrders(
  tab: OrderTab,
  page: number,
  status?: OrderStatus,
  order?: string
) {
  const uid = pb.authStore.record?.id
  return useQuery({
    queryKey: ['my-orders', uid, tab, page, status, order],
    gcTime: 0,
    refetchInterval: 30000,
    queryFn: ({ signal }) => {
      const fields = [
        pb.filter(tab === 'bought' ? 'buyer = {:uid}' : 'seller = {:uid}', {
          uid,
        }),
      ]
      if (status) fields.push(pb.filter('status = {:status}', { status }))
      if (order) fields.push(pb.filter('id = {:order}', { order }))
      return pb
        .collection('orders')
        .getList<ExpandOrderRelations>(page, PAGE_SIZE, {
          filter: fields.join(' && '),
          signal,
          sort: '-created,-id',
          expand: 'item',
        })
    },
  })
}

export function useUpdateOrderStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      order,
      status,
    }: {
      order: ExpandOrderRelations
      status: OrderStatus
    }) => pb.collection('orders').update(order.id, { status }),
    onSuccess: (_d, variables) => {
      toast.success(`交易${ORDER_STATUS_LABELS[variables.status]}`)
      qc.invalidateQueries({ queryKey: ['my-orders'] })
      qc.invalidateQueries({ queryKey: ['my-items'] })
      qc.invalidateQueries({ queryKey: ['market-items'] })
      qc.invalidateQueries({ queryKey: ['my-favorites'] })
      qc.invalidateQueries({ queryKey: ['open-order'] })
      qc.invalidateQueries({ queryKey: ['item'] })
    },
    onError: (error) => {
      toast.error(
        error instanceof ClientResponseError && error.status === 400
          ? error.message
          : '操作失败，请重试'
      )
      qc.invalidateQueries({ queryKey: ['my-orders'] })
    },
  })
}
