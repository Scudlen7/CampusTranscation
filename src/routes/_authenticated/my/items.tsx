import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { pageParam } from '@/lib/listing'
import { ITEM_STATUSES } from '@/lib/pb'
import { MyItems } from '@/features/my/my-items'

export const Route = createFileRoute('/_authenticated/my/items')({
  validateSearch: z.object({
    page: pageParam,
    status: z.enum(ITEM_STATUSES).optional().catch(undefined),
  }),
  component: MyItems,
})
