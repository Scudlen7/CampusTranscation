import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { pageParam } from '@/lib/listing'
import { WISH_STATUSES } from '@/lib/pb'
import { MyWishes } from '@/features/wishes/my-wishes'

export const Route = createFileRoute('/_authenticated/my/wishes')({
  validateSearch: z.object({
    page: pageParam,
    status: z.enum(WISH_STATUSES).optional().catch(undefined),
  }),
  component: MyWishes,
})
