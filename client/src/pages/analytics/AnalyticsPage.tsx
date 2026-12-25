import { useEffect, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, RadarChart, PolarGrid, PolarAngleAxis, Radar, PieChart, Pie, Cell } from 'recharts'
import { Download, TrendingUp, CheckCircle2, Flame, Target } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader, Card, Button, Select, LoadingState, ErrorState } from '../../components/ui'
import { analyticsApi } from '../../services/endpoints'
import { downloadFile, errorMessage } from '../../services/api'
import type { AnalyticsData } from '../../types'

const COLORS = ['#075B43','#0D9568','#3B82F6','#F59E0B','#EF4444','#8B5CF6','#14B8A6']

export function AnalyticsPage() {
  const [range, setRange] = useState<'7d' | '30d' | '3m' | '1y'>('30d')
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  const load = async () => { setLoading(true); setErr(null); try { setData(await analyticsApi.get(range)) } catch(e){ setErr(errorMessage(e)) } finally { setLoading(false) } }
  useEffect(()=>{ load() }, [range])

  const exportReport = async (kind: 'all'|'tasks'|'routines'|'finance'|'goals'|'notes'|'events', fmt: 'xlsx'|'json') => {
    try { await downloadFile(`/settings/export?type=${kind}&format=${fmt}`, `lifeos-${kind}.${fmt}`); toast.success(`${kind} export downloaded`) } catch(e){ toast.error(errorMessage(e)) }
  }

  const radarData = data ? [
    { label: 'Tasks', value: data.tasks.completionRate },
    { label: 'Routines', value: data.routines.successRate },
    { label: 'Goals', value: data.goals.overallProgress },
    { label: 'Focus', value: Math.min(100, Math.round((data.schedule.totalHours / Math.max(1, Number(range.replace(/\D/g,'')) || 30)) * 20)) },
    { label: 'Consistency', value: Math.round(avg(data.routines.dailyConsistency.map((d) => d.percent))) },
  ] : []

  return (
    <div className="space-y-5">
      <PageHeader title="Analytics" subtitle="Understand your progress. Improve your life." actions={<div className="flex items-center gap-2"><Select value={range} onChange={(e)=>setRange(e.target.value as typeof range)} className="h-9 w-[150px]"><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="3m">Last 3 months</option><option value="1y">Last year</option></Select><Button variant="secondary" onClick={()=>exportReport('all','xlsx')}><Download size={15}/> Export</Button></div>} />

      {loading && !data ? <LoadingState label="Loading analytics..." /> : err && !data ? <ErrorState message={err} onRetry={load} /> : !data ? null : (<>
        <div className="grid gap-4 md:grid-cols-4">
          <Kpi title="Productivity Score" value={`${data.productivityScore}%`} hint={`${data.productivityChange >= 0 ? '+' : ''}${data.productivityChange}% vs previous`} icon={<TrendingUp size={18}/>} color="#075B43" bg="#E1F3E9" />
          <Kpi title="Tasks Completed" value={`${data.tasks.completed}/${data.tasks.total}`} hint={`${data.tasks.completionRate}% completion rate`} icon={<CheckCircle2 size={18}/>} color="#2563EB" bg="#E8F1FE" />
          <Kpi title="Current Streak" value={`${data.routines.currentStreak} days`} hint={`Longest: ${data.routines.longestStreak} days`} icon={<Flame size={18}/>} color="#D97706" bg="#FEF3E2" />
          <Kpi title="Goals Progress" value={`${data.goals.overallProgress}%`} hint={`${data.goals.completed}/${data.goals.total} goals completed`} icon={<Target size={18}/>} color="#0D9568" bg="#E1F3E9" />
        </div>

        <div className="grid gap-4 xl:grid-cols-12">
          <Card className="xl:col-span-8">
            <h2 className="section-title">Productivity Trend</h2>
            <p className="section-subtitle mb-4">Your overall score over time</p>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.productivityTrend}>
                  <defs><linearGradient id="pt" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0D9568" stopOpacity={0.25}/><stop offset="100%" stopColor="#0D9568" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDF2EF" vertical={false} />
                  <XAxis dataKey="label" tick={{fontSize:11,fill:'#64746C'}} axisLine={false} tickLine={false} />
                  <YAxis tick={{fontSize:11,fill:'#64746C'}} axisLine={false} tickLine={false} domain={[0,100]} />
                  <Tooltip contentStyle={{borderRadius:12,border:'1px solid #E5ECE7',fontSize:12}} />
                  <Area type="monotone" dataKey="value" stroke="#075B43" fill="url(#pt)" strokeWidth={2} name="Score" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="xl:col-span-4">
            <h2 className="section-title">Time Distribution</h2>
            <p className="section-subtitle mb-2">Scheduled hours by category</p>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart><Pie data={data.schedule.byCategory} dataKey="hours" nameKey="category" innerRadius={55} outerRadius={82} paddingAngle={3}>{data.schedule.byCategory.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]} />)}</Pie><Tooltip formatter={(v)=>`${v}h`} /></PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5">{data.schedule.byCategory.slice(0,5).map((d,i)=>(<div key={d.category} className="flex items-center justify-between text-xs"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{background:COLORS[i%COLORS.length]}} />{d.category}</span><span className="font-semibold">{d.hours}h</span></div>))}{data.schedule.byCategory.length===0 && <p className="text-xs text-[var(--muted)]">No schedule data yet.</p>}</div>
          </Card>
        </div>

        <div className="grid gap-4 xl:grid-cols-12">
          <Card className="xl:col-span-6">
            <h2 className="section-title">Weekly Task Activity</h2>
            <p className="section-subtitle mb-4">Completed vs created tasks</p>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.tasks.weekly} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDF2EF" vertical={false} />
                  <XAxis dataKey="day" tick={{fontSize:11,fill:'#64746C'}} axisLine={false} tickLine={false} />
                  <YAxis tick={{fontSize:11,fill:'#64746C'}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{borderRadius:12,border:'1px solid #E5ECE7',fontSize:12}} />
                  <Bar dataKey="completed" name="Completed" fill="#0D9568" radius={[6,6,0,0]} />
                  <Bar dataKey="created" name="Created" fill="#CFE7DA" radius={[6,6,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="xl:col-span-6">
            <h2 className="section-title">Productivity Balance</h2>
            <p className="section-subtitle mb-4">Your consistency across areas</p>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#E5ECE7" />
                  <PolarAngleAxis dataKey="label" tick={{fontSize:11, fill:'#64746C'}} />
                  <Radar dataKey="value" stroke="#075B43" fill="#0D9568" fillOpacity={0.2} strokeWidth={2} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="grid gap-4 xl:grid-cols-12">
          <Card className="xl:col-span-7">
            <h2 className="section-title">Routine Consistency</h2>
            <p className="section-subtitle mb-4">Daily routine completion rate</p>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.routines.dailyConsistency}>
                  <defs><linearGradient id="rc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B82F6" stopOpacity={0.2}/><stop offset="100%" stopColor="#3B82F6" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDF2EF" vertical={false} />
                  <XAxis dataKey="day" tick={{fontSize:10,fill:'#64746C'}} axisLine={false} tickLine={false} />
                  <YAxis tick={{fontSize:11,fill:'#64746C'}} axisLine={false} tickLine={false} domain={[0,100]} />
                  <Tooltip contentStyle={{borderRadius:12,border:'1px solid #E5ECE7',fontSize:12}} />
                  <Area type="monotone" dataKey="percent" stroke="#3B82F6" fill="url(#rc)" strokeWidth={2} name="Completion %" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="xl:col-span-5">
            <h2 className="section-title">Goal Progress</h2>
            <p className="section-subtitle mb-4">Progress by active goal</p>
            <div className="space-y-3">
              {data.goals.progress.length === 0 ? <p className="text-sm text-[var(--muted)]">No goal progress data yet.</p> : data.goals.progress.slice(0,6).map((g) => (
                <div key={g.id}>
                  <div className="mb-1 flex justify-between text-[11px]"><span className="font-medium">{g.title}</span><span className="text-[var(--muted)]">{g.percent}%</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#EDF2EF]"><div className="h-full rounded-full bg-[#0D9568]" style={{width:`${g.percent}%`}} /></div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card>
          <div className="mb-4"><h2 className="section-title">Exports</h2><p className="section-subtitle">Download your LifeOS data</p></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(['all','tasks','finance','goals','notes','routines'] as const).map((kind) => (
              <div key={kind} className="rounded-xl border border-[var(--border)] p-4">
                <p className="text-sm font-semibold capitalize">{kind}</p>
                <p className="mt-1 text-[11px] text-[var(--muted)]">Export as file</p>
                <div className="mt-3 flex gap-2">
                  {(['xlsx','json'] as const).map((fmt) => <button key={fmt} onClick={()=>exportReport(kind,fmt)} className="rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1.5 text-[11px] font-semibold uppercase hover:bg-[#E1F3E9]">{fmt}</button>)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </>)}
    </div>
  )
}

function Kpi({ title, value, hint, icon, color, bg }: { title:string; value:string; hint:string; icon:React.ReactNode; color:string; bg:string }) {
  return <Card className="p-5"><div className="flex items-start justify-between"><div><p className="text-xs font-semibold text-[var(--muted)]">{title}</p><p className="mt-2 text-2xl font-extrabold">{value}</p><p className="mt-1 text-[11px] text-[var(--muted)]">{hint}</p></div><span className="grid h-10 w-10 place-items-center rounded-xl" style={{background:bg,color}}>{icon}</span></div></Card>
}
function avg(nums: number[]) { return nums.length ? nums.reduce((a,b)=>a+b,0)/nums.length : 0 }
