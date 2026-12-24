import { PageHeader } from '../../../components/layout/PageHeader'
import { EmptyState } from '../../../components/common/EmptyState'

export function SettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" description="Shape LifeOS around your preferences." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="panel p-5"><p className="text-sm font-medium">Profile and appearance</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Notifications and privacy</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Security and data backup</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div>
      </div>
      <EmptyState title="Settings module is ready" description="Add the feature components in this module's components folder as you build it." />
    </div>
  )
}
