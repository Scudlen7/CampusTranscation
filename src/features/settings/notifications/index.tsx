import { ContentSection } from '../components/content-section'
import { NotificationsForm } from './notifications-form'

export function SettingsNotifications() {
  return (
    <ContentSection title='通知' desc='决定在什么情况下收到站内提醒'>
      <NotificationsForm />
    </ContentSection>
  )
}
