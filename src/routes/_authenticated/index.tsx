import { createFileRoute } from '@tanstack/react-router'
import { Market, marketSearchSchema } from '@/features/market'

export const Route = createFileRoute('/_authenticated/')({
  component: Market,
  validateSearch: marketSearchSchema,
})
