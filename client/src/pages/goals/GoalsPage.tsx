import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Plus, Pencil, Trash2, Target, Flag, CheckCircle2, Calendar, TrendingUp } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { PageHeader, Card, Button, Modal, Field, Input, Select, Textarea, ConfirmDialog, EmptyState, LoadingState, ErrorState, Badge, ProgressBar, CircularProgress } from '../../components/ui'
import { goalApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import type { Goal, GoalStats } from '../../types'

const categories = ['Education','Career','Finance','Health','Personal Development','Projects','Lifestyle']
const empty = { title:'', description:'', category:'Personal Development', targetDate:'', targetValue:'100', currentValue:'0', priority:'MEDIUM', status:'ACTIVE', color:'#0D9568' }

export function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([])
  const [stats, setStats] = useState<GoalStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [progressGoal, setProgressGoal] = useState<Goal | null>(null)
  const [progressValue, setProgressValue] = useState('')
  const [milestoneGoal, setMilestoneGoal] = useState<Goal | null>(null)
  const [milestoneTitle, setMilestoneTitle] = useState('')
  const [filter, setFilter] = useState('')

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setErr(null)
    try { const [g,s] = await Promise.all([goalApi.list({ status: filter || undefined }), goalApi.stats()]); setGoals(g); setStats(s) }
    catch(e){ if (!silent) setErr(errorMessage(e)) }
    finally { if (!silent) setLoading(false) }
  }, [filter])
  useEffect(()=>{ void load() }, [load])

  const openCreate = () => { setEditing(null); setForm(empty); setModal(true) }
  const openEdit = (g: Goal) => { setEditing(g); setForm({ title:g.title, description:g.description ?? '', category:g.category, targetDate:g.targetDate?.slice(0,10) ?? '', targetValue:String(g.targetValue), currentValue:String(g.currentValue), priority:g.priority, status:g.status, color:g.color }); setModal(true) }
  const save = async (e: FormEvent) => { e.preventDefault(); setSaving(true); try { const payload = { title:form.title, description:form.description||null, category:form.category, targetDate:form.targetDate||null, targetValue:Number(form.targetValue), currentValue:Number(form.currentValue), priority:form.priority, status:form.status, color:form.color }; if (editing) { await goalApi.update(editing.id, payload); toast.success('Goal updated') } else { await goalApi.create(payload); toast.success('Goal created') } setModal(false); load() } catch(e){ toast.error(errorMessage(e)) } finally { setSaving(false) } }
  const remove = async () => { if (!deleteId) return; try { await goalApi.remove(deleteId); toast.success('Goal deleted'); setDeleteId(null); load() } catch(e){ toast.error(errorMessage(e)) } }
  const saveProgress = async (e: FormEvent) => { e.preventDefault(); if (!progressGoal) return; try { await goalApi.addProgress(progressGoal.id, Number(progressValue), 'Manual progress update'); toast.success('Progress updated'); setProgressGoal(null); load() } catch(e){ toast.error(errorMessage(e)) } }
  const refreshMilestoneGoal = async (goalId: string) => {
    const [, refreshed] = await Promise.all([load(true), goalApi.get(goalId)])
    if (milestoneGoal?.id === goalId) setMilestoneGoal(refreshed)
  }
  const addMilestone = async (e: FormEvent) => { e.preventDefault(); if (!milestoneGoal || !milestoneTitle.trim()) return; try { await goalApi.addMilestone(milestoneGoal.id, milestoneTitle.trim()); toast.success('Milestone added'); setMilestoneTitle(''); await refreshMilestoneGoal(milestoneGoal.id) } catch(e){ toast.error(errorMessage(e)) } }
  const toggleMilestone = async (goalId: string, mid: string, isCompleted: boolean) => {
    const next = !isCompleted
    const apply = (value: boolean) => {
      setGoals((prev) => prev.map((g) => g.id === goalId
        ? { ...g, milestones: (g.milestones ?? []).map((m) => m.id === mid ? { ...m, isCompleted: value } : m) }
        : g))
      setMilestoneGoal((prev) => prev && prev.id === goalId
        ? { ...prev, milestones: (prev.milestones ?? []).map((m) => m.id === mid ? { ...m, isCompleted: value } : m) }
        : prev)
    }
    apply(next)
    try { await goalApi.updateMilestone(goalId, mid, { isCompleted: next }); await refreshMilestoneGoal(goalId) }
    catch(e){ apply(isCompleted); toast.error(errorMessage(e)) }
  }
  const deleteMilestone = async (goalId: string, mid: string) => { try { await goalApi.deleteMilestone(goalId, mid); await refreshMilestoneGoal(goalId) } catch(e){ toast.error(errorMessage(e)) } }

  return (
    <div className="space-y-5">
      <PageHeader title="Goals" subtitle="Dream bigger. Achieve more." actions={<Button onClick={openCreate}><Plus size={15}/> Add Goal</Button>} />

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="md:col-span-1 flex items-center gap-4 p-5">
          <CircularProgress value={stats?.percent ?? 0} size={84} stroke={8} color="#0D9568" />
          <div><p className="text-xs font-semibold text-[var(--muted)]">Overall Progress</p><p className="mt-1 text-2xl font-extrabold">{stats?.percent ?? 0}%</p><p className="text-[11px] text-[var(--muted)]">across all goals</p></div>
        </Card>
        <Card className="p-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#E1F3E9] text-[#075B43]"><Target size={18}/></span><div><p className="text-[11px] text-[var(--muted)]">Total Goals</p><p className="text-xl font-extrabold">{stats?.total ?? 0}</p></div></div></Card>
        <Card className="p-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#E8F1FE] text-[#2563EB]"><TrendingUp size={18}/></span><div><p className="text-[11px] text-[var(--muted)]">Active</p><p className="text-xl font-extrabold">{stats?.active ?? 0}</p></div></div></Card>
        <Card className="p-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FEF3E2] text-[#D97706]"><CheckCircle2 size={18}/></span><div><p className="text-[11px] text-[var(--muted)]">Completed</p><p className="text-xl font-extrabold">{stats?.completed ?? 0}</p></div></div></Card>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">{['','ACTIVE','COMPLETED','PAUSED','ARCHIVED'].map((s)=> <button key={s} onClick={()=>setFilter(s)} className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition ${filter===s ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]'}`}>{s || 'All'}</button>)}</div>
      </div>

      {loading && goals.length === 0 ? <LoadingState label="Loading goals..." /> : err && goals.length === 0 ? <ErrorState message={err} onRetry={() => void load()} /> : goals.length === 0 ? <EmptyState image="/assets/goals/goals-illustration.png" title="No goals yet" description="Set a goal and track your progress over time." action={<Button size="sm" onClick={openCreate}><Plus size={14}/> Add Goal</Button>} /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((g) => {
            const percent = g.progressPercent ?? Math.min(100, Math.round((g.currentValue / Math.max(g.targetValue,1))*100))
            return (
              <Card key={g.id} className="flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl" style={{background:`${g.color}1A`, color:g.color}}><Flag size={18}/></span>
                    <div>
                      <p className="text-[14px] font-bold">{g.title}</p>
                      <p className="text-[11px] text-[var(--muted)]">{g.category}</p>
                    </div>
                  </div>
                  <Badge color={g.status==='COMPLETED'?'green':g.status==='ACTIVE'?'blue':g.status==='PAUSED'?'orange':'gray'}>{g.status.toLowerCase()}</Badge>
                </div>
                {g.description && <p className="mt-3 line-clamp-2 text-xs text-[var(--muted)]">{g.description}</p>}
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-[11px]"><span className="font-medium text-[var(--muted)]">Progress</span><span className="font-bold" style={{color:g.color}}>{percent}%</span></div>
                  <ProgressBar value={percent} color={g.color} height={7} />
                  <p className="mt-1.5 text-[10px] text-[var(--muted)]">{g.currentValue} / {g.targetValue} {g.targetDate ? `· Target ${format(parseISO(g.targetDate),'MMM d, yyyy')}` : ''}</p>
                </div>
                <div className="mt-4 flex items-center gap-2 text-[10px] text-[var(--muted)]">
                  <Calendar size={12}/> <span>{g.targetDate ? `Due ${format(parseISO(g.targetDate),'MMM d, yyyy')}` : 'No target date'}</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
                  <button onClick={()=>{setProgressGoal(g); setProgressValue(String(g.currentValue))}} className="rounded-lg bg-[#F0F8F3] px-2.5 py-1.5 text-[11px] font-semibold text-[#075B43]">Update progress</button>
                  <button onClick={async()=>{ const full=await goalApi.get(g.id); setMilestoneGoal(full)}} className="rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1.5 text-[11px] font-semibold">Milestones</button>
                  <button onClick={()=>openEdit(g)} className="ml-auto rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-subtle)]"><Pencil size={14}/></button>
                  <button onClick={()=>setDeleteId(g.id)} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[#FEECEC] hover:text-[#DC2626]"><Trash2 size={14}/></button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modal} onClose={()=>setModal(false)} title={editing ? 'Edit Goal' : 'Add Goal'} subtitle="Define what success looks like.">
        <form onSubmit={save} className="space-y-4">
          <Field label="Goal title" required><Input value={form.title} onChange={(e)=>setForm({...form,title:e.target.value})} required /></Field>
          <Field label="Description"><Textarea value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><Select value={form.category} onChange={(e)=>setForm({...form,category:e.target.value})}>{categories.map((c)=><option key={c} value={c}>{c}</option>)}</Select></Field>
            <Field label="Priority"><Select value={form.priority} onChange={(e)=>setForm({...form,priority:e.target.value})}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></Select></Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Target value"><Input type="number" min={1} value={form.targetValue} onChange={(e)=>setForm({...form,targetValue:e.target.value})} /></Field>
            <Field label="Current value"><Input type="number" min={0} value={form.currentValue} onChange={(e)=>setForm({...form,currentValue:e.target.value})} /></Field>
            <Field label="Target date"><Input type="date" value={form.targetDate} onChange={(e)=>setForm({...form,targetDate:e.target.value})} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Status"><Select value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option value="ACTIVE">Active</option><option value="COMPLETED">Completed</option><option value="PAUSED">Paused</option><option value="ARCHIVED">Archived</option></Select></Field>
            <Field label="Color"><Input type="color" value={form.color} onChange={(e)=>setForm({...form,color:e.target.value})} className="h-10 p-1" /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={()=>setModal(false)}>Cancel</Button><Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Create goal'}</Button></div>
        </form>
      </Modal>

      <Modal open={!!progressGoal} onClose={()=>setProgressGoal(null)} title="Update Progress" subtitle={progressGoal?.title}>
        <form onSubmit={saveProgress} className="space-y-4">
          <Field label="Current value" hint={`Target: ${progressGoal?.targetValue ?? 100}`}><Input type="number" min={0} value={progressValue} onChange={(e)=>setProgressValue(e.target.value)} required /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={()=>setProgressGoal(null)}>Cancel</Button><Button type="submit">Save progress</Button></div>
        </form>
      </Modal>

      <Modal open={!!milestoneGoal} onClose={()=>setMilestoneGoal(null)} title="Milestones" subtitle={milestoneGoal?.title} size="lg">
        <div className="space-y-3">
          {(milestoneGoal?.milestones?.length ?? 0) > 0 && (
            <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
              <div className="mb-1.5 flex justify-between text-[11px]">
                <span className="font-medium text-[var(--muted)]">{milestoneGoal!.milestones!.filter(m=>m.isCompleted).length} of {milestoneGoal!.milestones!.length} milestones completed</span>
                <span className="font-bold" style={{color:milestoneGoal!.color}}>{milestoneGoal!.progressPercent ?? 0}%</span>
              </div>
              <ProgressBar value={milestoneGoal!.progressPercent ?? 0} color={milestoneGoal!.color} height={6} />
            </div>
          )}
          {(milestoneGoal?.milestones ?? []).length === 0 ? <p className="text-sm text-[var(--muted)]">No milestones yet. Add one below.</p> :
            (milestoneGoal?.milestones ?? []).map((m)=> (
              <div key={m.id} className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-3">
                <button onClick={()=>toggleMilestone(milestoneGoal!.id, m.id, m.isCompleted)} className={`grid h-5 w-5 place-items-center rounded-md border ${m.isCompleted ? 'border-[#0D9568] bg-[#0D9568] text-white' : 'border-[#C6D7CE]'}`}>{m.isCompleted && <CheckCircle2 size={12}/>}</button>
                <span className={`flex-1 text-sm ${m.isCompleted ? 'text-[var(--muted)] line-through' : ''}`}>{m.title}</span>
                <button onClick={()=>deleteMilestone(milestoneGoal!.id, m.id)} className="text-[var(--muted)] hover:text-[#DC2626]"><Trash2 size={14}/></button>
              </div>
            ))}
          <form onSubmit={addMilestone} className="flex gap-2 pt-2">
            <Input value={milestoneTitle} onChange={(e)=>setMilestoneTitle(e.target.value)} placeholder="New milestone..." />
            <Button type="submit">Add</Button>
          </form>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} onClose={()=>setDeleteId(null)} onConfirm={remove} title="Delete goal" message="This goal and its progress history will be removed." />
    </div>
  )
}
