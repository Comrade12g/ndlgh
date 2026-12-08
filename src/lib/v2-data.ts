import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
export async function readAll<T>(read: (from: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await read(from);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < 500) return rows;
  }
}
export function operationsOptions(roles: readonly string[]) {
  const can = (...allowed: string[]) => allowed.some(r => roles.includes(r));
  return queryOptions({
    queryKey: ['v2-workspace', [...roles].sort()], staleTime: 30_000,
    queryFn: async () => {
      const [packages, shipments, links, invoices, profiles, deliveries, payments, sourcing, notifications] = await Promise.all([
        can('admin','ops_warehouse','customer_service','accountant','sales_accountant','sales') ? readAll<Tables<'packages'>>(n => supabase.from('packages').select('*').order('id').range(n,n+499)) : [],
        can('admin','ops_warehouse','customer_service','sales_accountant','sales') ? readAll<Tables<'shipments'>>(n => supabase.from('shipments').select('*').order('id').range(n,n+499)) : [],
        can('admin','ops_warehouse','customer_service','sales_accountant','sales','accountant') ? readAll<Tables<'shipment_packages'>>(n => supabase.from('shipment_packages').select('*').order('package_id').range(n,n+499)) : [],
        can('admin','accountant','sales_accountant','sales','customer_service','ops_warehouse') ? readAll<Tables<'invoices'>>(n => supabase.from('invoices').select('*').order('id').range(n,n+499)) : [],
        can('admin','sales','sales_accountant','customer_service','sourcing_agent','ops_warehouse','accountant') ? readAll<Tables<'profiles'>>(n => supabase.from('profiles').select('*').order('id').range(n,n+499)) : [],
        can('admin','ops_warehouse','driver','customer_service') ? readAll<Tables<'deliveries'>>(n => supabase.from('deliveries').select('*').order('id').range(n,n+499)) : [],
        can('admin','accountant','sales_accountant') ? readAll<Tables<'payments'>>(n => supabase.from('payments').select('*').order('id').range(n,n+499)) : [],
        can('admin','sourcing_agent') ? readAll<Tables<'sourcing_requests'>>(n => supabase.from('sourcing_requests').select('*').order('id').range(n,n+499)) : [],
        can('admin','customer_service') ? readAll<Tables<'customer_notifications'>>(n => supabase.from('customer_notifications').select('*').order('id').range(n,n+499)) : [],
      ]);
      return { packages, shipments, links, invoices: invoices.filter(i => !i.is_consolidated), profiles, deliveries, payments, sourcing, notifications };
    },
  });
}
