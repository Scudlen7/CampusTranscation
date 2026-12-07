import { createFileRoute, redirect } from '@tanstack/react-router'
import { hasActiveSession } from '@/lib/auth-session'
import { pb } from '@/lib/pb'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: ({ location }) => {
    if (!hasActiveSession()) {
      throw redirect({
        to: '/sign-in',
        search: { redirect: location.href },
      })
    }
    if (
      pb.authStore.record?.isAdmin === true &&
      !/^\/(admin|settings)(\/|$)/.test(location.pathname)
    ) {
      throw redirect({ to: '/admin', replace: true })
    }
  },
  component: AuthenticatedLayout,
})
