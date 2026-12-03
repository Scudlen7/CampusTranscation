import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClientResponseError } from 'pocketbase'
import { toast } from 'sonner'
import {
  pb,
  WISH_STATUS_LABELS,
  type ExpandNotification,
  type ExpandWish,
  type WishStatus,
  type WishesRecord,
} from '@/lib/pb'

// ---------------------------------------------------------------------------
// 许愿墙（公开浏览）
// ---------------------------------------------------------------------------

export interface WishFilters {
  keyword?: string
  categoryId?: string
}

export function useWishes(filters: WishFilters) {
  return useQuery({
    queryKey: ['wishes', filters],
    queryFn: async () => {
      const parts = ["status = 'open'", 'moderationHidden = false']
      if (filters.keyword) {
        parts.push(
          pb.filter('(title ~ {:k} || description ~ {:k})', {
            k: filters.keyword,
          })
        )
      }
      if (filters.categoryId) {
        parts.push(`category = '${filters.categoryId}'`)
      }
      return pb.collection('wishes').getList<ExpandWish>(1, 100, {
        filter: parts.join(' && '),
        sort: '-created',
        expand: 'category',
      })
    },
  })
}

// ---------------------------------------------------------------------------
// 我的许愿
// ---------------------------------------------------------------------------

export function useMyWishes() {
  return useQuery({
    queryKey: ['my-wishes'],
    queryFn: async () =>
      pb.collection('wishes').getFullList<ExpandWish>({
        filter: `user = '${pb.authStore.record?.id}'`,
        sort: '-created',
        expand: 'category',
      }),
  })
}

export interface WishFormValues {
  title: string
  description: string
  category?: string
  budgetMax: string
}

export function useSaveWish(wishId?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: WishFormValues) => {
      const payload = {
        title: values.title,
        description: values.description || '',
        category: values.category || null,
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
// 通知（许愿匹配提醒）
// ---------------------------------------------------------------------------

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () =>
      pb.collection('notifications').getList<ExpandNotification>(1, 30, {
        filter: `user = '${pb.authStore.record?.id}'`,
        sort: '-created',
        expand: 'wish,item',
      }),
  })
}

export function useUnreadNotificationCount() {
  return useQuery({
    queryKey: ['unread-notifications'],
    queryFn: async () => {
      const result = await pb.collection('notifications').getList(1, 1, {
        filter: pb.filter('user = {:u} && read = false', {
          u: pb.authStore.record?.id,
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
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['unread-notifications'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const unread = await pb
        .collection('notifications')
        .getFullList<ExpandNotification>(200, {
          filter: `user = '${pb.authStore.record?.id}' && read = false`,
          fields: 'id',
        })
      await Promise.all(
        unread.map((n) =>
          pb.collection('notifications').update(n.id, { read: true })
        )
      )
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['unread-notifications'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

/** 实时订阅：收到新通知时刷新列表与未读数 */
export function useNotificationRealtime() {
  const qc = useQueryClient()
  const userId = pb.authStore.record?.id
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
          if (event.action !== 'create') return
          if (event.record.user !== userId) return
          qc.invalidateQueries({ queryKey: ['notifications'] })
          qc.invalidateQueries({ queryKey: ['unread-notifications'] })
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
