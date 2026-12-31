import { useSearch } from '@tanstack/react-router'
import { AuthLayout } from '../auth-layout'
import { SignUpForm } from './components/sign-up-form'

export function SignUp() {
  const { redirect } = useSearch({ from: '/(auth)/sign-up' })
  return (
    <AuthLayout mode='sign-up' redirectTo={redirect}>
      <SignUpForm redirectTo={redirect} />
    </AuthLayout>
  )
}
