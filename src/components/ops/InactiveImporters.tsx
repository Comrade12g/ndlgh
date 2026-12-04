import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, MessageCircle, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { getInactiveImporters } from "@/lib/customer-outreach.functions";
import { outreachCsv, outreachPhone, reminderMessage, REMINDER_TEMPLATE, uniqueRecipients } from "@/lib/customer-outreach";
import { sendSms } from "@/lib/sms.functions";
import { openWhatsApp } from "@/lib/whatsapp";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function InactiveImporters({ canSendSms = false }: { canSendSms?: boolean }) {
  const fetchAudience = useServerFn(getInactiveImporters);
  const send = useServerFn(sendSms);
  const qc = useQueryClient();
  const audience = useQuery({ queryKey: ["inactive-importers"], queryFn: () => fetchAudience() });
  const [query, setQuery] = useState("");
  const [template, setTemplate] = useState(REMINDER_TEMPLATE);
  const [includeReminded, setIncludeReminded] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const stop = useRef(false);
  const [progress, setProgress] = useState("");
  const visible = useMemo(() => (audience.data ?? []).filter((c) =>
    (includeReminded || !c.last_reminder) && [c.full_name, c.shipping_mark, c.phone].some((v) => v?.toLowerCase().includes(query.toLowerCase().trim())),
  ), [audience.data, query, includeReminded]);
  const recipients = uniqueRecipients(visible.filter((c) => selected.has(c.id)));
  const invalidMessage = !template.trim() || recipients.some((c) => reminderMessage(template, c).length > 918);
  const first = recipients[0] ?? visible[0];

  function exportList() {
    const csv = outreachCsv(visible, template);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `NDL-inactive-importers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  async function broadcast() {
    if (sending.current || invalidMessage || !recipients.length) return;
    sending.current = true;
    stop.current = false;
    setBusy(true);
    setConfirm(false);
    let sent = 0;
    let failed = 0;
    let skipped = 0;
    try {
      // Re-check the current audience before sending: recently intaken cargo
      // and newly sent reminders must not receive this campaign accidentally.
      const fresh = await fetchAudience();
      const current = new Map(fresh.map((c) => [c.id, c]));
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) throw new Error("Please sign in again");
      for (const recipient of recipients) {
        if (stop.current) break;
        const c = current.get(recipient.id);
        if (!c || (!includeReminded && c.last_reminder) || outreachPhone(c.phone) !== outreachPhone(recipient.phone)) { skipped++; continue; }
        const message = reminderMessage(template, c);
        if (!message.trim() || message.length > 918 || !c.phone) { skipped++; continue; }
        const log = await supabase.from("customer_notifications").insert({
          customer_id: c.id, event_type: "first_shipment_reminder", channel: "sms", phone: c.phone,
          message, status: "pending", triggered_by: data.user.id,
        }).select("id").single();
        if (log.error) throw new Error("Could not save the reminder log; sending stopped");
        const result = await send({ data: { notificationId: log.data.id, phone: c.phone, message } });
        if (result.ok) {
          sent++;
          setSelected((prev) => { const next = new Set(prev); next.delete(c.id); return next; });
        } else {
          failed++;
          if (["1003", "1004", "1009"].includes(result.code)) { stop.current = true; toast.error(result.reason); }
        }
        setProgress(`${sent} sent · ${failed} failed · ${skipped} skipped`);
      }
      setProgress(`${stop.current ? "Stopped" : "Finished"}: ${sent} sent · ${failed} failed · ${skipped} skipped`);
    } catch (error) {
      setProgress(`Stopped: ${sent} sent · ${failed} failed. Check the message log before retrying.`);
      toast.error(error instanceof Error ? error.message : "Sending stopped; check the message log");
    } finally {
      sending.current = false;
      setBusy(false);
      await Promise.all([qc.invalidateQueries({ queryKey: ["inactive-importers"] }), qc.invalidateQueries({ queryKey: ["message-log"] }), qc.invalidateQueries({ queryKey: ["sms-balance"] })]);
    }
  }

  return (
    <section className="mb-6 space-y-4 border-y py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-display text-lg font-bold text-brand-navy">First-shipment outreach</h2><p className="text-sm text-muted-foreground">Registered customers with entry codes and no cargo recorded</p></div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" aria-label="Refresh outreach list" disabled={busy || audience.isFetching} onClick={() => audience.refetch()}><RefreshCw className="h-4 w-4" /></Button>
          <Button variant="outline" disabled={!visible.length || busy} onClick={exportList}><Download className="mr-2 h-4 w-4" />Export CSV</Button>
        </div>
      </div>
      {audience.isPending ? <p className="text-sm">Loading customers…</p> : audience.isError ? <p role="alert" className="text-sm text-destructive">Unable to load customers. Refresh to try again.</p> : <>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <span><strong>{audience.data.length}</strong> without cargo</span><span><strong>{uniqueRecipients(visible).length}</strong> unique valid phones</span><span><strong>{visible.filter((c) => !outreachPhone(c.phone)).length}</strong> missing / invalid phones</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Input aria-label="Search outreach customers" placeholder="Search name, entry code or phone" value={query} disabled={busy} onChange={(e) => setQuery(e.target.value)} className="max-w-sm" />
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={includeReminded} disabled={busy} onCheckedChange={(v) => setIncludeReminded(v === true)} />Include previously reminded customers</label>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2"><label htmlFor="outreach-message" className="text-sm font-medium">Reminder message</label><Textarea id="outreach-message" value={template} maxLength={918} disabled={busy} onChange={(e) => setTemplate(e.target.value)} rows={4} /></div>
          <div className="space-y-2"><h3 className="text-sm font-medium">Message preview</h3><p className="whitespace-pre-wrap text-sm text-muted-foreground">{first ? reminderMessage(template, first) : "No customers in this list."}</p></div>
        </div>
        <div className="max-h-80 overflow-auto border">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-muted"><tr>{canSendSms && <th className="p-3"><Checkbox aria-label="Select all outreach customers" disabled={busy} checked={visible.some((c) => outreachPhone(c.phone)) && visible.filter((c) => outreachPhone(c.phone)).every((c) => selected.has(c.id))} onCheckedChange={(v) => setSelected(v === true ? new Set(visible.filter((c) => outreachPhone(c.phone)).map((c) => c.id)) : new Set())} /></th>}<th className="p-3">Customer</th><th className="p-3">Entry code</th><th className="p-3">Phone</th><th className="p-3">Last reminder</th><th className="p-3">WhatsApp</th></tr></thead>
            <tbody>{visible.map((c) => <tr key={c.id} className="border-t">
              {canSendSms && <td className="p-3"><Checkbox aria-label={`Select ${c.shipping_mark}`} checked={selected.has(c.id)} disabled={busy || !outreachPhone(c.phone)} onCheckedChange={(v) => setSelected((prev) => { const next = new Set(prev); if (v === true) next.add(c.id); else next.delete(c.id); return next; })} /></td>}
              <td className="p-3">{c.full_name ?? "—"}</td><td className="p-3 font-medium whitespace-nowrap">{c.shipping_mark}</td><td className="p-3 whitespace-nowrap">{c.phone || "No phone"}</td><td className="p-3 whitespace-nowrap">{c.last_reminder ? c.last_reminder.slice(0, 10) : "Not sent"}</td>
              <td className="p-3"><Button variant="ghost" size="icon" aria-label={`WhatsApp ${c.shipping_mark}`} disabled={!outreachPhone(c.phone) || !template.trim()} onClick={() => openWhatsApp(outreachPhone(c.phone), reminderMessage(template, c))}><MessageCircle className="h-4 w-4" /></Button></td>
            </tr>)}</tbody>
          </table>
          {!visible.length && <p className="p-4 text-sm text-muted-foreground">No customers match these filters.</p>}
        </div>
        {canSendSms && <div className="flex flex-wrap items-center gap-3"><Button disabled={busy || !recipients.length || invalidMessage} onClick={() => setConfirm(true)}><Send className="mr-2 h-4 w-4" />Review SMS ({recipients.length})</Button>{busy && <Button variant="outline" onClick={() => { stop.current = true; }}>Stop after current message</Button>}<p role="status" className="text-sm text-muted-foreground">{progress}</p></div>}
      </>}
      <AlertDialog open={confirm} onOpenChange={setConfirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Send {recipients.length} reminder SMS messages?</AlertDialogTitle><AlertDialogDescription>These are real messages and use your SMS credits. Shared phone numbers receive one message. Previously reminded customers are excluded unless you included them.</AlertDialogDescription></AlertDialogHeader><p className="whitespace-pre-wrap text-sm">{first ? reminderMessage(template, first) : ""}</p><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={busy || invalidMessage} onClick={broadcast}>Send reminders</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </section>
  );
}