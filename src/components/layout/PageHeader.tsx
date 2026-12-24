type Props = { title: string; description?: string; action?: React.ReactNode }
export function PageHeader({ title, description, action }: Props) {
  return <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow mb-2">LifeOS workspace</p><h1 className="text-3xl font-semibold tracking-tight text-[#28332d]">{title}</h1>{description && <p className="mt-2 text-sm text-muted">{description}</p>}</div>{action}</div>
}
