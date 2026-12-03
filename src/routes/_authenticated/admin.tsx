import { createFileRoute, redirect } from '@tanstack/react-router'
import { pb } from '@/lib/pb'
import { AdminDashboard } from '@/features/admin'

export const Route = createFileRoute('/_authenticated/admin')({
  beforeLoad: () => {
    if (pb.authStore.record?.isAdmin !== true) {
      throw redirect({ to: '/403', replace: true })
    }
  },
  component: AdminDashboard,
})
