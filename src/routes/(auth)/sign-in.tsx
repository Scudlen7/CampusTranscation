import { createFileRoute } from '@tanstack/react-router'
import { authSearch } from '@/features/auth/redirect'
import { SignIn } from '@/features/auth/sign-in'

export const Route = createFileRoute('/(auth)/sign-in')({
  component: SignIn,
  validateSearch: authSearch,
})
