import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/errors";
import { groupBySection, RATE_UNITS, RATE_UNIT_LABEL, type RateCardLine, type RateUnit } from "@/lib/rate-card";
import { useRateCard } from "@/lib/rate-card-data";

const EDIT_ROLES = ["admin", "accountant", "sales_accountant"];

type Draft = { id: string | null; section: string; name: string; description: string; unit: RateUnit; price: string };

export function RateCardPanel() {
  const qc = useQueryClient();
  const card = useRateCard();
  const [draft, setDraft] = useState<Draft | null>(null);

  const canEdit = useQuery({
    queryKey: ["rate-card-can-edit"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return false;
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      return (data ?? []).some((r) => EDIT_ROLES.includes(r.role));
    },
  }).data ?? false;

  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("rate_card").update({ active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rate-card"] }),
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const lines = card.data ?? [];
  const groups = groupBySection(lines);
  const open = (l: RateCardLine) =>
    setDraft({ id: l.id, section: l.section, name: l.name, description: l.description ?? "", unit: l.unit, price: String(l.price) });

  return (
    <Card className="mb-8 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-brand-navy">Rate card — China to Ghana sea cargo</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Staff pick a category when receiving a parcel and the price fills in. A new price applies only to parcels
            received from now on: draft and issued invoices keep their prices until accounting edits a draft. Volume is
            charged as measured; no minimum is added automatically.
          </p>
        </div>
        {canEdit && (
          <Button
            variant="outline"
            onClick={() => setDraft({ id: null, section: groups[0]?.section ?? "Standard cargo", name: "", description: "", unit: "CBM", price: "" })}
          >
            <Plus className="mr-2 h-4 w-4" /> Add line
          </Button>
        )}
      </div>

      {card.isLoading ? (
        <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
      ) : card.error ? (
        <div role="alert" className="p-8 text-center text-sm text-destructive">{getErrorMessage(card.error)}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {groups.map((g) => (
                <SectionRows key={g.section} section={g.section}>
                  {g.lines.map((l) => (
                    <tr
                      key={l.id}
                      className={`border-t ${canEdit ? "cursor-pointer hover:bg-muted/30" : ""} ${l.active ? "" : "opacity-50"}`}
                      onClick={canEdit ? () => open(l) : undefined}
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-brand-navy">{l.name}</div>
                        {l.description && <div className="text-xs text-muted-foreground">{l.description}</div>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                        ${l.price.toFixed(2)} <span className="font-sans text-xs font-normal text-muted-foreground">/ {RATE_UNIT_LABEL[l.unit]}</span>
                      </td>
                      <td className="w-20 px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <Switch
                          checked={l.active}
                          disabled={!canEdit}
                          aria-label={`${l.name} in use`}
                          onCheckedChange={(v) => toggle.mutate({ id: l.id, active: v })}
                        />
                      </td>
                    </tr>
                  ))}
                </SectionRows>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        {draft && (
          <RateLineDialog
            draft={draft}
            nextSort={Math.max(0, ...lines.map((l) => l.sort_order)) + 10}
            sections={groups.map((g) => g.section)}
            onDone={() => {
              setDraft(null);
              qc.invalidateQueries({ queryKey: ["rate-card"] });
            }}
          />
        )}
      </Dialog>
    </Card>
  );
}

function SectionRows({ section, children }: { section: string; children: React.ReactNode }) {
  return (
    <>
      <tr className="bg-muted/60">
        <th colSpan={3} className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {section}
        </th>
      </tr>
      {children}
    </>
  );
}

function RateLineDialog({ draft, nextSort, sections, onDone }: { draft: Draft; nextSort: number; sections: string[]; onDone: () => void }) {
  const [form, setForm] = useState(draft);
  useEffect(() => setForm(draft), [draft]);

  const save = useMutation({
    mutationFn: async () => {
      const price = Number(form.price);
      if (!form.name.trim() || !form.section.trim()) throw new Error("Enter a section and a name.");
      if (form.price === "" || !Number.isFinite(price) || price < 0) throw new Error("Enter the price in USD.");
      const { data: u } = await supabase.auth.getUser();
      const payload = {
        section: form.section.trim(),
        name: form.name.trim(),
        description: form.description.trim() || null,
        unit: form.unit,
        price,
        updated_by: u.user?.id ?? null,
      };
      const { error } = form.id
        ? await supabase.from("rate_card").update(payload).eq("id", form.id)
        : await supabase.from("rate_card").insert({ ...payload, sort_order: nextSort });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Rate card saved. It applies to parcels received from now on.");
      onDone();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <DialogContent className="max-w-md" onInteractOutside={(e) => e.preventDefault()}>
      <DialogHeader>
        <DialogTitle>{form.id ? "Edit rate card line" : "Add rate card line"}</DialogTitle>
      </DialogHeader>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="rc-section">Section</Label>
          <Input id="rc-section" list="rc-sections" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} />
          <datalist id="rc-sections">
            {sections.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="rc-name">Name</Label>
          <Input id="rc-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Sensitive goods" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="rc-desc">Description</Label>
          <Input id="rc-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label htmlFor="rc-price">Price (USD)</Label>
            <Input id="rc-price" type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label>Charged per</Label>
            <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v as RateUnit })}>
              <SelectTrigger aria-label="Charged per">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RATE_UNITS.map((u) => (
                  <SelectItem key={u} value={u}>
                    Per {RATE_UNIT_LABEL[u]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="submit" disabled={save.isPending} className="bg-brand-orange hover:bg-brand-orange/90">
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
