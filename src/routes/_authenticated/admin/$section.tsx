import { createFileRoute, notFound } from '@tanstack/react-router'
import { adminSections } from '@/components/layout/data/sidebar-data'
import { AdminDashboard } from '@/features/admin'

export const Route = createFileRoute('/_authenticated/admin/$section')({
  loader: ({ params }) => {
    const section = adminSections.find(({ id }) => id === params.section)
    if (!section) throw notFound()
    return { id: section.id, title: section.title }
  },
  component: function AdminSectionPage() {
    const { id, title } = Route.useLoaderData()
    return <AdminDashboard key={id} section={id} title={title} />
  },
})
