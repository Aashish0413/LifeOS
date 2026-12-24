import { PageHeader } from '../../../components/layout/PageHeader'
import { EmptyState } from '../../../components/common/EmptyState'

export function DashboardPage() {
  return (
    <div>
      <PageHeader title="Dashboard" description="Your day, with room to breathe." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="panel p-5"><p className="text-sm font-medium">Today's tasks</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Today's schedule</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Quick actions</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div>
      </div>
      <EmptyState title="Dashboard module is ready" description="Add the feature components in this module's components folder as you build it." />
    </div>
  )
}
