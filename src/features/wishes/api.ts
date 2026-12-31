import { useEffect } from 'react'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClientResponseError } from 'pocketbase'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import {
  categoryParam,
  listingFilter,
  pageParam,
  priceParam,
  titleParam,
} from '@/lib/listing'
import {
  pb,
  WISH_STATUS_LABELS,
  type ExpandNotification,
  type ExpandWish,
  type WishStatus,
  type WishesRecord,
} from '@/lib/pb'

export const wishesSearchSchema = z.object({
  wish: titleParam,
  create: z.boolean().optional().catch(undefined),
  q: titleParam,
  cat: categoryParam,
  budget: priceParam,
  page: pageParam,
})

// ---------------------------------------------------------------------------
// 许愿墙（公开浏览）
// ---------------------------------------------------------------------------

interface WishFilters {
  keyword?: string
  categoryId?: string
  page?: number
}

export const WISH_PAGE_SIZE = 12

export function useWishes(filters: WishFilters) {
  return useQuery({
    queryKey: ['wishes', filters],
    queryFn: ({ signal }) => {
      const parts = [
        "status = 'open'",
        'moderationHidden = false',
        ...listingFilter(filters.keyword, filters.categoryId),
      ]
      return pb
        .collection('wishes')
        .getList<ExpandWish>(filters.page ?? 1, WISH_PAGE_SIZE, {
          filter: parts.join(' && '),
          sort: '-created,-id',
          signal,
          expand: 'category',
        })
    },
  })
}

// ---------------------------------------------------------------------------
// 我的许愿
// ---------------------------------------------------------------------------

export function useMyWishes(page: number, status?: WishStatus) {
  const user = pb.authStore.record?.id
  return useQuery({
    queryKey: ['my-wishes', user, page, status],
    queryFn: ({ signal }) =>
      pb.collection('wishes').getList<ExpandWish>(page, WISH_PAGE_SIZE, {
        filter: pb.filter(
          'user = {:user}' + (status ? ' && status = {:status}' : ''),
          { user, status }
        ),
        sort: '-created,-id',
        signal,
        expand: 'category',
      }),
  })
}

interface WishFormValues {
  title: string
  description: string
  category?: string
  budgetMax: string
}

export function useSaveWish(wishId?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: WishFormValues) => {
      const category =
        values.category && values.category !== '__none__'
          ? values.category
          : null
      const payload = {
        title: values.title,
        description: values.description || '',
        category,
        budgetMax: values.budgetMax ? Number(values.budgetMax) : null,
      }
      return wishId
        ? pb.collection('wishes').update(wishId, payload)
        : pb.collection('wishes').create<WishesRecord>({
            ...payload,
            user: pb.authStore.record?.id,
            status: 'open',
          })
    },
    onSuccess: () => {
      toast.success(
        wishId ? '许愿已更新' : '许愿成功，有相关商品发布时会提醒你'
      )
      qc.invalidateQueries({ queryKey: ['my-wishes'] })
      qc.invalidateQueries({ queryKey: ['wishes'] })
    },
    onError: (error) => {
      if (pb.authStore.record?.marketRestricted && !wishId) {
        toast.error('你的账号当前处于交易受限状态，暂时无法发布许愿')
        return
      }
      toast.error(
        error instanceof ClientResponseError && error.status === 400
          ? error.message
          : '操作失败，请重试'
      )
    },
  })
}

export function useUpdateWishStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: WishStatus }) =>
      pb.collection('wishes').update(id, { status }),
    onSuccess: (_d, variables) => {
      toast.success(`许愿已标记为「${WISH_STATUS_LABELS[variables.status]}」`)
      qc.invalidateQueries({ queryKey: ['my-wishes'] })
      qc.invalidateQueries({ queryKey: ['wishes'] })
    },
    onError: () => toast.error('操作失败，请重试'),
  })
}

export function useDeleteWish() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => pb.collection('wishes').delete(id),
    onSuccess: () => {
      toast.success('许愿已删除')
      qc.invalidateQueries({ queryKey: ['my-wishes'] })
      qc.invalidateQueries({ queryKey: ['wishes'] })
    },
    onError: () => toast.error('删除失败，请重试'),
  })
}

// ---------------------------------------------------------------------------
// 通知（许愿匹配 / 交易进展 / 商品留言提醒）
// ---------------------------------------------------------------------------

export function useNotifications(open: boolean, page: number, unread: boolean) {
  const userId = useAuthStore((state) => state.auth.user?.id)
  return useQuery({
    queryKey: ['notifications', userId, page, unread],
    enabled: open && !!userId,
    refetchInterval: 30_000,
    queryFn: ({ signal }) =>
      pb.collection('notifications').getList<ExpandNotification>(page, 30, {
        signal,
        filter:
          pb.filter('user = {:user}', { user: userId }) +
          (unread ? ' && read = false' : ''),
        sort: '-created,-id',
        expand: 'wish,item,order',
      }),
  })
}

export function useUnreadNotificationCount() {
  const userId = useAuthStore((state) => state.auth.user?.id)
  return useQuery({
    queryKey: ['unread-notifications', userId],
    enabled: !!userId,
    refetchInterval: 30_000,
    queryFn: async () => {
      const result = await pb.collection('notifications').getList(1, 1, {
        filter: pb.filter('user = {:u} && read = false', {
          u: userId,
        }),
        fields: 'id',
      })
      return result.totalItems
    },
  })
}

export function useMarkNotificationRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      pb.collection('notifications').update(id, { read: true }),
    onError: () => toast.error('标记通知已读失败，请重试'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['unread-notifications'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () =>
      pb.send<{ updated: number }>('/api/notifications/read-all', {
        method: 'POST',
      }),
    onError: () => toast.error('标记通知已读失败，请重试'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['unread-notifications'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

/** 实时订阅：收到新通知时刷新列表与未读数 */
export function useNotificationRealtime() {
  const qc = useQueryClient()
  const userId = useAuthStore((state) =>
    state.auth.user?.isAdmin ? undefined : state.auth.user?.id
  )
  useEffect(() => {
    if (!userId) return
    let unsubscribe: (() => void) | undefined
    let disposed = false
    // 注意：subscribe 的第一个参数是主题（记录 ID 或 '*'），过滤条件要放在
    // options.filter 里；直接把过滤表达式当主题传入会导致订阅永远收不到事件
    pb.collection('notifications')
      .subscribe<ExpandNotification>(
        '*',
        (event) => {
          if (disposed || event.record.user !== userId) return
          qc.invalidateQueries({ queryKey: ['notifications', userId] })
          qc.invalidateQueries({ queryKey: ['unread-notifications', userId] })
          if (event.action !== 'create') return
          if (event.record.type === 'order_update') {
            qc.invalidateQueries({ queryKey: ['my-orders'] })
            qc.invalidateQueries({ queryKey: ['my-items'] })
            qc.invalidateQueries({ queryKey: ['market-items'] })
            qc.invalidateQueries({
              queryKey: ['item', event.record.item],
            })
            qc.invalidateQueries({
              queryKey: ['open-order', userId, event.record.item],
            })
          } else if (event.record.type === 'comment' && event.record.item) {
            qc.invalidateQueries({
              queryKey: ['item-comments', event.record.item],
            })
          }
          toast.info(event.record.message)
        },
        { filter: pb.filter('user = {:u}', { u: userId }) }
      )
      .then((fn) => {
        if (disposed) fn()
        else unsubscribe = fn
      })
      .catch(() => {
        /* 实时订阅失败不影响轮询刷新 */
      })
    return () => {
      disposed = true
      unsubscribe?.()
    }
  }, [qc, userId])
}
