import { ContentSection } from '../components/content-section'
import { AppearanceForm } from './appearance-form'

export function SettingsAppearance() {
  return (
    <ContentSection title='外观' desc='选择页面主题与字体，点选即刻生效'>
      <AppearanceForm />
    </ContentSection>
  )
}
