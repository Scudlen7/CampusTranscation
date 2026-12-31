import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { categoryParam, titleParam } from '@/lib/listing'
import { ItemForm } from '@/features/items/item-form'

const newItemSearchSchema = z.object({
  title: titleParam,
  category: categoryParam,
})

export const Route = createFileRoute('/_authenticated/items/new')({
  component: function NewItemRoute() {
    const { title, category } = Route.useSearch()
    return <ItemForm prefillTitle={title} prefillCategory={category} />
  },
  validateSearch: newItemSearchSchema,
})
