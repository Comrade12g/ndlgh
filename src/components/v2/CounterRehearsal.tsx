import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Tables } from '@/integrations/supabase/types';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { paymentPreview } from '@/lib/v2-preview';
import { printReceipt } from '@/lib/print-receipt';

type Method = 'cash' | 'bank' | 'mobile_money' | 'card' | 'other';
export function CounterRehearsal({ invoices, roles, profiles = [] }: { invoices: Tables<'invoices'>[]; roles: readonly string[]; profiles?: { id: string; full_name: string | null; shipping_mark: string }[] }) {
  const qc = useQueryClient();
  const [id,setId] = useState(''); const [currency,setCurrency] = useState('USD'); const [amount,setAmount] = useState(''); const [rate,setRate] = useState('');
  const [method,setMethod] = useState<Method>('cash'); const [reference,setReference] = useState(''); const [requestId,setRequestId] = useState(() => crypto.randomUUID()); const [error,setError] = useState('');
  const available = invoices.filter(i => i.status !== 'draft' && i.status !== 'void' && Number(i.total) > Number(i.amount_paid));
  const invoice = available.find(i => i.id === id); const canPay = roles.some(r => ['admin','accountant','sales_accountant'].includes(r));
  const pay = useMutation({
    mutationFn: async () => {
      if (!invoice) throw new Error('Choose an invoice');
      const balance = Number(invoice.total) - Number(invoice.amount_paid);
      const r = paymentPreview(Number(amount), currency, Number(rate), balance);
      const note = currency === 'GHS' ? `Received GHS ${Number(amount).toFixed(2)} at 1 USD = GHS ${rate}` : null;
      const { data: receiptId, error: e } = await supabase.rpc('record_invoice_payment', { _invoice_id: invoice.id, _amount: r.credit, _method: method, ...(reference ? { _reference: reference } : {}), ...(note ? { _notes: note } : {}), _request_id: requestId });
      if (e) throw e;
      return { receiptId, r, inv: invoice };
    },
    onSuccess: ({ receiptId, r, inv }) => {
      const prof = profiles.find(p => p.id === inv.customer_id);
      printReceipt({ receiptNo: `RCT-${(receiptId ?? requestId).slice(0,8).toUpperCase()}`, date: new Date().toLocaleString(), customerName: prof?.full_name ?? 'Customer', mark: prof?.shipping_mark ?? null, method, reference: reference || null, lines: [{ invoice: inv.number, amount: r.credit, currency: 'USD' }], balance: `USD ${r.remaining.toFixed(2)}`, balanceUsd: r.remaining, fxRate: currency === 'GHS' ? Number(rate) : null, receivedGhs: currency === 'GHS' ? Number(amount) : null });
      toast.success('Payment recorded'); setAmount(''); setReference(''); setId(''); setRequestId(crypto.randomUUID()); setError('');
      void qc.invalidateQueries({ queryKey: ['v2-workspace'] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Check payment details.'),
  });
  return <Card className="mb-5 p-5"><div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-lg font-bold text-brand-navy">Take payment</h2><p className="mt-1 mb-4 text-sm text-muted-foreground">Invoices stay USD. Cedi payments are credited at the rate you confirm.</p></div><Link to="/counter" className="text-sm font-semibold text-brand-sky">Release cargo & gate pass →</Link></div>{!canPay ? <p className="text-sm">Payments require an accountant or administrator. You can review cargo and balances below.</p> : <><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><label className="text-sm">Issued invoice<select className="mt-1 w-full rounded-md border bg-background p-2" value={id} onChange={e => setId(e.target.value)}><option value="">Choose an invoice</option>{available.map(i => <option key={i.id} value={i.id}>{i.number} · USD {(Number(i.total)-Number(i.amount_paid)).toFixed(2)}</option>)}</select></label><label className="text-sm">Paid in<select className="mt-1 w-full rounded-md border bg-background p-2" value={currency} onChange={e => setCurrency(e.target.value)}><option>USD</option><option>GHS</option></select></label><label className="text-sm">Method<select className="mt-1 w-full rounded-md border bg-background p-2" value={method} onChange={e => setMethod(e.target.value as Method)}><option value="cash">Cash</option><option value="mobile_money">Mobile money</option><option value="bank">Bank</option><option value="card">Card</option><option value="other">Other</option></select></label><label className="text-sm">Amount received<Input type="number" value={amount} onChange={e => setAmount(e.target.value)} /></label>{currency === 'GHS' && <label className="text-sm">Today's rate (1 USD in GHS)<Input type="number" value={rate} onChange={e => setRate(e.target.value)} /></label>}<label className="text-sm">Reference<Input value={reference} onChange={e => setReference(e.target.value)} /></label></div><Button className="mt-4" disabled={!invoice || pay.isPending} onClick={() => pay.mutate()}>{pay.isPending ? 'Recording…' : 'Record payment & print receipt'}</Button>{error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}</>}</Card>;
}
