import { createFileRoute } from '@tanstack/react-router'
import { MyOrders } from '@/features/my/my-orders'

export const Route = createFileRoute('/_authenticated/my/orders')({
  component: MyOrders,
})
