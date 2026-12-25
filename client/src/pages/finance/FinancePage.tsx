import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Plus, Pencil, Trash2, Wallet, TrendingUp, TrendingDown, PiggyBank, Download } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell } from 'recharts'
import { PageHeader, Card, Button, Modal, Field, Input, Select, Textarea, ConfirmDialog, EmptyState, LoadingState, ErrorState, Badge, Tabs, ProgressBar } from '../../components/ui'
import { financeApi } from '../../services/endpoints'
import { downloadFile, errorMessage } from '../../services/api'
import type { FinanceSummary, FinanceAnalytics, Transaction, Budget } from '../../types'

const expenseCats = ['Housing','Food','Transport','Shopping','Bills','Utilities','Health','Education','Entertainment','Other']
const incomeCats = ['Salary','Freelance','Business','Investment','Gift','Other']
const COLORS = ['#075B43','#0D9568','#3B82F6','#F59E0B','#EF4444','#8B5CF6','#14B8A6','#64746C']

export function FinancePage() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null)
  const [analytics, setAnalytics] = useState<FinanceAnalytics | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [tab, setTab] = useState<'all'|'income'|'expense'|'budget'>('all')
  const [modal, setModal] = useState<'income'|'expense'|'budget'|null>(null)
  const [editing, setEditing] = useState<Transaction | Budget | null>(null)
  const [deleteTx, setDeleteTx] = useState<Transaction | null>(null)
  const [search, setSearch] = useState('')

  const load = async () => { setLoading(true); setErr(null); try { const [s,a,t,b] = await Promise.all([financeApi.summary(), financeApi.analytics(), financeApi.transactions({ search: search || undefined }), financeApi.budgets()]); setSummary(s); setAnalytics(a); setTransactions(t); setBudgets(b) } catch(e){ setErr(errorMessage(e)) } finally { setLoading(false) } }
  useEffect(()=>{ load() }, [])
  useEffect(()=>{ const t=setTimeout(load,300); return ()=>clearTimeout(t) }, [search])

  const filteredTx = useMemo(()=> transactions.filter((t)=> tab==='all' ? true : tab==='income' ? t.type==='INCOME' : tab==='expense' ? t.type==='EXPENSE' : true), [transactions, tab])

  const openIncome = (tx?: Transaction) => { setEditing(tx ?? null); setModal('income') }
  const openExpense = (tx?: Transaction) => { setEditing(tx ?? null); setModal('expense') }
  const openBudget = (b?: Budget) => { setEditing(b ?? null); setModal('budget') }

  const onDelete = async () => { if (!deleteTx) return; try { if (deleteTx.type==='INCOME') await financeApi.deleteIncome(deleteTx.id); else await financeApi.deleteExpense(deleteTx.id); toast.success('Transaction deleted'); setDeleteTx(null); load() } catch(e){ toast.error(errorMessage(e)) } }
  const exportTx = async () => { try { await downloadFile('/finance/export/xlsx', 'lifeos-transactions.xlsx'); toast.success('Transactions exported') } catch(e){ toast.error(errorMessage(e)) } }

  const budgetMonth = budgets[0]
  const budgetRows = (budgetMonth?.categories ?? []).map((c) => {
    const spent = analytics?.budgetProgress.find((p)=>p.category===c.category)?.spent ?? c.spent ?? 0
    const limit = c.limit
    return { ...c, spent, percent: limit ? Math.min(100, Math.round((spent/limit)*100)) : 0 }
  })

  return (
    <div className="space-y-5">
      <PageHeader title="Finance" subtitle="Track your money. Plan your future." actions={<div className="flex gap-2"><Button variant="secondary" onClick={exportTx}><Download size={15}/> Export</Button><Button onClick={()=>openIncome()}><Plus size={15}/> Add Income</Button><Button variant="emerald" onClick={()=>openExpense()}><Plus size={15}/> Add Expense</Button></div>} />

      {loading && !summary ? <LoadingState label="Loading finance..." /> : err && !summary ? <ErrorState message={err} onRetry={load} /> : (<>
        <div className="grid gap-4 md:grid-cols-3">
          <SummaryCard title="Total Income" value={summary?.totalIncome ?? 0} delta={summary?.incomeChange ?? 0} icon={<TrendingUp size={20}/>} color="#0D9568" bg="#E1F3E9" />
          <SummaryCard title="Total Expenses" value={summary?.totalExpenses ?? 0} delta={summary?.expenseChange ?? 0} icon={<TrendingDown size={20}/>} color="#EF4444" bg="#FEECEC" invert />
          <SummaryCard title="Remaining Balance" value={summary?.remainingBalance ?? 0} delta={(summary?.incomeChange ?? 0) - (summary?.expenseChange ?? 0)} icon={<Wallet size={20}/>} color="#075B43" bg="#E1F3E9" />
        </div>

        <div className="grid gap-4 xl:grid-cols-12">
          <Card className="xl:col-span-8">
            <div className="mb-4 flex items-center justify-between"><div><h2 className="section-title">Income vs Expenses</h2><p className="section-subtitle">Last 6 months overview</p></div></div>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary?.monthly ?? []}>
                  <defs>
                    <linearGradient id="incG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0D9568" stopOpacity={0.25}/><stop offset="100%" stopColor="#0D9568" stopOpacity={0}/></linearGradient>
                    <linearGradient id="expG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#EF4444" stopOpacity={0.18}/><stop offset="100%" stopColor="#EF4444" stopOpacity={0}/></linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDF2EF" vertical={false} />
                  <XAxis dataKey="month" tick={{fontSize:11, fill:'#64746C'}} axisLine={false} tickLine={false} />
                  <YAxis tick={{fontSize:11, fill:'#64746C'}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{borderRadius:12,border:'1px solid #E5ECE7',fontSize:12}} />
                  <Area type="monotone" dataKey="income" name="Income" stroke="#0D9568" fill="url(#incG)" strokeWidth={2} />
                  <Area type="monotone" dataKey="expense" name="Expense" stroke="#EF4444" fill="url(#expG)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="xl:col-span-4">
            <h2 className="section-title">Spending by Category</h2>
            <p className="section-subtitle mb-2">Where your money goes</p>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart><Pie data={summary?.categoryExpenses ?? []} dataKey="amount" nameKey="category" innerRadius={58} outerRadius={86} paddingAngle={3}>{(summary?.categoryExpenses ?? []).map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]} />)}</Pie><Tooltip /></PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5">{(summary?.categoryExpenses ?? []).slice(0,5).map((c,i)=>(<div key={c.category} className="flex items-center justify-between text-xs"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{background:COLORS[i%COLORS.length]}} />{c.category}</span><span className="font-semibold">Rs. {c.amount.toLocaleString()}</span></div>))}</div>
          </Card>
        </div>

        <div className="grid gap-4 xl:grid-cols-12">
          <Card className="xl:col-span-8" padded={false}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] p-5">
              <div><h2 className="section-title">Transactions</h2><p className="section-subtitle">Income and expense history</p></div>
              <div className="flex items-center gap-2">
                <Input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search transactions..." className="h-9 w-[200px]" />
                <Tabs value={tab} onChange={setTab} items={[{value:'all',label:'All'},{value:'income',label:'Income'},{value:'expense',label:'Expense'}]} />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-[13px]">
                <thead className="bg-[var(--surface-subtle)] text-[11px] uppercase tracking-wider text-[var(--muted)]"><tr><th className="px-5 py-3 font-semibold">Title</th><th className="px-4 py-3 font-semibold">Category</th><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3 font-semibold">Type</th><th className="px-4 py-3 font-semibold">Amount</th><th className="px-5 py-3 text-right font-semibold">Actions</th></tr></thead>
                <tbody>
                  {filteredTx.length === 0 ? <tr><td colSpan={6}><EmptyState image="/assets/finance/empty-transactions.png" title="No transactions yet" description="Add your first income or expense to start tracking." /></td></tr> :
                    filteredTx.map((t) => (
                      <tr key={t.id} className="border-t border-[var(--border)] hover:bg-[var(--surface-subtle)]/60">
                        <td className="px-5 py-3.5"><p className="font-semibold">{t.title}</p>{t.description && <p className="text-[11px] text-[var(--muted)]">{t.description}</p>}</td>
                        <td className="px-4 py-3.5 text-xs text-[var(--muted)]">{t.category}</td>
                        <td className="px-4 py-3.5 text-xs text-[var(--muted)]">{t.date ? format(parseISO(t.date), 'MMM d, yyyy') : '—'}</td>
                        <td className="px-4 py-3.5"><Badge color={t.type==='INCOME' ? 'green' : 'red'}>{t.type.toLowerCase()}</Badge></td>
                        <td className={`px-4 py-3.5 font-bold ${t.type==='INCOME' ? 'text-[#0D9568]' : 'text-[#EF4444]'}`}>{t.type==='INCOME' ? '+' : '-'}Rs. {t.amount.toLocaleString()}</td>
                        <td className="px-5 py-3.5"><div className="flex justify-end gap-1"><button onClick={()=> t.type==='INCOME' ? openIncome(t) : openExpense(t)} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-subtle)]"><Pencil size={15}/></button><button onClick={()=>setDeleteTx(t)} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[#FEECEC] hover:text-[#DC2626]"><Trash2 size={15}/></button></div></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="xl:col-span-4">
            <div className="mb-4 flex items-center justify-between"><div><h2 className="section-title">Budget</h2><p className="section-subtitle">Monthly spending limits</p></div><button onClick={()=>openBudget(budgetMonth)} className="text-xs font-semibold text-[#0D9568] hover:underline">{budgetMonth ? 'Edit' : 'Set budget'}</button></div>
            <div className="rounded-xl bg-[#F0F8F3] p-4">
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#075B43]"><PiggyBank size={18}/></span><div><p className="text-[11px] text-[var(--muted)]">Monthly limit</p><p className="text-lg font-extrabold">Rs. {(summary?.budgetLimit ?? 0).toLocaleString()}</p></div></div>
              <div className="mt-3"><div className="mb-1 flex justify-between text-[11px] text-[var(--muted)]"><span>Spent: Rs. {(summary?.totalExpenses ?? 0).toLocaleString()}</span><span>Left: Rs. {(summary?.budgetRemaining ?? 0).toLocaleString()}</span></div><ProgressBar value={summary?.budgetLimit ? ((summary.totalExpenses / summary.budgetLimit) * 100) : 0} color={(summary?.budgetRemaining ?? 0) < 0 ? '#EF4444' : '#0D9568'} /></div>
            </div>
            <div className="mt-4 space-y-3">
              {budgetRows.length === 0 ? <p className="text-xs text-[var(--muted)]">No category budgets set yet.</p> : budgetRows.map((c) => (
                <div key={c.category}><div className="mb-1 flex justify-between text-[11px]"><span className="font-medium">{c.category}</span><span className="text-[var(--muted)]">Rs. {c.spent.toLocaleString()} / {c.limit.toLocaleString()}</span></div><ProgressBar value={c.percent} color={c.percent > 90 ? '#EF4444' : c.percent > 70 ? '#F59E0B' : '#0D9568'} height={6} /></div>
              ))}
            </div>
            <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={()=>openBudget(budgetMonth)}><Plus size={14}/> {budgetMonth ? 'Update Budget' : 'Create Budget'}</Button>
          </Card>
        </div>
      </>)}

      <TxModal type="income" open={modal==='income'} onClose={()=>setModal(null)} onSaved={()=>{setModal(null); load()}} initial={editing && modal==='income' ? (editing as Transaction) : null} />
      <TxModal type="expense" open={modal==='expense'} onClose={()=>setModal(null)} onSaved={()=>{setModal(null); load()}} initial={editing && modal==='expense' ? (editing as Transaction) : null} />
      <BudgetModal open={modal==='budget'} onClose={()=>setModal(null)} onSaved={()=>{setModal(null); load()}} initial={editing && modal==='budget' ? (editing as Budget) : null} />
      <ConfirmDialog open={!!deleteTx} onClose={()=>setDeleteTx(null)} onConfirm={onDelete} title="Delete transaction" message="This transaction will be permanently removed." />
    </div>
  )
}

function SummaryCard({ title, value, delta, icon, color, bg, invert }: { title: string; value: number; delta: number; icon: React.ReactNode; color: string; bg: string; invert?: boolean }) {
  const good = invert ? delta <= 0 : delta >= 0
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--muted)]">{title}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight">Rs. {value.toLocaleString()}</p>
          <p className={`mt-1.5 text-[11px] font-medium ${good ? 'text-[#0D9568]' : 'text-[#EF4444]'}`}>{delta >= 0 ? '+' : ''}{delta}% from last month</p>
        </div>
        <span className="grid h-11 w-11 place-items-center rounded-full" style={{background:bg, color}}>{icon}</span>
      </div>
    </Card>
  )
}

function TxModal({ type, open, onClose, onSaved, initial }: { type:'income'|'expense'; open:boolean; onClose:()=>void; onSaved:()=>void; initial: Transaction | null }) {
  const isIncome = type === 'income'
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ title:'', category: isIncome?'Salary':'Food', amount:'', date: format(new Date(),'yyyy-MM-dd'), paymentMethod:'Cash', description:'' })
  useEffect(()=>{ if (open) setForm({ title: initial?.title ?? '', category: initial?.category ?? (isIncome?'Salary':'Food'), amount: initial?.amount?.toString() ?? '', date: initial?.date?.slice(0,10) ?? format(new Date(),'yyyy-MM-dd'), paymentMethod: initial?.paymentMethod ?? 'Cash', description: initial?.description ?? '' }) }, [open, initial, isIncome])
  const submit = async (e: FormEvent) => { e.preventDefault(); setSaving(true); try { const payload = { title: form.title, category: form.category, amount: Number(form.amount), date: form.date, description: form.description || null, ...(isIncome ? {} : { paymentMethod: form.paymentMethod }) }; if (initial) { if (isIncome) await financeApi.updateIncome(initial.id, payload); else await financeApi.updateExpense(initial.id, payload); toast.success('Transaction updated') } else { if (isIncome) await financeApi.createIncome(payload); else await financeApi.createExpense(payload); toast.success(isIncome ? 'Income added' : 'Expense added') } onSaved() } catch(e){ toast.error(errorMessage(e)) } finally { setSaving(false) } }
  const cats = isIncome ? incomeCats : expenseCats
  return (
    <Modal open={open} onClose={onClose} title={initial ? `Edit ${isIncome?'Income':'Expense'}` : `Add ${isIncome?'Income':'Expense'}`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title" required><Input value={form.title} onChange={(e)=>setForm({...form,title:e.target.value})} required /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category"><Select value={form.category} onChange={(e)=>setForm({...form,category:e.target.value})}>{Array.from(new Set([...cats, ...(form.category ? [form.category] : [])])).map((c)=><option key={c} value={c}>{c}</option>)}</Select></Field>
          <Field label="Amount (Rs.)" required><Input type="number" min={0} step="0.01" value={form.amount} onChange={(e)=>setForm({...form,amount:e.target.value})} required /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" required><Input type="date" value={form.date} onChange={(e)=>setForm({...form,date:e.target.value})} required /></Field>
          {!isIncome && <Field label="Payment method"><Select value={form.paymentMethod} onChange={(e)=>setForm({...form,paymentMethod:e.target.value})}>{['Cash','Bank Transfer','Card','eSewa','Khalti','Other'].map((m)=><option key={m} value={m}>{m}</option>)}</Select></Field>}
        </div>
        <Field label="Description"><Textarea value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} /></Field>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={saving}>{initial ? 'Save changes' : `Add ${isIncome?'income':'expense'}`}</Button></div>
      </form>
    </Modal>
  )
}

function BudgetModal({ open, onClose, onSaved, initial }: { open:boolean; onClose:()=>void; onSaved:()=>void; initial: Budget | null }) {
  const [saving, setSaving] = useState(false)
  const [month, setMonth] = useState(format(new Date(),'yyyy-MM'))
  const [total, setTotal] = useState('30000')
  const [rows, setRows] = useState<Array<{category:string; limit:string}>>([{category:'Food',limit:'8000'},{category:'Transport',limit:'3000'},{category:'Bills',limit:'5000'}])
  useEffect(()=>{ if(open){ setMonth(initial?.month ?? format(new Date(),'yyyy-MM')); setTotal(String(initial?.totalLimit ?? 30000)); setRows(initial?.categories?.length ? initial.categories.map((c)=>({category:c.category, limit:String(c.limit)})) : [{category:'Food',limit:'8000'},{category:'Transport',limit:'3000'},{category:'Bills',limit:'5000'}]) } }, [open, initial])
  const submit = async (e: FormEvent) => { e.preventDefault(); setSaving(true); try { const payload = { month, totalLimit: Number(total), categories: rows.filter((r)=>r.category && r.limit).map((r)=>({category:r.category, limit:Number(r.limit)})) }; if (initial) await financeApi.updateBudget(initial.id, payload); else await financeApi.createBudget(payload); toast.success('Budget saved'); onSaved() } catch(e){ toast.error(errorMessage(e)) } finally { setSaving(false) } }
  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Budget' : 'Set Monthly Budget'} subtitle="Plan spending limits by category.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Month" required><Input type="month" value={month} onChange={(e)=>setMonth(e.target.value)} required /></Field>
          <Field label="Total limit (Rs.)" required><Input type="number" min={0} value={total} onChange={(e)=>setTotal(e.target.value)} required /></Field>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between"><span className="label mb-0">Category limits</span><button type="button" onClick={()=>setRows([...rows,{category:'',limit:''}])} className="text-[11px] font-semibold text-[#0D9568]">+ Add category</button></div>
          <div className="space-y-2">{rows.map((r,i)=>(<div key={i} className="grid grid-cols-[1fr_140px_32px] gap-2"><Input value={r.category} onChange={(e)=>setRows(rows.map((x,idx)=>idx===i?{...x,category:e.target.value}:x))} placeholder="Category" /><Input type="number" min={0} value={r.limit} onChange={(e)=>setRows(rows.map((x,idx)=>idx===i?{...x,limit:e.target.value}:x))} placeholder="Limit" /><button type="button" onClick={()=>setRows(rows.filter((_,idx)=>idx!==i))} className="text-[var(--muted)] hover:text-[#DC2626]"><Trash2 size={15}/></button></div>))}</div>
        </div>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={saving}>Save budget</Button></div>
      </form>
    </Modal>
  )
}
