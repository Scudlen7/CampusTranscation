import { ContentSection } from '../components/content-section'
import { DisplayForm } from './display-form'

export function SettingsDisplay() {
  return (
    <ContentSection
      title='浏览设置'
      desc='调整市场页的显示方式，修改后立即生效'
    >
      <DisplayForm />
    </ContentSection>
  )
}
