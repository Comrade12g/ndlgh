import { useState } from 'react';
import type { Tables } from '@/integrations/supabase/types';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
export function DraftReview({invoices}: {invoices:Tables<'invoices'>[]}) {
  const [id,setId] = useState(''); const [notes,setNotes] = useState(''); const draft = invoices.find(i => i.id === id && i.status === 'draft');
  return <Card className="mb-5 p-5"><h3 className="text-lg font-bold text-brand-navy">Draft review desk</h3><p className="my-2 text-sm text-muted-foreground">Review container assignment and existing totals. Edit lines and issue drafts on the invoices desk.</p><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Draft invoice<select className="mt-1 w-full rounded-md border bg-background p-2" value={id} onChange={e => {setId(e.target.value);setNotes('');}}><option value="">Choose a draft</option>{invoices.filter(i => i.status === 'draft').map(i => <option key={i.id} value={i.id}>{i.number} · USD {Number(i.total).toFixed(2)}</option>)}</select></label><label className="text-sm">Review notes (not saved)<Input value={notes} onChange={e => setNotes(e.target.value)} disabled={!draft} /></label></div>{draft && <p className="mt-4 text-sm">{draft.shipment_id ? 'Assigned to a container.' : 'No container assigned — review required.'} {draft.billing_review_reason ?? ''} <strong>USD only · manual issue required.</strong> <a className="font-semibold text-brand-sky" href="/invoices">Open invoices desk →</a></p>}</Card>;
}
