import { ContentSection } from '../components/content-section'
import { ProfileForm } from './profile-form'

export function SettingsProfile() {
  return (
    <ContentSection
      title='个人资料'
      desc='昵称、头像与校区用于展示。电话和微信仅在卖家接受意向后向交易对方显示，交易结束后隐藏。'
    >
      <ProfileForm />
    </ContentSection>
  )
}
