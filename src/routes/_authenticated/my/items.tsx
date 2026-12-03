import { createFileRoute } from '@tanstack/react-router'
import { MyItems } from '@/features/my/my-items'

export const Route = createFileRoute('/_authenticated/my/items')({
  component: MyItems,
})
