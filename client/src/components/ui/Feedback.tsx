import type { ReactNode } from 'react'
import clsx from 'clsx'
import { Loader2, Search, Inbox } from 'lucide-react'
import { Button } from './Button'

export function Badge({ children, color = 'green', className }: { children: ReactNode; color?: 'green' | 'blue' | 'purple' | 'orange' | 'red' | 'teal' | 'gray'; className?: string }) {
  return <span className={clsx('badge', `badge-${color}`, className)}>{children}</span>
}

export function ProgressBar({ value, color = '#0D9568', height = 8, className }: { value: number; color?: string; height?: number; className?: string }) {
  return (
    <div className={clsx('w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]', className)} style={{ height }}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
    </div>
  )
}

export function CircularProgress({ value, size = 92, stroke = 8, color = '#0D9568', label, sublabel }: {
  value: number; size?: number; stroke?: number; color?: string; label?: string; sublabel?: string
}) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--surface-subtle)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={offset} className="transition-all duration-700" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-bold tracking-tight" style={{ fontSize: size * 0.24 }}>{label ?? `${Math.round(value)}%`}</span>
        {sublabel && <span className="text-[10px] text-[var(--muted)]">{sublabel}</span>}
      </div>
    </div>
  )
}

export function Sparkline({ values, color = '#0D9568', height = 36, width = 96 }: { values: number[]; color?: string; height?: number; width?: number }) {
  const data = values.length ? values : [0, 0]
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const range = max - min || 1
  const step = width / Math.max(1, data.length - 1)
  const pts = data.map((v, i) => [i * step, height - 4 - ((v - min) / range) * (height - 8)])
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
    const gradId = `spark-${color.replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Search...', className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={clsx('relative', className)}>
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="input pl-9" />
    </div>
  )
}

export function EmptyState({ icon, title, description, action, image }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode; image?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      {image ? <img src={image} alt="" width={144} height={144} loading="lazy" decoding="async" className="mb-3 h-36 w-36 object-contain opacity-90" /> :
        <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--surface-subtle)] text-[#075B43]">{icon ?? <Inbox size={20} />}</div>}
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-xs text-xs text-[var(--muted)]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-[var(--muted)]">
      <Loader2 size={22} className="animate-spin text-[#0D9568]" />
      <span className="text-xs">{label}</span>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      <p className="text-sm font-medium text-[#DC2626]">{message}</p>
      {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function Tabs<T extends string>({ items, value, onChange }: { items: Array<{ value: T; label: string; count?: number }>; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl bg-[var(--surface-subtle)] p-1">
      {items.map((item) => (
        <button key={item.value} onClick={() => onChange(item.value)}
          className={clsx('rounded-lg px-3 py-1.5 text-xs font-semibold transition', value === item.value ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--ink)]')}>
          {item.label}{item.count !== undefined && <span className="ml-1.5 opacity-60">{item.count}</span>}
        </button>
      ))}
    </div>
  )
}
