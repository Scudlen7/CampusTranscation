import { createFileRoute } from '@tanstack/react-router'
import { Wishes } from '@/features/wishes'
import { wishesSearchSchema } from '@/features/wishes/api'

export const Route = createFileRoute('/_authenticated/wishes/')({
  component: Wishes,
  validateSearch: wishesSearchSchema,
})
