import { supabase } from '@/lib/supabase/client'
import type { Tables, TablesInsert } from '@/lib/supabase/database.types'

export type Transaction = Tables<'transactions'>
export type TransactionCategory = Tables<'transaction_categories'>
export type TransactionInput = Pick<TablesInsert<'transactions'>, 'organization_id' | 'branch_id' | 'created_by' | 'description' | 'amount' | 'type' | 'category_id' | 'occurred_at'>

export const financeService = {
  async list(organizationId: string, branchId: string) {
    const [tx, cat] = await Promise.all([
      supabase.from('transactions').select('*').eq('organization_id', organizationId).eq('branch_id', branchId).order('occurred_at', { ascending: false }),
      supabase.from('transaction_categories').select('*').or(`organization_id.is.null,organization_id.eq.${organizationId}`).order('label'),
    ])
    if (tx.error) throw tx.error
    if (cat.error) throw cat.error
    // Prefer organization-specific rows over global seeds with the same type/value.
    const localKeys = new Set(cat.data.filter(c=>c.organization_id===organizationId).map(c=>`${c.type}:${c.value}`))
    const categories = cat.data.filter(c=>c.organization_id===organizationId || !localKeys.has(`${c.type}:${c.value}`))
    return { transactions: tx.data, categories }
  },
  async create(input: TransactionInput) {
    const { data, error } = await supabase.from('transactions').insert(input).select().single()
    if (error) throw error
    return data
  },
}
