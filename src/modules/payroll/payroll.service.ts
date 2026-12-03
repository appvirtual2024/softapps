import { supabase } from '@/lib/supabase/client'
import type { Tables, TablesInsert, TablesUpdate } from '@/lib/supabase/database.types'

export type Employee = Tables<'employees'>
export type EmployeeInput = Pick<TablesInsert<'employees'>, 'name' | 'role' | 'base_salary' | 'phone' | 'email' | 'id_type' | 'id_number'>
export type PayrollBill = Tables<'payroll_bills'>
export type CreatePayrollBillInput = Pick<TablesInsert<'payroll_bills'>, 'employee_id' | 'employee_name' | 'concept' | 'amount' | 'branch_id' | 'period_start' | 'period_end' | 'due_date' | 'created_by' | 'organization_id'>

export const payrollService = {
  async listEmployees(organizationId: string): Promise<Employee[]> {
    const { data, error } = await supabase.from('employees').select('*').eq('organization_id', organizationId).order('name')
    if (error) throw error
    return data
  },
  async createEmployee(organizationId: string, input: EmployeeInput): Promise<Employee> {
    const { data, error } = await supabase.from('employees').insert({ organization_id: organizationId, ...input }).select().single()
    if (error) throw error
    return data
  },
  async updateEmployee(id: string, input: TablesUpdate<'employees'>): Promise<Employee> {
    const { data, error } = await supabase.from('employees').update(input).eq('id', id).select().single()
    if (error) throw error
    return data
  },
  async listBills(organizationId: string): Promise<PayrollBill[]> {
    const { data, error } = await supabase.from('payroll_bills').select('*').eq('organization_id', organizationId).order('created_at', { ascending: false })
    if (error) throw error
    return data
  },
  async createBill(input: CreatePayrollBillInput): Promise<PayrollBill> {
    const { data, error } = await supabase.from('payroll_bills').insert({ ...input, member_id: null, paid_amount: 0, status: 'pendiente' }).select().single()
    if (error) throw error
    return data
  },
  async registerPayment(bill: PayrollBill, paidBy: string, amount: number, method: 'efectivo' | 'transferencia' | 'mixto', cash: number, transfer: number) {
    const due = Number(bill.amount) - Number(bill.paid_amount)
    if (amount <= 0 || amount > due || Math.abs(cash + transfer - amount) > 0.01) throw new Error('Revisa el monto y la distribución del pago.')
    if (!bill.branch_id) throw new Error('La cuenta no tiene sucursal asociada para registrar el egreso.')
    const { data: payment, error: paymentError } = await supabase.from('payroll_payments').insert({ bill_id: bill.id, amount, method, cash_amount: cash, transfer_amount: transfer, paid_by: paidBy }).select('id').single()
    if (paymentError) throw paymentError
    const { data: categories, error: categoryError } = await supabase.from('transaction_categories').select('id,organization_id').eq('type', 'egreso').eq('value', 'nomina_pago').or(`organization_id.is.null,organization_id.eq.${bill.organization_id}`)
    if (categoryError) throw categoryError
    const category=categories.find(c=>c.organization_id===bill.organization_id)??categories.find(c=>c.organization_id===null)
    const { error: transactionError } = await supabase.from('transactions').insert({ organization_id: bill.organization_id, branch_id: bill.branch_id, description: `Pago de nómina: ${bill.employee_name} · ${bill.concept}`, amount, type: 'egreso', category_id: category?.id ?? null, reference_type: 'payroll_payment', reference_id: payment.id, created_by: paidBy })
    if (transactionError) { await supabase.from('payroll_payments').delete().eq('id', payment.id); throw transactionError }
    const nextPaid = Number(bill.paid_amount) + amount
    const { error: billError } = await supabase.from('payroll_bills').update({ paid_amount: nextPaid, status: nextPaid >= Number(bill.amount) ? 'pagado' : 'pendiente' }).eq('id', bill.id)
    if (billError) { await supabase.from('transactions').delete().eq('reference_type', 'payroll_payment').eq('reference_id', payment.id); await supabase.from('payroll_payments').delete().eq('id', payment.id); throw billError }
  },
}
