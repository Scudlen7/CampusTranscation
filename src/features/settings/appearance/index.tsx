import { ContentSection } from '../components/content-section'
import { AppearanceForm } from './appearance-form'

export function SettingsAppearance() {
  return (
    <ContentSection title='外观' desc='选择页面的主题与字体，保存后立即生效'>
      <AppearanceForm />
    </ContentSection>
  )
}
