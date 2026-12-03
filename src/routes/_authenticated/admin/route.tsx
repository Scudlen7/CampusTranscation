import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { pb } from '@/lib/pb'

export const Route = createFileRoute('/_authenticated/admin')({
  beforeLoad: () => {
    if (pb.authStore.record?.isAdmin !== true) {
      throw redirect({ to: '/403', replace: true })
    }
  },
  component: Outlet,
})
