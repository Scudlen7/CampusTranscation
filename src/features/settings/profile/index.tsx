import { ContentSection } from '../components/content-section'
import { ProfileForm } from './profile-form'

export function SettingsProfile() {
  return (
    <ContentSection
      title='个人资料'
      desc='其他同学在集市里看到的就是这些信息。'
    >
      <ProfileForm />
    </ContentSection>
  )
}
