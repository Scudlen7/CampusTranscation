import { createFileRoute } from '@tanstack/react-router'
import { Wishes, wishesSearchSchema } from '@/features/wishes'

export const Route = createFileRoute('/_authenticated/wishes/')({
  component: Wishes,
  validateSearch: wishesSearchSchema,
})
