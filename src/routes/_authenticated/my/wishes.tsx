import { createFileRoute } from '@tanstack/react-router'
import { MyWishes } from '@/features/wishes/my-wishes'

export const Route = createFileRoute('/_authenticated/my/wishes')({
  component: MyWishes,
})
