import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { financeService, type Transaction, type TransactionCategory } from '../finance.service'

interface Props { organizationId: string; branchId: string; memberId: string; canManage: boolean }
const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100'

export function FinancePanel({ organizationId, branchId, memberId, canManage }: Props) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [categories, setCategories] = useState<TransactionCategory[]>([])
  const [typeFilter, setTypeFilter] = useState('todos')
  const [categoryFilter, setCategoryFilter] = useState('todos')
  const [dialog, setDialog] = useState(false)
  const [type, setType] = useState<'ingreso'|'egreso'>('ingreso')
  const [categoryId, setCategoryId] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    try { const result = await financeService.list(organizationId, branchId); setTransactions(result.transactions); setCategories(result.categories) }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar los movimientos.') }
  }
  useEffect(() => { void load() }, [organizationId, branchId])
  const visibleCategories = categories.filter(c => c.type === type)
  const filtered = useMemo(() => transactions.filter(t => (typeFilter === 'todos' || t.type === typeFilter) && (categoryFilter === 'todos' || t.category_id === categoryFilter)), [transactions,typeFilter,categoryFilter])
  const income = transactions.filter(t=>t.type==='ingreso').reduce((s,t)=>s+Number(t.amount),0)
  const expense = transactions.filter(t=>t.type==='egreso').reduce((s,t)=>s+Number(t.amount),0)

  function openDialog() { setType('ingreso'); setCategoryId(''); setDescription(''); setAmount(''); setDate(new Date().toLocaleDateString('en-CA')); setError(''); setDialog(true) }
  async function save(event: FormEvent) {
    event.preventDefault(); const value=Number(amount)
    if (!categoryId || !Number.isFinite(value) || value<=0) { setError('Selecciona una categoría e ingresa un monto válido.'); return }
    const category=categories.find(c=>c.id===categoryId)
    setBusy(true);setError('')
    try {
      await financeService.create({organization_id:organizationId,branch_id:branchId,created_by:memberId,description:description.trim()||category?.label||'Movimiento manual',amount:value,type,category_id:categoryId,occurred_at:new Date(`${date}T12:00:00`).toISOString()})
      setDialog(false);setNotice('Movimiento financiero registrado.');await load()
    } catch(e) { setError(e instanceof Error?e.message:'No se pudo guardar el movimiento.') }
    finally {setBusy(false)}
  }

  return <section className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5 shadow-sm"><div><p className="text-sm font-semibold text-brand-700">Finanzas · Movimientos</p><h2 className="mt-1 text-xl font-bold">Ingresos y Egresos</h2><p className="mt-1 text-sm text-slate-600">Registra ventas, otros ingresos, nómina, servicios y gastos.</p></div>{canManage&&<button onClick={openDialog} className="min-h-11 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white">＋ Registrar movimiento</button>}</header>
    {error&&!dialog&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">✓ {notice}</p>}
    <div className="grid gap-3 sm:grid-cols-3"><article className="rounded-xl border-2 border-emerald-300 bg-white p-4"><p className="text-xs text-slate-500">Total ingresos</p><p className="mt-1 text-xl font-black text-emerald-600">{money.format(income)}</p></article><article className="rounded-xl border-2 border-rose-300 bg-white p-4"><p className="text-xs text-slate-500">Total egresos</p><p className="mt-1 text-xl font-black text-rose-600">{money.format(expense)}</p></article><article className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Balance neto</p><p className="mt-1 text-xl font-black text-blue-600">{money.format(income-expense)}</p></article></div>
    <div className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Tipo de movimiento<select className={`${field} mt-1`} value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="todos">Todos</option><option value="ingreso">Ingresos</option><option value="egreso">Egresos</option></select></label><label className="text-xs font-semibold text-slate-600">Categoría<select className={`${field} mt-1`} value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="todos">Todas las categorías</option>{categories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label></div>
    <div className="space-y-3 md:hidden">{filtered.map(tx=>{const cat=categories.find(c=>c.id===tx.category_id);return <article key={tx.id} className="rounded-xl border bg-white p-4"><div className="flex justify-between gap-3"><div className="min-w-0"><p className="break-words font-semibold">{tx.description}</p><p className="mt-1 text-xs text-slate-500">{cat?.label??'Sin categoría'} · {new Date(tx.occurred_at).toLocaleDateString('es-CO')}</p></div><strong className={tx.type==='ingreso'?'text-emerald-600':'text-rose-600'}>{tx.type==='ingreso'?'+':'−'}{money.format(Number(tx.amount))}</strong></div></article>})}{!filtered.length&&<p className="rounded-xl border bg-white p-6 text-center text-sm text-slate-500">No hay transacciones que coincidan con los filtros.</p>}</div>
    <div className="hidden overflow-x-auto rounded-xl border bg-white md:block"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr>{['Fecha','Descripción','Categoría','Tipo','Monto'].map(label=><th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y">{filtered.map(tx=><tr key={tx.id}><td className="px-4 py-3">{new Date(tx.occurred_at).toLocaleDateString('es-CO')}</td><td className="px-4 py-3">{tx.description}</td><td className="px-4 py-3">{categories.find(c=>c.id===tx.category_id)?.label??'—'}</td><td className="px-4 py-3 capitalize">{tx.type}</td><td className={`px-4 py-3 font-bold ${tx.type==='ingreso'?'text-emerald-600':'text-rose-600'}`}>{money.format(Number(tx.amount))}</td></tr>)}</tbody></table>{!filtered.length&&<p className="p-6 text-center text-sm text-slate-500">No hay transacciones que coincidan con los filtros.</p>}</div>
    {dialog&&<div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"><form onSubmit={e=>void save(e)} className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"><header className="flex items-center justify-between"><h3 className="font-bold">Registrar movimiento</h3><button type="button" onClick={()=>setDialog(false)} className="text-xl">×</button></header>{error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}<div className="grid grid-cols-2 gap-2"><button type="button" onClick={()=>{setType('ingreso');setCategoryId('')}} className={`rounded-lg border p-2 font-bold ${type==='ingreso'?'border-emerald-500 bg-emerald-600 text-white':''}`}>Ingreso (+)</button><button type="button" onClick={()=>{setType('egreso');setCategoryId('')}} className={`rounded-lg border p-2 font-bold ${type==='egreso'?'border-rose-500 bg-rose-600 text-white':''}`}>Egreso (−)</button></div><label className="block text-sm font-semibold">Categoría<select className={`${field} mt-1`} value={categoryId} onChange={e=>setCategoryId(e.target.value)} required><option value="">Seleccionar...</option>{visibleCategories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label><label className="block text-sm font-semibold">Monto<input className={`${field} mt-1`} type="number" min="1" step="1" value={amount} onChange={e=>setAmount(e.target.value)} required/></label><label className="block text-sm font-semibold">Descripción (opcional)<input className={`${field} mt-1`} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Detalle del movimiento" maxLength={180}/></label><label className="block text-sm font-semibold">Fecha<input className={`${field} mt-1`} type="date" value={date} onChange={e=>setDate(e.target.value)} required/></label><button disabled={busy} className={`w-full rounded-lg p-3 font-bold text-white disabled:opacity-50 ${type==='ingreso'?'bg-emerald-600':'bg-rose-600'}`}>{busy?'Guardando...':'Guardar movimiento'}</button></form></div>}
  </section>
}
