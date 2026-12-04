import { createFileRoute } from '@tanstack/react-router'
import { Market } from '@/features/market'
import { marketSearchSchema } from '@/features/market/api'

export const Route = createFileRoute('/_authenticated/')({
  component: Market,
  validateSearch: marketSearchSchema,
})
