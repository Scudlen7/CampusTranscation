import { ContentSection } from '../components/content-section'
import { ChangePasswordForm } from './account-form'

export function SettingsAccount() {
  return (
    <ContentSection
      title='账号与密码'
      desc='修改你的登录密码，建议定期更换以保证账号安全。'
    >
      <ChangePasswordForm />
    </ContentSection>
  )
}
