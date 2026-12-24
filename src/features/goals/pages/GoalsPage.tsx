import { PageHeader } from '../../../components/layout/PageHeader'
import { EmptyState } from '../../../components/common/EmptyState'

export function GoalsPage() {
  return (
    <div>
      <PageHeader title="Goals" description="Keep meaningful goals moving forward." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="panel p-5"><p className="text-sm font-medium">Short-term and long-term goals</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Milestones and target dates</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Progress tracking</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div>
      </div>
      <EmptyState title="Goals module is ready" description="Add the feature components in this module's components folder as you build it." />
    </div>
  )
}
