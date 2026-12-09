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
  CAMPUSES,
  pb,
  type Campus,
  type CategoryRecord,
  type ExpandFavoriteItem,
  type ExpandItemComment,
  type ExpandItemSeller,
  type ExpandOrderRelations,
  type FavoritesRecord,
  type ItemCondition,
  type ItemsRecord,
  type OrderStatus,
} from '@/lib/pb'

export const marketSearchSchema = z.object({
  q: z.string().optional(),
  cat: z.string().optional(),
  campus: z.enum(CAMPUSES).optional().catch(undefined),
  cond: z.string().optional(),
  min: z.string().optional(),
  max: z.string().optional(),
  sort: z.string().optional(),
  page: z.number().int().positive().optional().catch(undefined),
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

interface MarketFilters {
  keyword?: string
  categoryId?: string
  campus?: Campus
  condition?: ItemCondition | 'all'
  minPrice?: number
  maxPrice?: number
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'popular'
  page?: number
}

function buildMarketFilter(f: MarketFilters): string {
  const parts = ["status = 'on_sale'", 'moderationHidden = false']
  if (f.keyword) {
    parts.push(
      pb.filter('(title ~ {:keyword} || description ~ {:keyword})', {
        keyword: f.keyword,
      })
    )
  }
  if (f.categoryId) {
    parts.push(pb.filter('category = {:category}', { category: f.categoryId }))
  }
  if (f.campus) {
    parts.push(pb.filter('campus = {:campus}', { campus: f.campus }))
  }
  if (f.condition && f.condition !== 'all') {
    parts.push(
      pb.filter('condition = {:condition}', { condition: f.condition })
    )
  }
  if (f.minPrice !== undefined && Number.isFinite(f.minPrice)) {
    parts.push(pb.filter('price >= {:minPrice}', { minPrice: f.minPrice }))
  }
  if (f.maxPrice !== undefined && Number.isFinite(f.maxPrice)) {
    parts.push(pb.filter('price <= {:maxPrice}', { maxPrice: f.maxPrice }))
  }
  return parts.join(' && ')
}

const SORT_MAP: Record<string, string> = {
  newest: '-created',
  price_asc: 'price',
  price_desc: '-price',
  popular: '-views',
}

const PAGE_SIZE = 12

export function useMarketItems(filters: MarketFilters, pageSize = PAGE_SIZE) {
  return useQuery({
    queryKey: ['market-items', filters, pageSize],
    queryFn: async () =>
      pb
        .collection('items')
        .getList<ExpandItemSeller>(filters.page ?? 1, pageSize, {
          filter: buildMarketFilter(filters),
          sort: SORT_MAP[filters.sort ?? 'newest'],
          expand: 'category',
        }),
  })
}

// ---------------------------------------------------------------------------
// 商品详情
// ---------------------------------------------------------------------------

export function useItem(id: string) {
  return useQuery({
    queryKey: ['item', id],
    queryFn: async () =>
      pb.collection('items').getOne<ExpandItemSeller>(id, {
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

export function useItemComments(itemId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['item-comments', itemId],
    enabled,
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
      return new Set(recs.map((r) => r.item))
    },
  })
}

export function useToggleFavorite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      itemId,
      favorited,
    }: {
      itemId: string
      favorited: boolean
    }) => {
      const userId = pb.authStore.record?.id as string
      if (favorited) {
        const existing = await pb
          .collection('favorites')
          .getFirstListItem<FavoritesRecord>(
            pb.filter('user = {:user} && item = {:item}', {
              user: userId,
              item: itemId,
            })
          )
        await pb.collection('favorites').delete(existing.id)
        return { favorited: false }
      }
      await pb.collection('favorites').create({ user: userId, item: itemId })
      return { favorited: true }
    },
    onSuccess: (res) => {
      toast.success(res.favorited ? '已加入收藏' : '已取消收藏')
      qc.invalidateQueries({ queryKey: ['my-favorite-ids'] })
      qc.invalidateQueries({ queryKey: ['my-favorites'] })
    },
    onError: (error: unknown) => {
      // 唯一索引：并发连点时第二次会创建失败，此时状态已同步，提示即可
      if (error instanceof ClientResponseError && error.status === 400) {
        toast.info('这件商品已在收藏夹里了')
        qc.invalidateQueries({ queryKey: ['my-favorite-ids'] })
        qc.invalidateQueries({ queryKey: ['my-favorites'] })
        return
      }
      toast.error('操作失败，请重试')
    },
  })
}

export function useMyFavorites() {
  return useQuery({
    queryKey: ['my-favorites'],
    queryFn: async () =>
      pb.collection('favorites').getList<ExpandFavoriteItem>(1, 60, {
        filter: pb.filter('user = {:user}', {
          user: pb.authStore.record?.id ?? '',
        }),
        sort: '-created',
        expand: 'item,item.category',
      }),
  })
}

// ---------------------------------------------------------------------------
// 我的发布
// ---------------------------------------------------------------------------

export function useMyItems() {
  return useQuery({
    queryKey: ['my-items'],
    queryFn: async () =>
      pb.collection('items').getFullList<ExpandItemSeller>({
        filter: pb.filter('seller = {:seller}', {
          seller: pb.authStore.record?.id ?? '',
        }),
        sort: '-created',
        expand: 'category',
      }),
  })
}

export function useDeleteItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => pb.collection('items').delete(id),
    onSuccess: () => {
      toast.success('商品已删除')
      qc.invalidateQueries({ queryKey: ['my-items'] })
      qc.invalidateQueries({ queryKey: ['market-items'] })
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
      return result.totalItems > 0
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

export function useMyOrders() {
  return useQuery({
    queryKey: ['my-orders'],
    queryFn: async () => {
      const uid = pb.authStore.record?.id ?? ''
      return pb.collection('orders').getList<ExpandOrderRelations>(1, 60, {
        filter: pb.filter('buyer = {:uid} || seller = {:uid}', { uid }),
        sort: '-created',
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
      const labels: Record<OrderStatus, string> = {
        pending: '待处理',
        accepted: '已接受',
        completed: '已完成',
        cancelled: '已取消',
      }
      toast.success(`订单已${labels[variables.status]}`)
      qc.invalidateQueries({ queryKey: ['my-orders'] })
      qc.invalidateQueries({ queryKey: ['my-items'] })
      qc.invalidateQueries({ queryKey: ['market-items'] })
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
