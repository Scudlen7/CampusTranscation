import { createFileRoute } from '@tanstack/react-router'
import { MyReports } from '@/features/my/my-reports'

export const Route = createFileRoute('/_authenticated/my/reports')({
  component: MyReports,
})
