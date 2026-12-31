import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { pageParam } from '@/lib/listing'
import { ORDER_STATUSES } from '@/lib/pb'
import { MyOrders } from '@/features/my/my-orders'

export const Route = createFileRoute('/_authenticated/my/orders')({
  validateSearch: z.object({
    tab: z.enum(['bought', 'sold']).optional().catch(undefined),
    status: z.enum(ORDER_STATUSES).optional().catch(undefined),
    page: pageParam,
    order: z.string().min(1).max(64).optional().catch(undefined),
  }),
  component: MyOrders,
})
