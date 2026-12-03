import { SubNav } from '../../components/layout'
import { navigate, useRoute } from '../../lib/router'
import { ApiKeysSettings } from './api-keys'
import { AssistantSettings } from './assistant'
import { CliKeysSettings } from './cli-keys'
import { GeneralSettings } from './general'
import { InfrastructureSettings } from './infrastructure'
import { JwtSettings } from './jwt-keys'

const SECTIONS = [
  { id: 'general', label: 'General', component: GeneralSettings },
  { id: 'infrastructure', label: 'Infrastructure', component: InfrastructureSettings },
  { id: 'api-keys', label: 'API Keys', component: ApiKeysSettings },
  { id: 'cli-keys', label: 'CLI Keys', component: CliKeysSettings },
  { id: 'jwt', label: 'JWT Keys', component: JwtSettings },
  { id: 'assistant', label: 'Assistant', component: AssistantSettings },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

/** Project Settings: sectioned configuration behind /_/settings/<section>. */
export function SettingsPage() {
  const { section } = useRoute()
  const active: SectionId = SECTIONS.some((s) => s.id === section) ? (section as SectionId) : 'general'
  const Active = SECTIONS.find((s) => s.id === active)!.component

  return (
    <div className="flex h-full flex-col md:flex-row">
      <SubNav
        title="Project Settings"
        active={active}
        onSelect={(id) => navigate('settings', id)}
        groups={[{ items: SECTIONS.map((s) => ({ id: s.id, label: s.label })) }]}
      />
      <div className="min-w-0 flex-1 overflow-y-auto bg-[var(--color-background)]">
        <div className="mx-auto max-w-[912px] px-6 py-8 md:px-8 md:py-12">
          <h1 className="border-b border-[var(--color-primary-12)] pb-5 text-[clamp(27px,2.75vw,34px)] leading-[1.15] font-medium tracking-[-0.01em] text-[var(--color-primary-100)]">
            {SECTIONS.find((s) => s.id === active)!.label}
          </h1>
          <Active />
        </div>
      </div>
    </div>
  )
}
