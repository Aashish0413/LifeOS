import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, format, isSameMonth, isSameDay, parseISO, startOfDay } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, Clock, MapPin, CalendarDays } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader, Card, Button, Badge, Modal, Field, Input, Select, Textarea, ConfirmDialog, EmptyState, LoadingState, ErrorState, Tabs } from '../../components/ui'
import { scheduleApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import type { CalendarEvent } from '../../types'

type View = 'month' | 'week' | 'day' | 'agenda'
const categories = ['Personal', 'Work', 'Study', 'Health', 'Exercise', 'Meetings', 'Other']
const empty = { title: '', description: '', date: format(new Date(), 'yyyy-MM-dd'), startTime: '09:00', endTime: '10:00', category: 'Personal', location: '', reminderMinutes: '15', priority: 'MEDIUM', color: '#0D9568' }

export function SchedulePage() {
  const [view, setView] = useState<View>('month')
  const [month, setMonth] = useState(new Date())
  const [selected, setSelected] = useState(new Date())
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<CalendarEvent | null>(null)
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')

  const range = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
    return { from: start.toISOString(), to: end.toISOString(), days: eachDayOfInterval({ start, end }) }
  }, [month])

  const load = async () => {
    setLoading(true); setErr(null)
    try { setEvents(await scheduleApi.listEvents({ from: range.from, to: range.to, category: filter || undefined, search: search || undefined })) }
    catch (e) { setErr(errorMessage(e)) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [range.from, range.to, filter])
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t) }, [search])

  const selectedEvents = events.filter((e) => isSameDay(parseISO(e.startAt), selected))
  const upcoming = useMemo(() => [...events].filter((e) => parseISO(e.startAt) >= startOfDay(new Date())).sort((a,b)=>a.startAt.localeCompare(b.startAt)).slice(0, 8), [events])

  const openCreate = (day?: Date) => {
    const d = day ?? selected
    setEditing(null); setForm({ ...empty, date: format(d, 'yyyy-MM-dd') }); setModal(true)
  }
  const openEdit = (ev: CalendarEvent) => {
    setEditing(ev)
    const s = parseISO(ev.startAt); const en = parseISO(ev.endAt)
    setForm({ title: ev.title, description: ev.description ?? '', date: format(s, 'yyyy-MM-dd'), startTime: format(s, 'HH:mm'), endTime: format(en, 'HH:mm'), category: ev.category, location: ev.location ?? '', reminderMinutes: String(ev.reminderMinutes ?? 15), priority: ev.priority, color: ev.color || '#0D9568' })
    setModal(true)
  }
  const save = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true)
    try {
      const payload = { title: form.title, description: form.description || null, startAt: `${form.date}T${form.startTime}:00`, endAt: `${form.date}T${form.endTime}:00`, category: form.category, location: form.location || null, reminderMinutes: Number(form.reminderMinutes), priority: form.priority, color: form.color }
      const res = editing ? await scheduleApi.updateEvent(editing.id, payload) : await scheduleApi.createEvent(payload)
      if (!editing && (res as CalendarEvent & { overlapWarning?: string[] }).overlapWarning?.length) toast.warning((res as CalendarEvent & { overlapWarning?: string[] }).overlapWarning![0])
      toast.success(editing ? 'Event updated' : 'Event created')
      setModal(false); load()
    } catch (e) { toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  const remove = async () => { if (!deleteId) return; try { await scheduleApi.deleteEvent(deleteId); toast.success('Event deleted'); setDeleteId(null); load() } catch (e) { toast.error(errorMessage(e)) } }

  const weekDays = eachDayOfInterval({ start: startOfWeek(selected, { weekStartsOn: 1 }), end: endOfWeek(selected, { weekStartsOn: 1 }) })
  const dayEvents = (day: Date) => events.filter((e) => isSameDay(parseISO(e.startAt), day)).sort((a,b)=>a.startAt.localeCompare(b.startAt))

  return (
    <div className="space-y-5">
      <PageHeader title="Schedule" subtitle="Plan your time, stay organized." actions={<Button onClick={() => openCreate()}><Plus size={15} /> Add Event</Button>} />

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button onClick={() => setMonth(subMonths(month, 1))} className="rounded-lg p-2 hover:bg-[var(--surface-subtle)]"><ChevronLeft size={16} /></button>
              <h2 className="min-w-[170px] text-center text-lg font-bold">{format(month, 'MMMM yyyy')}</h2>
              <button onClick={() => setMonth(addMonths(month, 1))} className="rounded-lg p-2 hover:bg-[var(--surface-subtle)]"><ChevronRight size={16} /></button>
              <Button variant="secondary" size="sm" onClick={() => { const n=new Date(); setMonth(n); setSelected(n) }}>Today</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search events..." className="h-9 w-[180px]" />
              <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-9 w-auto"><option value="">All categories</option>{categories.map((c)=><option key={c} value={c}>{c}</option>)}</Select>
              <Tabs value={view} onChange={setView} items={[{value:'month',label:'Month'},{value:'week',label:'Week'},{value:'day',label:'Day'},{value:'agenda',label:'Agenda'}]} />
            </div>
          </div>

          {loading && events.length === 0 ? <LoadingState label="Loading schedule..." /> : err && events.length === 0 ? <ErrorState message={err} onRetry={load} /> : (
            <div className="mt-4">
              {view === 'month' && (
                <>
                  <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[var(--muted)]">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d)=><div key={d} className="py-2">{d}</div>)}</div>
                  <div className="grid grid-cols-7 gap-1">
                    {range.days.map((day) => {
                      const dayEvs = dayEvents(day); const today = isSameDay(day, new Date()); const sel = isSameDay(day, selected)
                      return (
                        <button key={day.toISOString()} onClick={() => setSelected(day)} onDoubleClick={() => openCreate(day)}
                          className={`min-h-[110px] rounded-xl border p-2 text-left transition ${sel ? 'border-[#0D9568] bg-[#F0F8F3]' : 'border-[var(--border)] hover:bg-[var(--surface-subtle)]'} ${!isSameMonth(day, month) ? 'opacity-45' : ''}`}>
                          <span className={`inline-grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ${today ? 'bg-[#075B43] text-white' : ''}`}>{format(day,'d')}</span>
                          <div className="mt-1.5 space-y-1">
                            {dayEvs.slice(0,2).map((ev)=><div key={ev.id} className="truncate rounded-md px-1.5 py-1 text-[10px] font-medium text-white" style={{background: ev.color || '#0D9568'}}>{ev.title}</div>)}
                            {dayEvs.length > 2 && <p className="text-[10px] font-semibold text-[#075B43]">+{dayEvs.length-2} more</p>}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
              {view === 'week' && (
                <div className="grid gap-2 md:grid-cols-7">
                  {weekDays.map((day) => (
                    <div key={day.toISOString()} className={`rounded-xl border p-3 ${isSameDay(day, selected) ? 'border-[#0D9568] bg-[#F0F8F3]' : 'border-[var(--border)]'}`} onClick={() => setSelected(day)}>
                      <p className="text-[11px] font-semibold text-[var(--muted)]">{format(day,'EEE')}</p>
                      <p className={`mt-0.5 text-lg font-bold ${isSameDay(day,new Date()) ? 'text-[#075B43]' : ''}`}>{format(day,'d')}</p>
                      <div className="mt-3 space-y-2">{dayEvents(day).map((ev)=><button key={ev.id} onClick={(e)=>{e.stopPropagation(); openEdit(ev)}} className="w-full rounded-lg px-2 py-1.5 text-left text-[10px] font-medium text-white" style={{background:ev.color}}>{format(parseISO(ev.startAt),'h:mm a')} {ev.title}</button>)}{dayEvents(day).length===0 && <p className="text-[10px] text-[var(--muted)]">No events</p>}</div>
                    </div>
                  ))}
                </div>
              )}
              {view === 'day' && (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold">{format(selected,'EEEE, MMMM d, yyyy')}</h3>
                  {dayEvents(selected).length === 0 ? <EmptyState image="/assets/schedule/schedule-illustration.png" title="No events for this day" description="Plan your day by adding an event." action={<Button size="sm" onClick={() => openCreate(selected)}><Plus size={14}/> Add Event</Button>} /> :
                    dayEvents(selected).map((ev)=> <EventRow key={ev.id} ev={ev} onEdit={openEdit} onDelete={setDeleteId} />)}
                </div>
              )}
              {view === 'agenda' && (
                <div className="space-y-2">
                  {upcoming.length === 0 ? <EmptyState image="/assets/schedule/schedule-illustration.png" title="No upcoming events" description="Your upcoming schedule will appear here." /> :
                    upcoming.map((ev)=> <EventRow key={ev.id} ev={ev} onEdit={openEdit} onDelete={setDeleteId} showDate />)}
                </div>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-4 xl:col-span-4">
          <Card>
            <div className="mb-4 flex items-center justify-between"><h3 className="section-title">Upcoming Events</h3><CalendarDays size={16} className="text-[#0D9568]" /></div>
            <div className="space-y-3">
              {upcoming.length === 0 ? <p className="text-xs text-[var(--muted)]">No upcoming events.</p> : upcoming.slice(0,6).map((ev)=>(
                <button key={ev.id} onClick={()=>openEdit(ev)} className="flex w-full gap-3 rounded-xl border border-[var(--border)] p-3 text-left hover:bg-[var(--surface-subtle)]">
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{background:ev.color}} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">{ev.title}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--muted)]">{format(parseISO(ev.startAt),'EEE, MMM d · h:mm a')}</p>
                    <div className="mt-1.5"><Badge color="green">{ev.category}</Badge></div>
                  </div>
                </button>
              ))}
            </div>
          </Card>
          <Card>
            <h3 className="section-title">{format(selected,'EEEE, MMM d')}</h3>
            <p className="section-subtitle mb-4">Selected day details</p>
            {selectedEvents.length === 0 ? <p className="text-xs text-[var(--muted)]">No events on this day. Double-click a date to add one.</p> : (
              <div className="space-y-2">{selectedEvents.map((ev)=><div key={ev.id} className="rounded-xl bg-[var(--surface-subtle)] p-3"><p className="text-[13px] font-semibold">{ev.title}</p><p className="mt-1 text-[11px] text-[var(--muted)]">{format(parseISO(ev.startAt),'h:mm a')} - {format(parseISO(ev.endAt),'h:mm a')}</p>{ev.location && <p className="mt-1 text-[11px] text-[var(--muted)]">{ev.location}</p>}</div>)}</div>
            )}
          </Card>
        </div>
      </div>

      <Modal open={modal} onClose={()=>setModal(false)} title={editing ? 'Edit Event' : 'Add Event'} subtitle="Keep your schedule clear and intentional.">
        <form onSubmit={save} className="space-y-4">
          <Field label="Event title" required><Input value={form.title} onChange={(e)=>setForm({...form,title:e.target.value})} required /></Field>
          <Field label="Description"><Textarea value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Date" required><Input type="date" value={form.date} onChange={(e)=>setForm({...form,date:e.target.value})} required /></Field>
            <Field label="Start time" required><Input type="time" value={form.startTime} onChange={(e)=>setForm({...form,startTime:e.target.value})} required /></Field>
            <Field label="End time" required><Input type="time" value={form.endTime} onChange={(e)=>setForm({...form,endTime:e.target.value})} required /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><Select value={form.category} onChange={(e)=>setForm({...form,category:e.target.value})}>{categories.map((c)=><option key={c} value={c}>{c}</option>)}</Select></Field>
            <Field label="Priority"><Select value={form.priority} onChange={(e)=>setForm({...form,priority:e.target.value})}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></Select></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Location"><Input value={form.location} onChange={(e)=>setForm({...form,location:e.target.value})} placeholder="Optional" /></Field>
            <Field label="Reminder (minutes)"><Input type="number" min={0} value={form.reminderMinutes} onChange={(e)=>setForm({...form,reminderMinutes:e.target.value})} /></Field>
          </div>
          <Field label="Color"><Input type="color" value={form.color} onChange={(e)=>setForm({...form,color:e.target.value})} className="h-10 p-1" /></Field>
          <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={()=>setModal(false)}>Cancel</Button><Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Create event'}</Button></div>
        </form>
      </Modal>
      <ConfirmDialog open={!!deleteId} onClose={()=>setDeleteId(null)} onConfirm={remove} title="Delete event" message="This event will be removed from your schedule." />
    </div>
  )
}

function EventRow({ ev, onEdit, onDelete, showDate }: { ev: CalendarEvent; onEdit: (e: CalendarEvent) => void; onDelete: (id: string) => void; showDate?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-3.5">
      <span className="h-10 w-1.5 rounded-full" style={{background:ev.color}} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{ev.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1"><Clock size={12}/>{showDate ? format(parseISO(ev.startAt),'MMM d, ') : ''}{format(parseISO(ev.startAt),'h:mm a')} - {format(parseISO(ev.endAt),'h:mm a')}</span>
          {ev.location && <span className="inline-flex items-center gap-1"><MapPin size={12}/>{ev.location}</span>}
          <Badge color="green">{ev.category}</Badge>
        </div>
      </div>
      <div className="flex gap-1">
        <button onClick={()=>onEdit(ev)} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-subtle)]"><Pencil size={15}/></button>
        <button onClick={()=>onDelete(ev.id)} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[#FEECEC] hover:text-[#DC2626]"><Trash2 size={15}/></button>
      </div>
    </div>
  )
}
