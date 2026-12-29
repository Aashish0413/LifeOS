import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Plus, Pencil, Trash2, Search, CheckCircle2, Circle, Clock, AlertTriangle } from 'lucide-react'
import { format, parseISO, isBefore } from 'date-fns'
import { toast } from 'sonner'
import { PageHeader, Card, Button, Badge, Modal, Field, Input, Select, Textarea, ConfirmDialog, EmptyState, LoadingState, ErrorState, ProgressBar, Tabs } from '../../components/ui'
import { taskApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import type { Task, TaskStatus, TaskStats } from '../../types'

type View = 'list' | 'board'
const emptyForm = { title: '', description: '', priority: 'MEDIUM', status: 'TODO', startDate: '', dueDate: '', categoryId: '', tagNames: '', recurring: 'NONE' }

export function TasksPage() {
  const [view, setView] = useState<View>('list')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [tasks, setTasks] = useState<Task[]>([])
  const [stats, setStats] = useState<TaskStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [subtaskTitle, setSubtaskTitle] = useState<Record<string, string>>({})

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setErr(null)
    try {
      const [list, st] = await Promise.all([
        taskApi.list({ search: query || undefined, status: statusFilter || undefined, priority: priorityFilter || undefined }),
        taskApi.stats(),
      ])
      setTasks(list); setStats(st)
    } catch (e) { if (!silent) setErr(errorMessage(e)) } finally { if (!silent) setLoading(false) }
  }, [query, statusFilter, priorityFilter])
  useEffect(() => { void load() }, [load])
  const firstQuery = useRef(true)
  useEffect(() => {
    if (firstQuery.current) { firstQuery.current = false; return }
    const t = setTimeout(() => void load(true), 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const filtered = tasks
  const byStatus = (s: TaskStatus) => filtered.filter((t) => t.status === s)

  const openCreate = (status: TaskStatus = 'TODO') => { setEditing(null); setForm({ ...emptyForm, status }); setModalOpen(true) }
  const openEdit = (t: Task) => {
    setEditing(t)
    setForm({
      title: t.title, description: t.description ?? '', priority: t.priority, status: t.status,
      startDate: t.startDate?.slice(0, 10) ?? '', dueDate: t.dueDate?.slice(0, 10) ?? '',
      categoryId: t.categoryId ?? '', tagNames: (t.tags ?? []).map((x) => x.name).join(', '), recurring: t.recurring,
    })
    setModalOpen(true)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true)
    try {
      const payload = {
        title: form.title,
        description: form.description || null,
        priority: form.priority,
        status: form.status,
        startDate: form.startDate || null,
        dueDate: form.dueDate || null,
        recurring: form.recurring,
        tagNames: form.tagNames.split(',').map((s) => s.trim()).filter(Boolean),
      }
      if (editing) { await taskApi.update(editing.id, payload); toast.success('Task updated') }
      else { await taskApi.create(payload); toast.success('Task created') }
      setModalOpen(false); void load(true)
    } catch (e) { toast.error(errorMessage(e)) } finally { setSaving(false) }
  }

  const remove = async () => {
    if (!deleteId) return
    try { await taskApi.remove(deleteId); toast.success('Task deleted'); setDeleteId(null); void load(true) }
    catch (e) { toast.error(errorMessage(e)) }
  }

  const move = async (task: Task, status: TaskStatus) => {
    const previous = task.status
    setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status } : t))
    setStats((prev) => prev ? {
      ...prev,
      completed: prev.completed + (status === 'DONE' ? 1 : 0) - (previous === 'DONE' ? 1 : 0),
      pending: prev.pending + (status === 'DONE' ? -1 : 0) + (previous === 'DONE' ? 1 : 0),
    } : prev)
    try { await taskApi.update(task.id, { status }); void load(true) }
    catch (e) {
      setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: previous } : t))
      toast.error(errorMessage(e))
    }
  }

  const addSubtask = async (taskId: string) => {
    const title = (subtaskTitle[taskId] ?? '').trim(); if (!title) return
    try { await taskApi.addSubtask(taskId, title); setSubtaskTitle((p) => ({ ...p, [taskId]: '' })); void load(true) }
    catch (e) { toast.error(errorMessage(e)) }
  }

  const toggleSubtask = async (taskId: string, subtaskId: string, isCompleted: boolean) => {
    const next = !isCompleted
    setTasks((prev) => prev.map((t) => t.id === taskId
      ? { ...t, subtasks: (t.subtasks ?? []).map((s) => s.id === subtaskId ? { ...s, isCompleted: next } : s) }
      : t))
    try { await taskApi.updateSubtask(taskId, subtaskId, { isCompleted: next }); void load(true) }
    catch (e) {
      setTasks((prev) => prev.map((t) => t.id === taskId
        ? { ...t, subtasks: (t.subtasks ?? []).map((s) => s.id === subtaskId ? { ...s, isCompleted } : s) }
        : t))
      toast.error(errorMessage(e))
    }
  }

  const priorityColor = (p: string) => p === 'URGENT' ? 'red' : p === 'HIGH' ? 'orange' : p === 'MEDIUM' ? 'blue' : 'gray' as const

  return (
    <div className="space-y-5">
      <PageHeader title="Tasks" subtitle="Get things done, one by one."
        actions={<Button onClick={() => openCreate()}><Plus size={15} /> Add Task</Button>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Tasks" value={stats?.total ?? 0} icon={<Circle size={18} />} color="#075B43" bg="#E1F3E9" />
        <StatCard label="Completed" value={stats?.completed ?? 0} icon={<CheckCircle2 size={18} />} color="#0D9568" bg="#E1F3E9" />
        <StatCard label="Pending" value={stats?.pending ?? 0} icon={<Clock size={18} />} color="#3B82F6" bg="#E8F1FE" />
        <StatCard label="Overdue" value={stats?.overdue ?? 0} icon={<AlertTriangle size={18} />} color="#EF4444" bg="#FEECEC" />
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks..." className="input h-9 w-[220px] py-0 pl-9" />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 w-[150px] shrink-0 py-0">
              <option value="">All statuses</option><option value="TODO">To Do</option><option value="IN_PROGRESS">In Progress</option><option value="DONE">Done</option>
            </Select>
            <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="h-9 w-[150px] shrink-0 py-0">
              <option value="">All priorities</option><option value="URGENT">Urgent</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option>
            </Select>
          </div>
          <Tabs value={view} onChange={setView} items={[{ value: 'list', label: 'List View' }, { value: 'board', label: 'Kanban Board' }]} />
        </div>
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs text-[var(--muted)]"><span>Completion</span><span className="font-semibold text-[var(--ink)]">{stats?.completionPercent ?? 0}%</span></div>
          <ProgressBar value={stats?.completionPercent ?? 0} />
        </div>
      </Card>

      {loading && tasks.length === 0 ? <LoadingState label="Loading tasks..." /> : err && tasks.length === 0 ? <ErrorState message={err} onRetry={load} /> : view === 'list' ? (
        <Card padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] table-fixed text-left text-[13px]">
              <colgroup>
                <col className="w-[38%]" />
                <col className="w-[12%]" />
                <col className="w-[15%]" />
                <col className="w-[13%]" />
                <col className="w-[14%]" />
                <col className="w-[8%]" />
              </colgroup>
              <thead className="bg-[var(--surface-subtle)] text-[11px] uppercase tracking-wider text-[var(--muted)]">
                <tr>
                  <th className="px-5 py-3 font-semibold align-middle">Task</th>
                  <th className="px-4 py-3 font-semibold align-middle text-center">Priority</th>
                  <th className="px-4 py-3 font-semibold align-middle">Due Date</th>
                  <th className="px-4 py-3 font-semibold align-middle text-center">Status</th>
                  <th className="px-4 py-3 font-semibold align-middle">Progress</th>
                  <th className="px-5 py-3 font-semibold align-middle text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? <tr><td colSpan={6}><EmptyState image="/assets/tasks/empty-tasks.png" title="No tasks found" description="Create a task to start tracking your work." action={<Button size="sm" onClick={() => openCreate()}><Plus size={14} /> Add Task</Button>} /></td></tr> :
                  filtered.map((t) => {
                    const sub = t.subtasks ?? []; const done = sub.filter((s) => s.isCompleted).length
                    const overdue = t.status !== 'DONE' && t.dueDate && isBefore(parseISO(t.dueDate), new Date(new Date().toDateString()))
                    return (
                      <tr key={t.id} className="border-t border-[var(--border)] align-middle hover:bg-[var(--surface-subtle)]/60">
                        <td className="px-5 py-4 align-top">
                          <div className="flex items-start gap-2.5">
                            <button onClick={() => move(t, t.status === 'DONE' ? 'TODO' : 'DONE')} className={`mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-md border ${t.status === 'DONE' ? 'border-[#0D9568] bg-[#0D9568] text-white' : 'border-[#C6D7CE]'}`}>
                              {t.status === 'DONE' && <CheckCircle2 size={12} />}
                            </button>
                            <div className="min-w-0">
                              <p className={`font-semibold leading-5 ${t.status === 'DONE' ? 'text-[var(--muted)] line-through' : ''}`}>{t.title}</p>
                              {t.description && <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--muted)]">{t.description}</p>}
                              {t.tags && t.tags.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{t.tags.map((tag) => <span key={tag.id} className="rounded-md bg-[#F0F8F3] px-1.5 py-0.5 text-[10px] font-medium text-[#075B43]">#{tag.name}</span>)}</div>}
                              {sub.length > 0 && <div className="mt-2 space-y-1">
                                {sub.map((s) => (
                                  <label key={s.id} className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
                                    <input type="checkbox" checked={s.isCompleted} onChange={() => toggleSubtask(t.id, s.id, s.isCompleted)} className="accent-[#0D9568]" />
                                    <span className={s.isCompleted ? 'line-through' : ''}>{s.title}</span>
                                  </label>
                                ))}
                              </div>}
                              <div className="mt-2 flex items-center gap-2">
                                <input value={subtaskTitle[t.id] ?? ''} onChange={(e) => setSubtaskTitle((p) => ({ ...p, [t.id]: e.target.value }))} placeholder="Add subtask..." className="input h-7 max-w-[180px] text-[11px]" />
                                <button onClick={() => addSubtask(t.id)} className="text-[11px] font-semibold text-[#0D9568]">Add</button>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <div className="flex items-center justify-center">
                            <Badge color={priorityColor(t.priority)}>{t.priority.toLowerCase()}</Badge>
                          </div>
                        </td>
                        <td className={`px-4 py-4 align-middle text-xs whitespace-nowrap ${overdue ? 'font-semibold text-[#DC2626]' : 'text-[var(--muted)]'}`}>
                          <div className="flex flex-col justify-center">
                            <span>{t.dueDate ? format(parseISO(t.dueDate), 'MMM d, yyyy') : '—'}</span>
                            {overdue && <span className="mt-0.5 text-[10px] font-semibold text-[#DC2626]">(overdue)</span>}
                          </div>
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <div className="flex items-center justify-center">
                            <StatusBadge status={t.status} />
                          </div>
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <div className="flex min-h-[36px] flex-col justify-center">
                            <div className="mb-1 text-[11px] leading-4 text-[var(--muted)]">{done}/{sub.length || (t.status === 'DONE' ? 1 : 0)} done</div>
                            <ProgressBar value={sub.length ? (done / sub.length) * 100 : t.status === 'DONE' ? 100 : t.status === 'IN_PROGRESS' ? 45 : 0} height={5} />
                          </div>
                        </td>
                        <td className="px-5 py-4 align-middle">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => openEdit(t)} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"><Pencil size={15} /></button>
                            <button onClick={() => setDeleteId(t.id)} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[#FEECEC] hover:text-[#DC2626]"><Trash2 size={15} /></button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {(['TODO', 'IN_PROGRESS', 'DONE'] as TaskStatus[]).map((status) => {
            const items = byStatus(status)
            const labels = { TODO: 'To Do', IN_PROGRESS: 'In Progress', DONE: 'Done' }
            const colors = { TODO: '#64746C', IN_PROGRESS: '#3B82F6', DONE: '#0D9568' }
            return (
              <Card key={status} className="min-h-[420px]">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[status] }} />
                    <h3 className="text-sm font-bold">{labels[status]}</h3>
                    <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">{items.length}</span>
                  </div>
                  <button onClick={() => openCreate(status)} className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-subtle)]"><Plus size={15} /></button>
                </div>
                <div className="space-y-2.5">
                  {items.length === 0 && <div className="rounded-xl border border-dashed border-[var(--border)] py-8 text-center text-xs text-[var(--muted)]">No tasks</div>}
                  {items.map((t) => (
                    <div key={t.id} className="rounded-xl border border-[var(--border)] bg-white p-3.5 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-[13px] font-semibold ${t.status === 'DONE' ? 'line-through text-[var(--muted)]' : ''}`}>{t.title}</p>
                        <div className="flex gap-1">
                          <button onClick={() => openEdit(t)} className="text-[var(--muted)] hover:text-[var(--ink)]"><Pencil size={13} /></button>
                          <button onClick={() => setDeleteId(t.id)} className="text-[var(--muted)] hover:text-[#DC2626]"><Trash2 size={13} /></button>
                        </div>
                      </div>
                      {t.description && <p className="mt-1 line-clamp-2 text-[11px] text-[var(--muted)]">{t.description}</p>}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <Badge color={priorityColor(t.priority)}>{t.priority.toLowerCase()}</Badge>
                        {t.dueDate && <span className="text-[10px] text-[var(--muted)]">{format(parseISO(t.dueDate), 'MMM d')}</span>}
                      </div>
                      <div className="mt-3 flex gap-1.5">
                        {status !== 'TODO' && <button onClick={() => move(t, 'TODO')} className="rounded-md bg-[var(--surface-subtle)] px-2 py-1 text-[10px] font-semibold">To Do</button>}
                        {status !== 'IN_PROGRESS' && <button onClick={() => move(t, 'IN_PROGRESS')} className="rounded-md bg-[#E8F1FE] px-2 py-1 text-[10px] font-semibold text-[#2563EB]">In Progress</button>}
                        {status !== 'DONE' && <button onClick={() => move(t, 'DONE')} className="rounded-md bg-[#E1F3E9] px-2 py-1 text-[10px] font-semibold text-[#075B43]">Done</button>}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Task' : 'Add Task'} subtitle="Keep your work organized and actionable.">
        <form onSubmit={save} className="space-y-4">
          <Field label="Task title" required><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="What needs to be done?" /></Field>
          <Field label="Description"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Add details..." /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Priority"><Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></Select></Field>
            <Field label="Status"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="TODO">To Do</option><option value="IN_PROGRESS">In Progress</option><option value="DONE">Done</option></Select></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date"><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
            <Field label="Due date"><Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Recurring"><Select value={form.recurring} onChange={(e) => setForm({ ...form, recurring: e.target.value })}><option value="NONE">None</option><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></Select></Field>
            <Field label="Tags" hint="Comma separated"><Input value={form.tagNames} onChange={(e) => setForm({ ...form, tagNames: e.target.value })} placeholder="work, urgent" /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Create task'}</Button></div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleteId} onClose={() => setDeleteId(null)} onConfirm={remove} title="Delete task" message="This task will be removed from your workspace. This action can't be undone." />
    </div>
  )
}

function StatCard({ label, value, icon, color, bg }: { label: string; value: number; icon: React.ReactNode; color: string; bg: string }) {
  return (
    <Card className="flex items-center gap-3.5 p-4">
      <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: bg, color }}>{icon}</span>
      <div><p className="text-[11px] font-semibold text-[var(--muted)]">{label}</p><p className="text-xl font-extrabold">{value}</p></div>
    </Card>
  )
}

function StatusBadge({ status }: { status: TaskStatus }) {
  if (status === 'DONE') return <Badge color="green">Done</Badge>
  if (status === 'IN_PROGRESS') return <Badge color="blue">In Progress</Badge>
  return <Badge color="gray">To Do</Badge>
}
