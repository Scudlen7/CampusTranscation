import { createFileRoute } from '@tanstack/react-router'
import { authSearch } from '@/features/auth/redirect'
import { SignUp } from '@/features/auth/sign-up'

export const Route = createFileRoute('/(auth)/sign-up')({
  component: SignUp,
  validateSearch: authSearch,
})
