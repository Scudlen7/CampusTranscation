import { createFileRoute } from '@tanstack/react-router'
import { MyFavorites } from '@/features/my/my-favorites'

export const Route = createFileRoute('/_authenticated/my/favorites')({
  component: MyFavorites,
})
