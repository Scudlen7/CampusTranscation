import { AuthLayout } from '../auth-layout'
import { SignUpForm } from './components/sign-up-form'

export function SignUp() {
  return (
    <AuthLayout mode='sign-up'>
      <SignUpForm />
    </AuthLayout>
  )
}
