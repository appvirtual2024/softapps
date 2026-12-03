import { useEffect, useState, type FormEvent } from 'react'
import { payrollService, type Employee, type PayrollBill } from '../payroll.service'

interface Props { organizationId: string; branchId: string; memberId: string; canManage: boolean }
const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100'
type Draft = { name: string; role: string; base_salary: string; phone: string; email: string; id_type: string; id_number: string }
const blank: Draft = { name: '', role: 'Cajero / Vendedor', base_salary: '', phone: '', email: '', id_type: 'CC', id_number: '' }

export function PayrollPanel({ organizationId, branchId, memberId, canManage }: Props) {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [bills, setBills] = useState<PayrollBill[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [draft, setDraft] = useState<Draft>(blank)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [paying, setPaying] = useState<PayrollBill | null>(null)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'efectivo' | 'transferencia' | 'mixto'>('efectivo')
  const [cash, setCash] = useState('')
  const due = paying ? Number(paying.amount) - Number(paying.paid_amount) : 0
  const paymentAmount = Number(amount) || 0
  const cashAmount = method === 'efectivo' ? paymentAmount : method === 'mixto' ? Number(cash) || 0 : 0
  const transferAmount = method === 'transferencia' ? paymentAmount : method === 'mixto' ? Math.max(0, paymentAmount - (Number(cash) || 0)) : 0

  async function load() {
    setLoading(true)
    try {
      const [employeeRows, billRows] = await Promise.all([payrollService.listEmployees(organizationId), payrollService.listBills(organizationId)])
      setEmployees(employeeRows); setBills(billRows)
    }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudieron cargar los empleados.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [organizationId])

  function openCreate() { setEditing(null); setDraft(blank); setError(''); setDialog(true) }
  function openEdit(employee: Employee) {
    setEditing(employee)
    setDraft({ name: employee.name, role: employee.role, base_salary: employee.base_salary == null ? '' : String(employee.base_salary), phone: employee.phone ?? '', email: employee.email ?? '', id_type: employee.id_type, id_number: employee.id_number ?? '' })
    setError(''); setDialog(true)
  }

  async function saveEmployee(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    const salary = draft.base_salary.trim() ? Number(draft.base_salary) : null
    if (salary !== null && (!Number.isFinite(salary) || salary < 0)) { setError('El sueldo debe ser un valor válido igual o mayor a cero.'); setBusy(false); return }
    try {
      const input = { name: draft.name.trim(), role: draft.role.trim(), base_salary: salary, phone: draft.phone.trim() || null, email: draft.email.trim() || null, id_type: draft.id_type, id_number: draft.id_number.trim() || null }
      if (editing) await payrollService.updateEmployee(editing.id, input)
      else await payrollService.createEmployee(organizationId, input)
      setDialog(false); setNotice(editing ? 'Empleado actualizado.' : 'Empleado registrado.'); await load()
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar el empleado.') }
    finally { setBusy(false) }
  }

  async function createBill(employee: Employee) {
    if (!employee.base_salary || employee.base_salary <= 0) { setError(`Registra un sueldo base válido para ${employee.name} antes de generar su cuenta.`); return }
    const today = new Date().toISOString().slice(0, 10)
    setError(''); setNotice('')
    try {
      const monthStart = `${today.slice(0, 7)}-01`
      if (bills.some(b => b.employee_id === employee.id && b.period_start === monthStart)) { setError(`Ya existe una cuenta de nómina para ${employee.name} en este mes.`); return }
      const bill = await payrollService.createBill({ organization_id: organizationId, branch_id: branchId, employee_id: employee.id, employee_name: employee.name, concept: 'Sueldo mensual', amount: Number(employee.base_salary), period_start: monthStart, period_end: today, due_date: today, created_by: memberId })
      setBills(current => [bill, ...current]); setNotice(`Cuenta de cobro generada para ${employee.name}.`)
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo generar la cuenta de cobro.') }
  }

  async function submitPayrollPayment(event: FormEvent) {
    event.preventDefault(); if (!paying) return
    setBusy(true); setError('')
    try {
      await payrollService.registerPayment(paying, memberId, paymentAmount, method, cashAmount, transferAmount)
      setPaying(null); setNotice('Pago registrado y egreso asociado a Finanzas.'); await load()
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo registrar el pago.') }
    finally { setBusy(false) }
  }

  async function toggleActive(employee: Employee) {
    setError(''); setNotice('')
    try {
      await payrollService.updateEmployee(employee.id, { active: !employee.active })
      setEmployees(current => current.map(item => item.id === employee.id ? { ...item, active: !item.active } : item))
      setNotice(employee.active ? 'Empleado desactivado.' : 'Empleado activado.')
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo actualizar el empleado.') }
  }

  return <section className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div><p className="text-sm font-semibold text-brand-700">Personal</p><h2 className="mt-1 text-xl font-bold text-ink-950">Nómina y Empleados</h2><p className="mt-1 text-sm text-slate-600">Registra el personal de la organización y su sueldo base, sin crear cuentas de acceso.</p></div>
      {canManage && <button onClick={openCreate} className="min-h-11 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-700">＋ Nuevo empleado</button>}
    </header>
    {error && !dialog && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">✓ {notice}</p>}
    {loading ? <p className="rounded-xl bg-white p-6 text-sm text-slate-500">Cargando empleados...</p> : employees.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">Aún no hay empleados registrados.</p> : <>
      <div className="space-y-3 md:hidden">{employees.map(employee => <article key={employee.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-semibold text-slate-900">{employee.name}</h3><p className="mt-1 text-sm text-slate-500">{employee.role}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${employee.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{employee.active ? 'Activo' : 'Inactivo'}</span></div><div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3 text-sm"><div><p className="text-xs text-slate-500">Identificación</p><p className="break-words">{employee.id_type} · {employee.id_number || 'N/A'}</p></div><div><p className="text-xs text-slate-500">Sueldo base</p><p className="font-semibold">{employee.base_salary == null ? 'N/A' : money.format(Number(employee.base_salary))}</p></div><div><p className="text-xs text-slate-500">Teléfono</p><p className="break-words">{employee.phone || 'N/A'}</p></div></div>{canManage && <div className="mt-3 flex flex-wrap gap-2 border-t pt-3"><button onClick={() => openEdit(employee)} className="min-h-10 flex-1 rounded-lg border px-3 text-sm font-semibold">Editar</button><button onClick={() => void toggleActive(employee)} className="min-h-10 flex-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-sm font-semibold text-rose-700">{employee.active ? 'Desactivar' : 'Activar'}</button>{employee.active && <button onClick={() => void createBill(employee)} className="min-h-10 w-full rounded-lg bg-slate-800 px-3 text-sm font-semibold text-white">Generar cuenta de cobro</button>}</div>}</article>)}</div>
      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block"><table className="w-full min-w-[940px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr>{['Nombre','Identificación','Rol','Sueldo','Teléfono','Estado',...(canManage ? ['Acción'] : [])].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{employees.map(employee => <tr key={employee.id}><td className="px-4 py-3 font-semibold">{employee.name}</td><td className="px-4 py-3">{employee.id_type} · {employee.id_number || 'N/A'}</td><td className="px-4 py-3">{employee.role}</td><td className="px-4 py-3">{employee.base_salary == null ? 'N/A' : money.format(Number(employee.base_salary))}</td><td className="px-4 py-3">{employee.phone || 'N/A'}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${employee.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{employee.active ? 'Activo' : 'Inactivo'}</span></td>{canManage && <td className="min-w-[230px] whitespace-nowrap px-4 py-3"><button onClick={() => openEdit(employee)} className="mr-2 rounded border px-2.5 py-1.5 text-xs">Editar</button><button onClick={() => void toggleActive(employee)} className="mr-2 rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">{employee.active ? 'Desactivar' : 'Activar'}</button>{employee.active&&<button onClick={()=>void createBill(employee)} className="rounded bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-white">Generar cuenta</button>}</td>}</tr>)}</tbody></table></div>
    </>}
    <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-bold text-slate-900">Cuentas de cobro de nómina</h3><span className="text-sm text-slate-500">{bills.length} cuentas</span></div>{bills.length===0 ? <p className="rounded-xl border border-dashed bg-white p-5 text-sm text-slate-500">Todavía no hay cuentas de cobro generadas.</p> : bills.map(bill => {const pending=Number(bill.amount)-Number(bill.paid_amount);return <article key={bill.id} className="flex flex-col gap-3 rounded-xl border-2 border-amber-300 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-bold">{bill.employee_name} <span className={`ml-2 rounded px-2 py-1 text-xs ${pending<=0?'bg-emerald-100 text-emerald-700':'bg-amber-100 text-amber-700'}`}>{pending<=0?'PAGADO':'PENDIENTE'}</span></p><p className="mt-1 text-sm text-slate-600">{bill.concept} · {bill.period_start ? new Date(`${bill.period_start}T12:00:00`).toLocaleDateString('es-CO',{month:'long',year:'numeric'}) : new Date(bill.created_at).toLocaleDateString('es-CO')}</p><p className="text-xs text-slate-500">Abonado: {money.format(Number(bill.paid_amount))} · Saldo: {money.format(pending)}</p></div><div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end"><p className="text-xl font-black">{money.format(Number(bill.amount))}</p>{canManage&&pending>0&&<button onClick={()=>{setPaying(bill);setAmount(String(pending));setCash(String(pending));setMethod('efectivo');setError('')}} className="min-h-10 rounded-lg bg-blue-600 px-3 py-2 text-sm font-bold text-white">Registrar pago</button>}</div></article>})}</section>
    {paying&&<div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"><form onSubmit={event=>void submitPayrollPayment(event)} className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"><header className="flex items-center justify-between"><h3 className="font-bold">Registrar Pago / Abono de Nómina</h3><button type="button" onClick={()=>setPaying(null)} className="text-xl">×</button></header>{error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}<div className="rounded-lg border bg-slate-50 p-3 text-sm"><p>{paying.employee_name} · {paying.concept}</p><p className="mt-2 flex justify-between">Total: <strong>{money.format(Number(paying.amount))}</strong></p><p className="mt-2 flex justify-between text-base font-bold">Saldo pendiente: <span>{money.format(due)}</span></p></div><label className="block text-sm font-semibold">Monto a abonar<input className={`${field} mt-1`} type="number" min="1" max={due} step="1" value={amount} onChange={e=>{setAmount(e.target.value);if(method!=='mixto')setCash(e.target.value)}} required/></label><button type="button" className="text-sm font-bold text-blue-600" onClick={()=>{setAmount(String(due));setCash(String(due))}}>Saldar todo ({money.format(due)})</button><div className="grid grid-cols-3 gap-2">{(['efectivo','transferencia','mixto'] as const).map(value=><button type="button" key={value} onClick={()=>{setMethod(value);setCash(value==='efectivo'?String(paymentAmount):'0')}} className={`rounded-lg border p-2 text-sm font-semibold ${method===value?'border-emerald-500 bg-emerald-50 text-emerald-700':''}`}>{value==='efectivo'?'Efectivo':value==='transferencia'?'Transferencia':'Mixto'}</button>)}</div>{method==='mixto'&&<label className="block text-sm font-semibold">Monto en efectivo<input className={`${field} mt-1`} type="number" min="0" max={paymentAmount} value={cash} onChange={e=>setCash(e.target.value)}/><span className="mt-1 block font-normal">Transferencia: {money.format(transferAmount)}</span></label>}<button disabled={busy||paymentAmount<=0||paymentAmount>due||Math.abs(cashAmount+transferAmount-paymentAmount)>0.01} className="w-full rounded-lg bg-emerald-600 p-3 font-bold text-white disabled:opacity-50">{busy?'Registrando...':'Confirmar pago'}</button></form></div>}
    {dialog && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"><form onSubmit={event => void saveEmployee(event)} className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"><header className="flex items-center justify-between"><h3 className="font-bold">{editing ? 'Editar empleado' : 'Nuevo empleado'}</h3><button type="button" onClick={() => setDialog(false)} aria-label="Cerrar" className="text-xl text-slate-500">×</button></header>{error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}<label className="block text-sm font-semibold">Nombre completo<input className={`${field} mt-1`} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} required maxLength={120}/></label><div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3"><label className="block text-sm font-semibold">Tipo de identificación<select className={`${field} mt-1`} value={draft.id_type} onChange={e=>setDraft({...draft,id_type:e.target.value})}><option value="CC">CC</option><option value="CE">CE</option><option value="NIT">NIT</option><option value="PASAPORTE">Pasaporte</option><option value="OTRO">Otro</option></select></label><label className="block text-sm font-semibold">Número de identificación<input className={`${field} mt-1`} value={draft.id_number} onChange={e=>setDraft({...draft,id_number:e.target.value})} required maxLength={40}/></label></div><label className="block text-sm font-semibold">Rol<input className={`${field} mt-1`} value={draft.role} onChange={e => setDraft({ ...draft, role: e.target.value })} required maxLength={80}/></label><label className="block text-sm font-semibold">Sueldo base (opcional)<input className={`${field} mt-1`} type="number" min="0" step="1" value={draft.base_salary} onChange={e => setDraft({ ...draft, base_salary: e.target.value })}/></label><label className="block text-sm font-semibold">Teléfono<input className={`${field} mt-1`} type="tel" value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} maxLength={40}/></label><label className="block text-sm font-semibold">Correo (opcional)<input className={`${field} mt-1`} type="email" value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} maxLength={254}/></label><button disabled={busy} className="min-h-11 w-full rounded-lg bg-violet-600 px-4 py-2.5 font-bold text-white disabled:opacity-50">{busy ? 'Guardando...' : editing ? 'Guardar cambios' : 'Guardar empleado'}</button></form></div>}
  </section>
}
