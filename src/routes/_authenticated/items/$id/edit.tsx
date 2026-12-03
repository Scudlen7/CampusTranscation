import { createFileRoute } from '@tanstack/react-router'
import { ItemForm } from '@/features/items/item-form'

export const Route = createFileRoute('/_authenticated/items/$id/edit')({
  component: () => <ItemForm itemId={Route.useParams().id} />,
})
