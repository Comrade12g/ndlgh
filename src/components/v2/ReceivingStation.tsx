import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { intakeErrors, intakeVolume } from '@/lib/v2-preview';

type Saved = { mark: string; tracking: string; description: string; pieces: string; weight: string; cbm: number; customer: string | null };
const EMPTY = { length: '', width: '', height: '', pieces: '', weight: '' };

function printLabel(l: Saved) {
  const w = window.open('', '_blank', 'width=420,height=640');
  if (!w) { toast.error('Allow pop-ups to print labels'); return; }
  const esc = (v: string) => v.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));
  w.document.write(`<html><head><title>${esc(l.mark)}</title><style>@page{size:4in 6in;margin:0}body{font-family:Helvetica,Arial;margin:0;padding:.3in;width:3.4in}h1{font-size:54px;margin:.1in 0;color:#0A2E5C}.b{border:3px solid #0A2E5C;padding:.2in}.t{font-size:18px;font-weight:bold;word-break:break-all}.s{color:#F58220;font-weight:bold;font-size:12px}</style></head><body><div class="b"><div class="s">NDL CARGO · NEXT DAY LOGISTICS</div><h1>${esc(l.mark)}</h1><div>${esc(l.customer ?? '')}</div><p class="t">${esc(l.tracking)}</p><p>${esc(l.description)}</p><hr/><p>${esc(l.pieces)} CTNS · ${esc(l.weight || '0')} KG · ${l.cbm.toFixed(3)} CBM</p><p>${new Date().toLocaleDateString('en-GB')}</p></div><script>window.print()</script></body></html>`);
  w.document.close();
}

export function ReceivingStation() {
  const qc = useQueryClient();
  const [mark, setMark] = useState(''); const [tracking, setTracking] = useState(''); const [description, setDescription] = useState('');
  const [warehouse, setWarehouse] = useState(''); const [rate, setRate] = useState('');
  const [dimensions, setDimensions] = useState(EMPTY);
  const [errors, setErrors] = useState<string[]>([]); const [last, setLast] = useState<Saved | null>(null);
  const cbm = intakeVolume(Number(dimensions.length), Number(dimensions.width), Number(dimensions.height), Number(dimensions.pieces));
  const warehouses = useQuery({ queryKey: ['warehouses-all'], queryFn: async () => (await supabase.from('warehouses').select('code, name').order('code')).data ?? [] });
  const wh = warehouse || warehouses.data?.find(w => w.code !== 'WP')?.code || '';
  const isAir = wh === 'WP';
  const save = useMutation({
    mutationFn: async () => {
      const code = mark.trim().toUpperCase();
      const { data: prof } = await supabase.from('profiles').select('id, full_name').eq('shipping_mark', code).maybeSingle();
      if (!prof) throw new Error(`No customer has entry code ${code}.`);
      const ext = tracking.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean).join(', ');
      const { data: dup } = await supabase.from('packages').select('id').eq('external_tracking', ext).limit(1);
      if (dup?.length) throw new Error('This supplier tracking number is already received.');
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from('packages').insert({
        customer_id: prof.id, shipping_mark: code, warehouse_code: wh, description: description || null, external_tracking: ext,
        pieces: Number(dimensions.pieces), weight_kg: Number(dimensions.weight || 0), cbm,
        length_cm: Number(dimensions.length), width_cm: Number(dimensions.width), height_cm: Number(dimensions.height),
        rate_per_cbm: isAir || !rate ? null : Number(rate), air_category: isAir ? 'normal' : null,
        received_by: u.user?.id, received_at: new Date().toISOString(), status: isAir ? 'arrived_gh' : 'received',
      });
      if (error) throw error;
      return { mark: code, tracking: ext, description, pieces: dimensions.pieces, weight: dimensions.weight, cbm, customer: prof.full_name };
    },
    onSuccess: (s) => { setLast(s); toast.success(`Received for ${s.mark}`); setTracking(''); setDescription(''); setDimensions(EMPTY); void qc.invalidateQueries({ queryKey: ['v2-workspace'] }); void qc.invalidateQueries({ queryKey: ['v2-warehouse-cargo'] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save parcel'),
  });
  return <div className="grid gap-5 lg:grid-cols-[3fr_2fr]"><Card className="p-5"><h2 className="mb-1 text-lg font-bold text-brand-navy">Receive cargo</h2><p className="mb-5 text-sm text-muted-foreground">Dimensions are per carton. The supplier tracking number is the parcel's main reference.</p>
    <form onSubmit={e => { e.preventDefault(); const issues = intakeErrors(mark, tracking, cbm); if (!isAir && !(Number(rate) > 0)) issues.push('Enter the sea rate (USD per CBM).'); setErrors(issues); if (!issues.length) save.mutate(); }} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm">Warehouse<select className="mt-1 w-full rounded-md border bg-background p-2" value={wh} onChange={e => setWarehouse(e.target.value)}>{(warehouses.data ?? []).map(w => <option key={w.code} value={w.code}>{w.code} · {w.name}</option>)}</select></label>
      {!isAir ? <label className="text-sm">Rate (USD per CBM)<Input type="number" min="0" step="any" value={rate} onChange={e => setRate(e.target.value)} /></label> : <div />}
      <label className="text-sm">Entry code<Input value={mark} placeholder="ND0001" onChange={e => setMark(e.target.value.toUpperCase())} /></label>
      <label className="text-sm">Supplier tracking<Input value={tracking} onChange={e => setTracking(e.target.value)} /></label>
      <label className="text-sm sm:col-span-2">Description of goods<Input value={description} onChange={e => setDescription(e.target.value)} /></label>
      {(['length','width','height','pieces','weight'] as const).map(key => <label key={key} className="text-sm">{{length:'Length (cm)',width:'Width (cm)',height:'Height (cm)',pieces:'Cartons',weight:'Total weight (kg)'}[key]}<Input type="number" min="0" step={key === 'pieces' ? '1' : 'any'} value={dimensions[key]} onChange={e => setDimensions({...dimensions,[key]: e.target.value})} /></label>)}
      <div className="rounded-lg bg-muted p-3 text-sm">Calculated volume <strong className="block text-xl text-brand-navy">{cbm.toFixed(3)} CBM</strong></div>
      {errors.length > 0 && <div role="alert" className="text-sm text-destructive sm:col-span-2">{errors.join(' ')}</div>}
      <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save parcel'}</Button></form></Card>
    <Card className="p-5"><h2 className="text-lg font-bold text-brand-navy">Last label</h2>{last ? <div className="mt-5 rounded-xl border-2 border-brand-navy p-5"><p className="text-xs font-bold uppercase text-brand-orange">Saved · {last.customer}</p><p className="my-4 text-4xl font-bold text-brand-navy">{last.mark}</p><p className="break-all font-semibold">{last.tracking}</p><p className="mt-2">{last.description || 'No description entered'}</p><p className="mt-4 border-t pt-3 text-sm">{last.pieces} cartons · {last.weight || '0'} kg · {last.cbm.toFixed(3)} CBM</p><Button className="mt-4" variant="outline" onClick={() => printLabel(last)}>Print 4×6 label</Button></div> : <p className="mt-4 text-sm text-muted-foreground">Saved parcels appear here with a printable label.</p>}</Card></div>;
}
