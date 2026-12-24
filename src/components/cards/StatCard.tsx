type Props = { label: string; value: string; hint?: string }
export function StatCard({ label, value, hint }: Props) {
  return <div className="panel p-5"><p className="text-sm text-muted">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>{hint && <p className="mt-2 text-xs text-muted">{hint}</p>}</div>
}
