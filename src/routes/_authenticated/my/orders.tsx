import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { MyOrders } from '@/features/my/my-orders'

export const Route = createFileRoute('/_authenticated/my/orders')({
  validateSearch: z.object({
    tab: z.enum(['bought', 'sold']).optional().catch(undefined),
  }),
  component: function MyOrdersRoute() {
    const { tab } = Route.useSearch()
    const navigate = Route.useNavigate()
    return (
      <MyOrders
        tab={tab ?? 'bought'}
        onTabChange={(next) =>
          navigate({ search: { tab: next }, replace: true })
        }
      />
    )
  },
})
