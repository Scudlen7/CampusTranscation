import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { ItemForm } from '@/features/items/item-form'

const newItemSearchSchema = z.object({
  title: z.string().optional(),
  category: z.string().optional(),
})

export const Route = createFileRoute('/_authenticated/items/new')({
  component: function NewItemRoute() {
    const { title, category } = Route.useSearch()
    return <ItemForm prefillTitle={title} prefillCategory={category} />
  },
  validateSearch: newItemSearchSchema,
})
