export function EmptyState({ title = 'Nothing here yet', description = 'Your content will appear here when you add it.' }: { title?: string; description?: string }) {
  return <div className="rounded-2xl border border-dashed border-[#dfe6dd] bg-[#fbfcfa] px-6 py-12 text-center"><p className="font-medium">{title}</p><p className="mt-2 text-sm text-muted">{description}</p></div>
}
