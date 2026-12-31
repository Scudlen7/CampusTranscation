import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { pageParam } from '@/lib/listing'
import { MyFavorites } from '@/features/my/my-favorites'

export const Route = createFileRoute('/_authenticated/my/favorites')({
  validateSearch: z.object({ page: pageParam }),
  component: MyFavorites,
})
