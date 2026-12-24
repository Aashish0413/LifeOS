import { PageHeader } from '../../../components/layout/PageHeader'
import { EmptyState } from '../../../components/common/EmptyState'

export function RoutinesPage() {
  return (
    <div>
      <PageHeader title="Routines" description="Build consistency through small actions." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="panel p-5"><p className="text-sm font-medium">Morning and evening routines</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Daily and weekly frequency</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Streaks and completion history</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div>
      </div>
      <EmptyState title="Routines module is ready" description="Add the feature components in this module's components folder as you build it." />
    </div>
  )
}
