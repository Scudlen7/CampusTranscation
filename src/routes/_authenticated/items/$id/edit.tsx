import { createFileRoute } from '@tanstack/react-router'
import { ItemForm } from '@/features/items/item-form'

function EditItemRoute() {
  const { id } = Route.useParams()
  return <ItemForm key={id} itemId={id} />
}

export const Route = createFileRoute('/_authenticated/items/$id/edit')({
  component: EditItemRoute,
})
