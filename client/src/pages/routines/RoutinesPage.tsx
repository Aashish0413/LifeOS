import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Plus, Pencil, Trash2, Flame, Check, Sun, Moon, BookOpen, Droplets, Code2, Dumbbell, Sparkles } from 'lucide-react'
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, addMonths, subMonths } from 'date-fns'
import { toast } from 'sonner'
import { PageHeader, Card, Button, Modal, Field, Input, Select, Textarea, ConfirmDialog, EmptyState, LoadingState, ErrorState, CircularProgress, Switch } from '../../components/ui'
import { routineApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import type { RoutineStats } from '../../types'

const ICONS: Record<string, typeof Sun> = { Sun, Moon, BookOpen, Droplets, Code2, Dumbbell, Sparkles }
const iconOptions = ['Sun','BookOpen','Droplets','Code2','Moon','Dumbbell','Sparkles']
const empty = { name:'', description:'', icon:'Sun', category:'Morning', frequency:'DAILY', targetDays:'7', reminderTime:'07:00', color:'#0D9568', isActive:true }

export function RoutinesPage() {
  const [routines, setRoutines] = useState<RoutineStats[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<RoutineStats | null>(null)
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [month, setMonth] = useState(new Date())
  const [selected, setSelected] = useState<RoutineStats | null>(null)
  const today = format(new Date(), 'yyyy-MM-dd')

  const load = async () => { setLoading(true); setErr(null); try { const list = await routineApi.list(today); setRoutines(list); setSelected((prev)=> list.find((r)=>r.id===prev?.id) ?? list[0] ?? null) } catch (e) { setErr(errorMessage(e)) } finally { setLoading(false) } }
  useEffect(() => { load() }, [])

  const summary = useMemo(() => {
    const active = routines.filter((r)=>r.isActive)
    const total = active.length
    const completed = active.filter((r)=>r.completedToday).length
    const percent = total ? Math.round((completed/total)*100) : 0
    const streak = routines.reduce((m,r)=>Math.max(m,r.streak),0)
    return { total, completed, percent, streak }
  }, [routines])

  const openCreate = () => { setEditing(null); setForm(empty); setModal(true) }
  const openEdit = (r: RoutineStats) => { setEditing(r); setForm({ name:r.name, description:r.description ?? '', icon:r.icon, category:r.category, frequency:r.frequency, targetDays:String(r.targetDays), reminderTime:r.reminderTime ?? '', color:r.color, isActive:r.isActive }); setModal(true) }
  const save = async (e: FormEvent) => { e.preventDefault(); setSaving(true); try { const payload = { name:form.name, description:form.description||null, icon:form.icon, category:form.category, frequency:form.frequency, targetDays:Number(form.targetDays), reminderTime:form.reminderTime||null, color:form.color, isActive:form.isActive }; if (editing) { await routineApi.update(editing.id, payload); toast.success('Routine updated') } else { await routineApi.create(payload); toast.success('Routine created') } setModal(false); load() } catch (e) { toast.error(errorMessage(e)) } finally { setSaving(false) } }
  const remove = async () => { if (!deleteId) return; try { await routineApi.remove(deleteId); toast.success('Routine deleted'); setDeleteId(null); load() } catch (e) { toast.error(errorMessage(e)) } }

  const toggle = async (r: RoutineStats) => { try { await routineApi.toggleDate(r.id, today, !r.completedToday); load() } catch (e) { toast.error(errorMessage(e)) } }
  const toggleActive = async (r: RoutineStats, isActive: boolean) => { try { await routineApi.toggleActive(r.id, isActive); load() } catch (e) { toast.error(errorMessage(e)) } }

  const days = useMemo(() => { const start = startOfWeek(startOfMonth(month), {weekStartsOn:1}); const end = endOfWeek(endOfMonth(month), {weekStartsOn:1}); return eachDayOfInterval({start,end}) }, [month])
  const historySet = new Set((selected?.completions ?? []).map((c)=>c.date.slice(0,10)))

  return (
    <div className="space-y-5">
      <PageHeader title="Routines" subtitle="Build good habits, one day at a time." actions={<Button onClick={openCreate}><Plus size={15}/> Add Routine</Button>} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between"><h2 className="section-title">Today's Routines</h2><span className="text-xs text-[var(--muted)]">{summary.completed}/{summary.total} completed today</span></div>
          {loading && routines.length === 0 ? <LoadingState label="Loading routines..." /> : err && routines.length === 0 ? <ErrorState message={err} onRetry={load} /> : routines.length === 0 ? <EmptyState image="/assets/routines/routine-illustration.png" title="No routines yet" description="Create routines to build consistency every day." action={<Button size="sm" onClick={openCreate}><Plus size={14}/> Add Routine</Button>} /> : (
            <div className="space-y-2.5">
              {routines.map((r) => { const Icon = ICONS[r.icon] ?? Sparkles; return (
                <div key={r.id} onClick={()=>setSelected(r)} className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 transition ${selected?.id===r.id ? 'border-[#0D9568] bg-[#F0F8F3]' : 'border-[var(--border)] hover:bg-[var(--surface-subtle)]'}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{background:'#E1F3E9', color:'#075B43'}}><Icon size={18}/></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">{r.name}</p>
                    <p className="truncate text-[11px] text-[var(--muted)]">{r.description || r.category} · {r.frequency.toLowerCase()}</p>
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--muted)]"><span>Streak: <span className="font-semibold text-[#D97706]">{r.streak} days</span></span><span>Week: {r.completedThisWeek}/{r.targetDays}</span></div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={r.isActive} onChange={(v)=>toggleActive(r,v)} label={`Active ${r.name}`} />
                    <button onClick={(e)=>{e.stopPropagation(); toggle(r)}} disabled={!r.isActive} className={`grid h-8 w-8 place-items-center rounded-lg border ${r.completedToday ? 'border-[#0D9568] bg-[#0D9568] text-white' : 'border-[var(--border)] text-[var(--muted)] hover:border-[#0D9568]'}`} aria-label="Toggle completion"><Check size={15}/></button>
                    <button onClick={(e)=>{e.stopPropagation(); openEdit(r)}} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-white"><Pencil size={15}/></button>
                    <button onClick={(e)=>{e.stopPropagation(); setDeleteId(r.id)}} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[#FEECEC] hover:text-[#DC2626]"><Trash2 size={15}/></button>
                  </div>
                </div>
              )})}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="section-title">Weekly Progress</h2>
          <p className="section-subtitle mb-4">Consistency across all active routines</p>
          <div className="flex items-center gap-4">
            <CircularProgress value={summary.percent} size={96} stroke={8} label={`${summary.percent}%`} />
            <div>
              <p className="text-sm font-bold text-[#075B43]">{summary.completed} / {summary.total} routines today</p>
              <p className="mt-1 text-xs text-[var(--muted)]">Keep the momentum going.</p>
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#FEF3E2] px-2.5 py-1 text-[11px] font-semibold text-[#D97706]"><Flame size={12}/> Current Streak: {summary.streak} days</p>
            </div>
          </div>
          <div className="mt-5 space-y-2">
            {routines.slice(0,5).map((r)=> (
              <div key={r.id}>
                <div className="mb-1 flex justify-between text-[11px]"><span className="font-medium">{r.name}</span><span className="text-[var(--muted)]">{r.completionRate}%</span></div>
                <div className="h-1.5 rounded-full bg-[#E8F0EB]"><div className="h-full rounded-full bg-[#0D9568]" style={{width:`${r.completionRate}%`}} /></div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div><h2 className="section-title">Habit Calendar</h2><p className="section-subtitle">{selected ? selected.name : 'Select a routine'}</p></div>
            <div className="flex items-center gap-2">
              <button onClick={()=>setMonth(subMonths(month,1))} className="rounded-lg p-2 hover:bg-[var(--surface-subtle)]">‹</button>
              <span className="text-sm font-semibold">{format(month,'MMMM yyyy')}</span>
              <button onClick={()=>setMonth(addMonths(month,1))} className="rounded-lg p-2 hover:bg-[var(--surface-subtle)]">›</button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[var(--muted)]">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d)=><div key={d} className="py-2">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((day)=>{ const key=format(day,'yyyy-MM-dd'); const done=historySet.has(key); const inMonth=isSameMonth(day,month); return (
              <div key={key} className={`flex h-11 items-center justify-center rounded-lg text-xs font-medium ${!inMonth ? 'opacity-30' : ''} ${done ? 'bg-[#0D9568] text-white' : 'bg-[var(--surface-subtle)] text-[var(--muted)]'}`}>{format(day,'d')}</div>
            )})}
          </div>
          <div className="mt-3 flex items-center gap-3 text-[11px] text-[var(--muted)]"><span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-[#0D9568]"/> Completed</span><span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-[var(--surface-subtle)]"/> Missed / not due</span></div>
        </Card>
        <Card>
          <h2 className="section-title">Routine Details</h2>
          {selected ? (
            <div className="mt-4 space-y-3 text-sm">
              <div className="rounded-xl bg-[#F0F8F3] p-4">
                <p className="font-bold text-[#075B43]">{selected.name}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">{selected.description || 'No description'}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-[var(--border)] p-3"><p className="text-[var(--muted)]">Current streak</p><p className="mt-1 text-lg font-bold">{selected.streak} days</p></div>
                <div className="rounded-xl border border-[var(--border)] p-3"><p className="text-[var(--muted)]">Longest streak</p><p className="mt-1 text-lg font-bold">{selected.longestStreak} days</p></div>
                <div className="rounded-xl border border-[var(--border)] p-3"><p className="text-[var(--muted)]">Completion rate</p><p className="mt-1 text-lg font-bold">{selected.completionRate}%</p></div>
                <div className="rounded-xl border border-[var(--border)] p-3"><p className="text-[var(--muted)]">Missed days</p><p className="mt-1 text-lg font-bold">{selected.missedDays}</p></div>
              </div>
              <p className="text-xs text-[var(--muted)]">Reminder: {selected.reminderTime || 'Not set'} · Frequency: {selected.frequency.toLowerCase()}</p>
            </div>
          ) : <p className="mt-4 text-xs text-[var(--muted)]">Select a routine to see details.</p>}
        </Card>
      </div>

      <Modal open={modal} onClose={()=>setModal(false)} title={editing ? 'Edit Routine' : 'Add Routine'} subtitle="Build habits that stick.">
        <form onSubmit={save} className="space-y-4">
          <Field label="Routine name" required><Input value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} required /></Field>
          <Field label="Description"><Textarea value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Icon"><Select value={form.icon} onChange={(e)=>setForm({...form,icon:e.target.value})}>{iconOptions.map((i)=><option key={i} value={i}>{i}</option>)}</Select></Field>
            <Field label="Category"><Select value={form.category} onChange={(e)=>setForm({...form,category:e.target.value})}>{['Morning','Evening','Health','Study','Productivity','Personal Growth','Fitness'].map((c)=><option key={c} value={c}>{c}</option>)}</Select></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Frequency"><Select value={form.frequency} onChange={(e)=>setForm({...form,frequency:e.target.value})}><option value="DAILY">Daily</option><option value="WEEKDAYS">Weekdays</option><option value="WEEKENDS">Weekends</option><option value="CUSTOM">Custom</option></Select></Field>
            <Field label="Target days / week"><Input type="number" min={1} max={7} value={form.targetDays} onChange={(e)=>setForm({...form,targetDays:e.target.value})} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Reminder time"><Input type="time" value={form.reminderTime} onChange={(e)=>setForm({...form,reminderTime:e.target.value})} /></Field>
            <Field label="Color"><Input type="color" value={form.color} onChange={(e)=>setForm({...form,color:e.target.value})} className="h-10 p-1" /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(e)=>setForm({...form,isActive:e.target.checked})} className="accent-[#0D9568]" /> Active routine</label>
          <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={()=>setModal(false)}>Cancel</Button><Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Create routine'}</Button></div>
        </form>
      </Modal>
      <ConfirmDialog open={!!deleteId} onClose={()=>setDeleteId(null)} onConfirm={remove} title="Delete routine" message="This routine and its history will be removed." />
    </div>
  )
}
