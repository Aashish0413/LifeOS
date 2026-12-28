import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CheckCircle2, CalendarDays, Target, Plus, ArrowUpRight, ChevronLeft,
  ChevronRight, Flame, StickyNote, Sun, BookOpen, Droplets, Code2, Moon,
  Sparkles, Clock, MapPin, Check, Bell, TrendingUp, User as UserIcon,
} from 'lucide-react'
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { Card, SectionHeader, Button, Badge, CircularProgress, ProgressBar, Sparkline, Tabs, Modal, Field, Input, Select, Textarea, EmptyState, LoadingState, ErrorState } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { dashboardApi, taskApi, scheduleApi, noteApi, goalApi, routineApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import type { TaskStatus } from '../../types'

const CAT_ICONS: Record<string, typeof Sun> = {
  'Morning Routine': Sun, 'Read 30 Minutes': BookOpen, 'Drink Water': Droplets,
  'Coding Practice': Code2, 'Evening Reflection': Moon,
}
const PRIORITY_COLOR: Record<string, 'green' | 'blue' | 'orange' | 'red' | 'gray'> = {
  LOW: 'gray', MEDIUM: 'blue', HIGH: 'orange', URGENT: 'red',
}

function WeeklyTrend({ points }: { points: Array<{ day: string; tasks: number; routines: number }> }) {
  const width = 400
  const height = 110
  const pad = 8
  const values = points.flatMap((p) => [p.tasks, p.routines])
  const max = Math.max(1, ...values)
  const step = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0
  const xy = (value: number, i: number) => [pad + i * step, height - pad - (value / max) * (height - pad * 2)]
  const line = (key: 'tasks' | 'routines') => points.map((p, i) => {
    const [x, y] = xy(p[key], i)
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
  const area = points.length ? `${line('tasks')} L${(pad + (points.length - 1) * step).toFixed(1)},${height} L${pad},${height} Z` : ''

  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-full w-full overflow-visible" role="img" aria-label="Weekly tasks and routines activity">
      <defs>
        <linearGradient id="dashTrend" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0D9568" stopOpacity={0.28} />
          <stop offset="100%" stopColor="#0D9568" stopOpacity={0} />
        </linearGradient>
      </defs>
      {area && <path d={area} fill="url(#dashTrend)" />}
      <path d={line('tasks')} fill="none" stroke="#0D9568" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d={line('routines')} fill="none" stroke="#8B5CF6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => {
        const [x, y] = xy(p.tasks, i)
        return <circle key={p.day} cx={x} cy={y} r="2.5" fill="#0D9568"><title>{`${p.day}: ${p.tasks} tasks, ${p.routines} routines`}</title></circle>
      })}
    </svg>
  )
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { data, loading, error, reload, setData } = useAsync(() => dashboardApi.get(), [])
  const [taskTab, setTaskTab] = useState<TaskStatus>('TODO')
  const [month, setMonth] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [action, setAction] = useState<'task' | 'event' | 'note' | 'goal' | null>(null)
  const [saving, setSaving] = useState(false)
  const [todayIso] = useState(() => format(new Date(), 'yyyy-MM-dd'))

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [month])

  const selectedEvents = useMemo(() => {
    if (!data) return []
    const key = format(selectedDate, 'yyyy-MM-dd')
    return data.calendarEvents.filter((e) => e.date === key)
  }, [data, selectedDate])

  const filteredTasks = useMemo(() => (data?.tasks ?? []).filter((t) => t.status === taskTab), [data, taskTab])

  const todayLabel = useMemo(() => format(new Date(), 'EEE, MMM d, yyyy'), [])

  const greeting = useMemo(() => {
    const h = new Date().getHours()
    return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
  }, [])

  const submitQuickAction = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setSaving(true)
    try {
      if (action === 'task') {
        await taskApi.create({
          title: String(form.get('title') ?? ''),
          priority: String(form.get('priority') ?? 'MEDIUM'),
          dueDate: String(form.get('dueDate') || '') || null,
        })
        toast.success('Task added')
      } else if (action === 'event') {
        const date = String(form.get('date') ?? todayIso)
        await scheduleApi.createEvent({
          title: String(form.get('title') ?? ''),
          category: String(form.get('category') ?? 'Personal'),
          startAt: `${date}T${String(form.get('startTime') ?? '09:00')}:00`,
          endAt: `${date}T${String(form.get('endTime') ?? '10:00')}:00`,
        })
        toast.success('Event added to your schedule')
      } else if (action === 'note') {
        await noteApi.create({ title: String(form.get('title') ?? ''), content: `<p>${String(form.get('content') ?? '')}</p>` })
        toast.success('Note saved')
      } else if (action === 'goal') {
        await goalApi.create({
          title: String(form.get('title') ?? ''),
          category: String(form.get('category') ?? 'Personal Development'),
          targetValue: Number(form.get('targetValue') ?? 100),
          currentValue: 0,
          targetDate: String(form.get('targetDate') || '') || null,
        })
        toast.success('Goal created')
      }
      setAction(null)
      reload()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const toggleTask = async (id: string, status: TaskStatus) => {
    setData((prev) => prev ? {
      ...prev,
      tasks: prev.tasks.map((t) => t.id === id ? { ...t, status } : t),
      stats: {
        ...prev.stats,
        tasksToday: {
          ...prev.stats.tasksToday,
          completed: prev.stats.tasksToday.completed + (status === 'DONE' ? 1 : -1),
        },
      },
    } : prev)
    try { await taskApi.update(id, { status }); toast.success(status === 'DONE' ? 'Task completed' : 'Task reopened'); reload() }
    catch (e) { reload(); toast.error(errorMessage(e)) }
  }

  const toggleRoutine = async (id: string) => {
    setData((prev) => {
      if (!prev) return prev
      const routines = prev.routines.map((r) => r.id === id ? { ...r, completedToday: !r.completedToday } : r)
      const completed = routines.filter((r) => r.completedToday).length
      return { ...prev, routines, routineWeekly: { ...prev.routineWeekly, completed } }
    })
    try { await routineApi.toggleDate(id, todayIso); reload() }
    catch (e) { reload(); toast.error(errorMessage(e)) }
  }

  if (loading && !data) return <LoadingState label="Preparing your dashboard..." />
  if (error && !data) return <ErrorState message={error} onRetry={reload} />
  if (!data) return null

  const s = data.stats
  const firstName = data.greeting.firstName

  return (
    <div className="space-y-5">
      {/* Header & greeting */}
      <section className="card relative overflow-hidden p-0">
        <img src="/assets/dashboard/dashboard-mountain.png" alt="" width={600} height={400} decoding="async" className="pointer-events-none absolute bottom-0 right-0 h-full w-[55%] object-cover object-bottom opacity-80" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0D9568]">Your personal workspace</p>
            <h1 className="mt-1 text-[26px] font-extrabold tracking-[-0.03em] text-[var(--ink)] sm:text-[30px]">
              {greeting}, {firstName}! <span aria-hidden>👋</span>
            </h1>
            <p className="mt-1 text-sm font-medium text-[var(--muted)]">Focus. Plan. Achieve.</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/settings')} className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border)] bg-white/85 text-[#075B43] shadow-sm hover:bg-white" aria-label="Profile">
              <Bell size={17} />
            </button>
            <button onClick={() => navigate('/settings')} className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-white/85 py-1.5 pl-1.5 pr-3.5 shadow-sm hover:bg-white">
              <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-[#E1F3E9] text-xs font-bold text-[#075B43]">
                {data.profilePreview.avatarUrl ? <img src={data.profilePreview.avatarUrl} alt="" width={64} height={64} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : firstName[0]?.toUpperCase()}
              </span>
              <span className="text-left text-xs font-semibold">{firstName}</span>
            </button>
            <div className="rounded-2xl border border-[#CDE7D9] bg-white/90 px-4 py-2.5 shadow-sm">
              <p className="text-xs font-bold text-[#075B43]">{todayLabel}</p>
              <p className="mt-0.5 text-[11px] text-[var(--muted)]">Have a productive day!</p>
            </div>
          </div>
        </div>
      </section>

      {/* Three statistics cards */}
      <section className="grid gap-4 md:grid-cols-3">
        <StatCard
          title="Tasks Today" value={`${s.tasksToday.completed} / ${s.tasksToday.total}`}
          delta={s.tasksToday.delta} deltaLabel={s.tasksToday.delta >= 0 ? '+1 from yesterday' : 'vs yesterday'}
          icon={<CheckCircle2 size={20} />} iconBg="#E1F3E9" iconColor="#075B43"
          spark={s.tasksToday.sparkline} sparkColor="#0D9568"
        />
        <StatCard
          title="This Month Events" value={`${s.eventsThisMonth.total} Events`}
          delta={s.eventsThisMonth.delta} deltaLabel={s.eventsThisMonth.delta >= 0 ? `+${s.eventsThisMonth.delta} more this month` : 'fewer than last month'}
          icon={<CalendarDays size={20} />} iconBg="#EDE9FE" iconColor="#7C3AED"
          spark={s.eventsThisMonth.sparkline} sparkColor="#8B5CF6"
        />
        <StatCard
          title="Goal Progress" value={`${s.goalProgress.percent}%`}
          delta={s.goalProgress.delta} deltaLabel={s.goalProgress.delta >= 0 ? `+${s.goalProgress.delta}% this month` : 'vs last month'}
          icon={<Target size={20} />} iconBg="#FEF3E2" iconColor="#D97706"
          spark={s.goalProgress.sparkline} sparkColor="#F59E0B"
        />
      </section>

      {/* Schedule + Quick Actions + Calendar */}
      <section className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <SectionHeader title="Today's Schedule" subtitle={`${data.todaySchedule.length} activities planned today`}
            action={<Link to="/schedule" className="text-xs font-semibold text-[#0D9568] hover:underline">View All</Link>} />
          <div className="space-y-0">
            {data.todaySchedule.length === 0 ? (
              <EmptyState image="/assets/tasks/empty-tasks.png" title="Nothing scheduled today" description="Add an event to structure your day."
                action={<Button size="sm" onClick={() => setAction('event')}><Plus size={14} /> Add Schedule</Button>} />
            ) : data.todaySchedule.map((ev) => (
              <div key={ev.id} className="group flex gap-3.5 border-l-2 border-[#E5ECE7] pl-3.5 pb-4 last:pb-0" style={{ borderColor: ev.color }}>
                <div className="relative pt-0.5">
                  <span className="block h-2.5 w-2.5 rounded-full" style={{ background: ev.color }} />
                </div>
                <div className="min-w-0 flex-1 rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold">{ev.title}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                        <Clock size={12} /> {format(parseISO(ev.startAt), 'h:mm a')} – {format(parseISO(ev.endAt), 'h:mm a')}
                      </p>
                    </div>
                    <Badge color={ev.status === 'COMPLETED' ? 'gray' : ev.status === 'IN_PROGRESS' ? 'green' : 'blue'}>
                      {ev.status === 'COMPLETED' ? 'Done' : ev.status === 'IN_PROGRESS' ? 'Now' : 'Upcoming'}
                    </Badge>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[10px] text-[var(--muted)]">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: ev.color }} /> {ev.category}
                    {ev.location && <span className="flex items-center gap-1"><MapPin size={10} /> {ev.location}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={() => setAction('event')}><Plus size={14} /> Add Schedule</Button>
        </Card>

        <Card className="xl:col-span-3">
          <SectionHeader title="Quick Actions" subtitle="Create in one click" />
          <div className="space-y-2.5">
            {[
              { key: 'task' as const, label: 'Add Task', desc: 'Capture something to do', icon: <Plus size={17} />, bg: '#E1F3E9', color: '#075B43' },
              { key: 'event' as const, label: 'Add Event', desc: 'Block time in your calendar', icon: <CalendarDays size={17} />, bg: '#E8F1FE', color: '#3B82F6' },
              { key: 'note' as const, label: 'Add Note', desc: 'Save a thought or idea', icon: <StickyNote size={17} />, bg: '#F1EBFE', color: '#8B5CF6' },
              { key: 'goal' as const, label: 'Set Goal', desc: 'Define what you want to achieve', icon: <Target size={17} />, bg: '#E3F7F5', color: '#14B8A6' },
            ].map((item) => (
              <button key={item.key} onClick={() => setAction(item.key)}
                className="flex w-full items-center gap-3 rounded-xl border border-[var(--border)] p-3 text-left transition hover:border-[#B7DFCB] hover:bg-[var(--surface-subtle)]">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: item.bg, color: item.color }}>{item.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">{item.label}</p>
                  <p className="truncate text-[11px] text-[var(--muted)]">{item.desc}</p>
                </div>
                <ArrowUpRight size={14} className="text-[var(--muted)]" />
              </button>
            ))}
          </div>
          <div className="relative mt-4 overflow-hidden rounded-xl bg-[#F0F8F3] p-3">
            <img src="/assets/dashboard/dashboard-growth.png" alt="" width={96} height={96} loading="lazy" decoding="async" className="pointer-events-none absolute -bottom-6 -right-4 h-24 w-24 object-contain opacity-80" />
            <p className="relative text-[11px] font-bold text-[#075B43]">Small steps, every day.</p>
            <p className="relative mt-0.5 text-[10px] text-[#4B7060]">Consistency beats intensity.</p>
          </div>
        </Card>

        <Card className="xl:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">{format(month, 'MMMM yyyy')}</h2>
            <div className="flex items-center gap-1">
              <button onClick={() => setMonth(subMonths(month, 1))} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-subtle)]" aria-label="Previous month"><ChevronLeft size={15} /></button>
              <button onClick={() => { const now = new Date(); setMonth(now); setSelectedDate(now) }} className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#0D9568] hover:bg-[var(--surface-subtle)]">Today</button>
              <button onClick={() => setMonth(addMonths(month, 1))} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-subtle)]" aria-label="Next month"><ChevronRight size={15} /></button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[var(--muted)]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((day) => {
              const key = format(day, 'yyyy-MM-dd')
              const evs = data.calendarEvents.filter((e) => e.date === key)
              const isToday = isSameDay(day, new Date())
              const isSelected = isSameDay(day, selectedDate)
              return (
                <button key={key} onClick={() => setSelectedDate(day)}
                  className={`flex h-9 flex-col items-center justify-center rounded-lg text-[11px] font-medium transition ${!isSameMonth(day, month) ? 'opacity-35' : ''} ${isToday ? 'bg-[#075B43] font-bold text-white' : isSelected ? 'bg-[#E1F3E9] text-[#075B43]' : 'hover:bg-[var(--surface-subtle)]'}`}>
                  <span>{format(day, 'd')}</span>
                  {evs.length > 0 && <span className={`mt-0.5 flex gap-0.5 ${isToday ? '' : ''}`}>{evs.slice(0, 3).map((e, i) => <i key={i} className="h-1 w-1 rounded-full" style={{ background: isToday ? '#D1FAE5' : e.color }} />)}</span>}
                </button>
              )
            })}
          </div>
          <div className="mt-3 border-t border-[var(--border)] pt-3">
            <p className="text-[11px] font-bold text-[var(--ink)]">{format(selectedDate, 'EEEE, MMM d')}</p>
            {selectedEvents.length === 0 ? <p className="mt-1.5 text-[11px] text-[var(--muted)]">No events on this day.</p> : (
              <div className="mt-2 space-y-1.5">
                {selectedEvents.slice(0, 3).map((ev) => (
                  <div key={ev.id} className="flex items-center gap-2 rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1.5 text-[11px]">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: ev.color }} />
                    <span className="truncate font-medium">{ev.title}</span>
                    <span className="ml-auto shrink-0 text-[10px] text-[var(--muted)]">{format(parseISO(ev.startAt), 'h:mm a')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </section>

      {/* Tasks + Routines + Goals */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card>
          <SectionHeader title="Tasks" subtitle="Get things done, one step at a time."
            action={<Link to="/tasks" className="text-xs font-semibold text-[#0D9568] hover:underline">View All</Link>} />
          <Tabs value={taskTab} onChange={setTaskTab} items={[
            { value: 'TODO', label: 'To Do', count: data.tasks.filter((t) => t.status === 'TODO').length },
            { value: 'IN_PROGRESS', label: 'In Progress', count: data.tasks.filter((t) => t.status === 'IN_PROGRESS').length },
            { value: 'DONE', label: 'Done', count: data.tasks.filter((t) => t.status === 'DONE').length },
          ]} />
          <div className="mt-4 space-y-2">
            {filteredTasks.length === 0 ? <EmptyState title="No tasks here" description="Enjoy the clarity or add a new task." image="/assets/tasks/empty-tasks.png" /> :
              filteredTasks.slice(0, 6).map((t) => (
                <div key={t.id} className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] px-3 py-2.5">
                  <button onClick={() => toggleTask(t.id, t.status === 'DONE' ? 'TODO' : 'DONE')}
                    className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-md border transition ${t.status === 'DONE' ? 'border-[#0D9568] bg-[#0D9568] text-white' : 'border-[#C6D7CE] hover:border-[#0D9568]'}`}
                    aria-label={t.status === 'DONE' ? 'Reopen task' : 'Complete task'}>
                    {t.status === 'DONE' && <Check size={12} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[12px] font-semibold ${t.status === 'DONE' ? 'line-through text-[var(--muted)]' : ''}`}>{t.title}</p>
                    <p className="text-[10px] text-[var(--muted)]">{t.dueDate ? `Due ${format(parseISO(t.dueDate), 'MMM d')}` : 'No due date'}{t.category ? ` · ${t.category}` : ''}</p>
                  </div>
                  <Badge color={PRIORITY_COLOR[t.priority] ?? 'gray'}>{t.priority.toLowerCase()}</Badge>
                </div>
              ))}
          </div>
          <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={() => setAction('task')}><Plus size={14} /> Add Task</Button>
        </Card>

        <Card>
          <SectionHeader title="Routines" subtitle="Build good habits, live better."
            action={<Link to="/routines" className="text-xs font-semibold text-[#0D9568] hover:underline">View All</Link>} />
          <div className="space-y-2.5">
            {data.routines.length === 0 ? <EmptyState image="/assets/routines/routine-illustration.png" title="No routines yet" /> :
              data.routines.slice(0, 4).map((r) => {
                const Icon = CAT_ICONS[r.name] ?? Sparkles
                return (
                  <div key={r.id} className="flex items-center gap-3 rounded-xl border border-[var(--border)] px-3 py-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#E1F3E9] text-[#075B43]"><Icon size={17} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-semibold">{r.name}</p>
                      <p className="truncate text-[10px] text-[var(--muted)]">{r.description ?? r.category}</p>
                    </div>
                    <button onClick={() => toggleRoutine(r.id)} disabled={!r.isActive}
                      className={`h-5 w-9 shrink-0 rounded-full p-0.5 transition ${r.completedToday ? 'bg-[#0D9568]' : 'bg-[#D5E0DA]'}`} aria-label={`Toggle ${r.name}`}>
                      <span className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${r.completedToday ? 'translate-x-4' : ''}`} />
                    </button>
                  </div>
                )
              })}
          </div>
          <div className="mt-4 flex items-center gap-4 rounded-2xl bg-[#F0F8F3] p-3.5">
            <CircularProgress value={data.routineWeekly.percent} size={74} stroke={7} label={`${data.routineWeekly.percent}%`} />
            <div>
              <p className="text-xs font-bold text-[#075B43]">Weekly Progress</p>
              <p className="mt-0.5 text-[11px] text-[var(--muted)]">{data.routineWeekly.completed} / {data.routineWeekly.total} days completed</p>
              <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#D97706]">
                Current Streak: {data.routineWeekly.streak} days <Flame size={12} />
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <SectionHeader title="Goals" subtitle="Dream bigger. Achieve more."
            action={<Link to="/goals" className="text-xs font-semibold text-[#0D9568] hover:underline">View All</Link>} />
          <div className="flex items-center gap-4 rounded-2xl bg-[#F0F8F3] p-3.5">
            <CircularProgress value={data.goalOverall.percent} size={74} stroke={7} color="#F59E0B" />
            <div>
              <p className="text-xs font-bold">Overall Goal Progress</p>
              <p className="mt-0.5 text-[11px] text-[var(--muted)]">{data.goalOverall.completed} completed · {data.goalOverall.active} active</p>
              <p className="mt-1 text-[10px] font-semibold text-[#0D9568]">Keep moving forward</p>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {data.goals.length === 0 ? <EmptyState image="/assets/goals/goals-illustration.png" title="No goals yet" /> :
              data.goals.slice(0, 5).map((g) => (
                <div key={g.id}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
                    <span className="truncate font-semibold">{g.title}</span>
                    <span className="shrink-0 font-bold text-[#0D9568]">{g.percent}%</span>
                  </div>
                  <ProgressBar value={g.percent} color={g.color} height={6} />
                </div>
              ))}
          </div>
          <p className="mt-4 rounded-xl bg-[#E1F3E9] px-3 py-2 text-center text-[11px] font-semibold text-[#075B43]">
            You're on track! Keep going towards your goals.
          </p>
        </Card>
      </section>

      {/* Notes + Analytics Preview + Profile Preview */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card>
          <SectionHeader title="Notes" subtitle="Capture your ideas"
            action={<Link to="/notes" className="text-xs font-semibold text-[#0D9568] hover:underline">View All</Link>} />
          <div className="grid grid-cols-2 gap-2.5">
            {data.notes.slice(0, 5).map((n) => (
              <button key={n.id} onClick={() => navigate('/notes')} className="rounded-xl border border-[var(--border)] p-3 text-left transition hover:border-[#B7DFCB] hover:bg-[var(--surface-subtle)]">
                <Badge color="green">{n.category}</Badge>
                <p className="mt-2 truncate text-[12px] font-semibold">{n.title}</p>
                <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-[var(--muted)]">{stripHtml(n.content) || 'No content yet'}</p>
                <p className="mt-2 text-[10px] text-[var(--muted)]">{format(parseISO(n.updatedAt), 'MMM d, yyyy')}</p>
              </button>
            ))}
            <button onClick={() => setAction('note')} className="flex min-h-[120px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#B7DFCB] bg-[#F0F8F3] text-[#075B43] transition hover:bg-[#E1F3E9]">
              <Plus size={18} /> <span className="text-[11px] font-semibold">Add Note</span>
            </button>
          </div>
        </Card>

        <Card>
          <SectionHeader title="Analytics Preview" subtitle="Your weekly momentum"
            action={<Link to="/analytics" className="text-xs font-semibold text-[#0D9568] hover:underline">View All</Link>} />
          <div className="flex items-center justify-between rounded-xl bg-[#F0F8F3] px-3.5 py-3">
            <div>
              <p className="text-[11px] font-semibold text-[var(--muted)]">Productivity Score</p>
              <p className="mt-0.5 text-2xl font-extrabold text-[#075B43]">{data.analyticsPreview.productivityScore}%</p>
            </div>
            <Badge color={data.analyticsPreview.productivityChange >= 0 ? 'green' : 'orange'}>
              <TrendingUp size={12} /> {data.analyticsPreview.productivityChange >= 0 ? '+' : ''}{data.analyticsPreview.productivityChange}% vs last week
            </Badge>
          </div>
          <div className="mt-3 h-[110px]">
            <WeeklyTrend points={data.analyticsPreview.weekly} />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className="text-[10px] font-semibold text-[var(--muted)]">Task Completion</p>
              <p className="mt-1 text-lg font-bold">{data.analyticsPreview.taskCompletionRate}%</p>
              <ProgressBar value={data.analyticsPreview.taskCompletionRate} height={5} />
            </div>
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className="text-[10px] font-semibold text-[var(--muted)]">Routine Success</p>
              <p className="mt-1 text-lg font-bold">{data.analyticsPreview.routineSuccessRate}%</p>
              <ProgressBar value={data.analyticsPreview.routineSuccessRate} color="#8B5CF6" height={5} />
            </div>
          </div>
        </Card>

        <Card>
          <SectionHeader title="Profile Preview" subtitle="Your personal details"
            action={<Link to="/settings" className="text-xs font-semibold text-[#0D9568] hover:underline">Update Profile</Link>} />
          <div className="flex flex-col items-center text-center">
            <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-2xl bg-[#E1F3E9] text-xl font-extrabold text-[#075B43]">
              {data.profilePreview.avatarUrl ? <img src={data.profilePreview.avatarUrl} alt="" width={64} height={64} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : firstName[0]?.toUpperCase()}
            </div>
            <p className="mt-3 text-[15px] font-bold">{data.profilePreview.fullName}</p>
            <p className="text-xs text-[var(--muted)]">{data.profilePreview.email}</p>
          </div>
          <div className="mt-4 space-y-2 text-xs">
            <div className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5"><UserIcon size={14} className="text-[#0D9568]" /><span className="text-[var(--muted)]">Name</span><span className="ml-auto font-semibold">{data.profilePreview.fullName}</span></div>
            <div className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5"><MapPin size={14} className="text-[#0D9568]" /><span className="text-[var(--muted)]">Location</span><span className="ml-auto font-semibold">{data.profilePreview.location || 'Not set'}</span></div>
          </div>
          <p className="mt-4 text-center text-[11px] italic text-[var(--muted)]">"{data.profilePreview.bio || 'Focus. Plan. Achieve.'}"</p>
          <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={() => navigate('/settings')}>Update Profile</Button>
        </Card>
      </section>

      <QuickActionModal action={action} onClose={() => setAction(null)} onSubmit={submitQuickAction} saving={saving} todayIso={todayIso} />
    </div>
  )
}

function StatCard({ title, value, delta, deltaLabel, icon, iconBg, iconColor, spark, sparkColor }: {
  title: string; value: string; delta: number; deltaLabel: string
  icon: ReactNode; iconBg: string; iconColor: string; spark: number[]; sparkColor: string
}) {
  return (
    <Card className="flex items-center justify-between gap-3 p-5">
      <div className="flex min-w-0 items-start gap-3.5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: iconBg, color: iconColor }}>{icon}</span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--muted)]">{title}</p>
          <p className="mt-1 text-[24px] font-extrabold tracking-[-0.03em]">{value}</p>
          <p className={`mt-1 flex items-center gap-1 text-[11px] font-medium ${delta >= 0 ? 'text-[#0D9568]' : 'text-[#D97706]'}`}>
            <TrendingUp size={12} /> {deltaLabel}
          </p>
        </div>
      </div>
      <div className="shrink-0"><Sparkline values={spark} color={sparkColor} /></div>
    </Card>
  )
}

function QuickActionModal({ action, onClose, onSubmit, saving, todayIso }: {
  action: 'task' | 'event' | 'note' | 'goal' | null
  onClose: () => void
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  saving: boolean
  todayIso: string
}) {
  const titles = { task: 'Add Task', event: 'Add Event', note: 'Add Note', goal: 'Set Goal' }
  return (
    <Modal open={action !== null} onClose={onClose} title={action ? titles[action] : ''} subtitle="Saved directly to your LifeOS workspace">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Title" required><Input name="title" required placeholder="Enter a title..." /></Field>
        {action === 'task' && <div className="grid grid-cols-2 gap-3">
          <Field label="Priority"><Select name="priority"><option>MEDIUM</option><option>LOW</option><option>HIGH</option><option>URGENT</option></Select></Field>
          <Field label="Due date"><Input type="date" name="dueDate" /></Field>
        </div>}
        {action === 'event' && <>
          <Field label="Date" required><Input type="date" name="date" defaultValue={todayIso} required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start time" required><Input type="time" name="startTime" defaultValue="09:00" required /></Field>
            <Field label="End time" required><Input type="time" name="endTime" defaultValue="10:00" required /></Field>
          </div>
          <Field label="Category"><Select name="category"><option>Personal</option><option>Work</option><option>Study</option><option>Health</option><option>Exercise</option><option>Meetings</option><option>Other</option></Select></Field>
        </>}
        {action === 'note' && <Field label="Content"><Textarea name="content" placeholder="Write your thoughts..." /></Field>}
        {action === 'goal' && <>
          <Field label="Category"><Select name="category"><option>Personal Development</option><option>Education</option><option>Career</option><option>Finance</option><option>Health</option><option>Projects</option><option>Lifestyle</option></Select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target value" required><Input type="number" name="targetValue" defaultValue={100} min={1} required /></Field>
            <Field label="Target date"><Input type="date" name="targetDate" /></Field>
          </div>
        </>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  )
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}
