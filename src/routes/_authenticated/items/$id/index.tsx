import { createFileRoute } from '@tanstack/react-router'
import { ItemDetail } from '@/features/items/detail'

function ItemDetailRoute() {
  const { id } = Route.useParams()
  return <ItemDetail key={id} id={id} />
}

export const Route = createFileRoute('/_authenticated/items/$id/')({
  component: ItemDetailRoute,
})
