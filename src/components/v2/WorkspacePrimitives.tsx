import { Card } from '@/components/ui/card';
import type { ReactNode } from 'react';
export function SafetyNotice() {
  return <div role="status" className="mb-5 rounded-xl border border-brand-orange/30 bg-brand-orange/10 p-4 text-sm"><strong className="text-brand-navy">Safe staging · no live changes</strong><p className="mt-1 text-muted-foreground">Real records are view-only. Rehearsals stay on this screen and disappear when you leave. No cargo is saved, invoices issued, payments recorded or messages sent.</p></div>;
}
export function Metric({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return <Card className="p-5"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-bold text-brand-navy">{value}</p>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</Card>;
}
export function DataTable({ headers, rows, empty = 'No records match this view.' }: { headers: string[]; rows: ReactNode[][]; empty?: string }) {
  return <div className="max-h-[65vh] overflow-auto rounded-xl border bg-card"><table className="w-full text-left text-sm"><thead className="sticky top-0 z-10 bg-muted"><tr>{headers.map(h => <th key={h} className="whitespace-nowrap p-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>)}</tr></thead><tbody>{rows.length ? rows.map((r, i) => <tr key={i} className="border-t align-top hover:bg-muted/30">{r.map((cell, j) => <td key={j} className="p-3">{cell}</td>)}</tr>) : <tr><td colSpan={headers.length} className="p-8 text-center text-muted-foreground">{empty}</td></tr>}</tbody></table></div>;
}
