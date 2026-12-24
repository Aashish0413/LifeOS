import { PageHeader } from '../../../components/layout/PageHeader'
import { EmptyState } from '../../../components/common/EmptyState'

export function NotesPage() {
  return (
    <div>
      <PageHeader title="Notes" description="A home for ideas, study notes and journals." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="panel p-5"><p className="text-sm font-medium">Folders and tags</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Create and edit notes</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div><div className="panel p-5"><p className="text-sm font-medium">Search and filters</p><p className="mt-2 text-xs text-muted">Module area ready for implementation.</p></div>
      </div>
      <EmptyState title="Notes module is ready" description="Add the feature components in this module's components folder as you build it." />
    </div>
  )
}
