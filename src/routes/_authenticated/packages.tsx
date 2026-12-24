import { createFileRoute } from "@tanstack/react-router";
import { airRatePerKg, isAirWarehouse } from "@/lib/air-rates";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader, EmptyState, StatusBadge, statusTone } from "@/components/ops/PageHeader";
import { openWhatsApp, waTemplates, copyToClipboard } from "@/lib/whatsapp";
import { Plus, Search, Package as PackageIcon, MessageCircle, Copy, Pencil, ScanLine } from "lucide-react";
import { BatchIntakeDialog } from "@/components/ops/BatchIntakeDialog";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errors";
import { ensureContactShadow } from "@/lib/ensureContactShadow";
import { sanitizePostgrestTerm } from "@/lib/utils";
import { notifyCustomer } from "@/lib/notifications";
import { addPackagePhotos } from "@/lib/package-photos";
import { suggestGoodsNames } from "@/lib/stock";
import { useGoodsNames } from "@/lib/stock-data";
import { lineAmount, RATE_UNIT_LABEL, type RateUnit } from "@/lib/rate-card";
import { useRateCard } from "@/lib/rate-card-data";

export const Route = createFileRoute("/_authenticated/packages")({
  head: () => ({ meta: [{"title": "Cargo packages | NDL Ops"}, {"name": "description", "content": "Manage NDL cargo intake and supplier tracking."}, {"property": "og:title", "content": "Cargo packages | NDL Ops"}, {"property": "og:description", "content": "Manage NDL cargo intake and supplier tracking."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}] }),
  component: PackagesPage,
});

function PackagesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const { data: packages, isLoading } = useQuery({
    queryKey: ["packages", search],
    queryFn: async () => {
      let q = supabase
        .from("packages")
        .select(
          "id, tracking_code, external_tracking, shipping_mark, warehouse_code, description, weight_kg, cbm, pieces, status, received_at, customer_id",
        )
        .order("received_at", { ascending: false })
        .limit(200);
      const term = sanitizePostgrestTerm(search);
      if (term) q = q.or(`shipping_mark.ilike.%${term}%,external_tracking.ilike.%${term}%,tracking_code.ilike.%${term}%`);
      const { data, error } = await q;
      if (error) throw error;
      const rows = data ?? [];
      const customerIds = Array.from(
        new Set(rows.map((r) => r.customer_id).filter(Boolean)),
      ) as string[];
      const { data: profiles } = customerIds.length
        ? await supabase.from("profiles").select("id, full_name, phone").in("id", customerIds)
        : { data: [] as { id: string; full_name: string | null; phone: string | null }[] };
      const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
      return rows.map((r) => ({
        ...r,
        customer: r.customer_id ? byId.get(r.customer_id) : undefined,
      }));
    },
  });

  return (
    <div className="p-6 md:p-8">
      <PageHeader
        eyebrow="Warehouse"
        title="Packages"
        description="Every parcel received at our overseas hubs. Weigh, measure, photograph, and consolidate into shipments."
        actions={
          <div className="flex gap-2">
          <Dialog open={batchOpen} onOpenChange={setBatchOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <ScanLine className="mr-2 h-4 w-4" /> Batch scan
              </Button>
            </DialogTrigger>
            <BatchIntakeDialog
              onDone={() => {
                setBatchOpen(false);
                qc.invalidateQueries({ queryKey: ["packages"] });
              }}
            />
          </Dialog>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-brand-orange hover:bg-brand-orange/90">
                <Plus className="mr-2 h-4 w-4" /> Intake package
              </Button>
            </DialogTrigger>
            <IntakePackageDialog
              onDone={() => {
                setOpen(false);
                qc.invalidateQueries({ queryKey: ["packages"] });
              }}
            />
          </Dialog>
          </div>
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Shipping mark or supplier tracking (快递单号)…"
            className="pl-9"
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
        ) : !packages?.length ? (
          <EmptyState
            title="No packages yet"
            description="Intake your first parcel when it arrives at a warehouse."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Tracking</th>
                  <th className="px-4 py-3 text-left">Mark</th>
                  <th className="px-4 py-3 text-left">Hub</th>
                  <th className="px-4 py-3 text-left">Description</th>
                  <th className="px-4 py-3 text-right">Pcs</th>
                  <th className="px-4 py-3 text-right">Wt (kg)</th>
                  <th className="px-4 py-3 text-right">CBM</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left"></th>
                </tr>
              </thead>
              <tbody>
                {packages.map((p) => (
                  <tr key={p.id} className="border-t hover:bg-muted/30">
                    <td className="px-4 py-3 font-mono text-xs text-brand-navy">
                      {p.external_tracking || p.tracking_code}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-brand-orange">
                      {p.shipping_mark ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-brand-navy/10 px-2 py-0.5 text-xs font-semibold text-brand-navy">
                        {p.warehouse_code ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{p.description ?? "—"}</td>
                    <td className="px-4 py-3 text-right">{p.pieces}</td>
                    <td className="px-4 py-3 text-right">{Number(p.weight_kg).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right">{Number(p.cbm).toFixed(3)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={statusTone(p.status)}>
                        {p.status.replace("_", " ")}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-brand-navy hover:bg-brand-navy/10"
                          title="Edit package"
                          onClick={() => setEditId(p.id)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {p.customer?.phone && (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-emerald-700 hover:bg-emerald-50"
                              title="Notify customer on WhatsApp"
                              onClick={() => {
                                const msg = waTemplates.packageReceived(
                                  p.customer?.full_name ?? "there",
                                  p.external_tracking || p.tracking_code,
                                  p.warehouse_code ?? "our",
                                );
                                if (!openWhatsApp(p.customer?.phone, msg))
                                  toast.error("No valid phone number on file");
                              }}
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              title="Copy message"
                              onClick={async () => {
                                const msg = waTemplates.packageReceived(
                                  p.customer?.full_name ?? "there",
                                  p.external_tracking || p.tracking_code,
                                  p.warehouse_code ?? "our",
                                );
                                if (await copyToClipboard(msg)) toast.success("Message copied");
                                else toast.error("Couldn't copy — check clipboard permissions");
                              }}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={!!editId} onOpenChange={(o) => !o && setEditId(null)}>
        {editId && (
          <EditPackageDialog
            id={editId}
            onDone={() => {
              setEditId(null);
              qc.invalidateQueries({ queryKey: ["packages"] });
            }}
          />
        )}
      </Dialog>
    </div>
  );
}

export function MarkPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { data: customers } = useQuery({
    queryKey: ["mark-picker-customers"],
    queryFn: async () => {
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "customer");
      const ids = new Set((roles ?? []).map((r) => r.user_id));
      const { data } = await supabase
        .from("profiles")
        .select("id, shipping_mark, full_name, phone")
        .order("shipping_mark");
      return (data ?? []).filter((p) => ids.size === 0 || ids.has(p.id));
    },
    staleTime: 60_000,
  });
  const match = customers?.find((c) => c.shipping_mark === value.trim().toUpperCase());
  return (
    <div className="grid gap-1">
      <Select value={match ? match.shipping_mark : undefined} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="Select customer (ND0001)…" />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {customers?.map((c) => (
            <SelectItem key={c.id} value={c.shipping_mark}>
              {c.shipping_mark} — {c.full_name ?? c.phone ?? "Customer"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        placeholder="…or type the mark"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 text-xs"
      />
    </div>
  );
}

function IntakePackageDialog({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({
    shipping_mark: "",
    warehouse_code: "CN",
    supplier_name: "",
    description: "",
    pieces: 1,
    weight_kg: 0,
    cbm: 0,
    external_tracking: "",
    notes: "",
  });
  const [consolidate, setConsolidate] = useState(false);
  const [rate, setRate] = useState("");
  const [rateUnit, setRateUnit] = useState<RateUnit>("CBM");
  const [rateLineId, setRateLineId] = useState("");
  const rateCard = useRateCard();
  const rateLines = (rateCard.data ?? []).filter((l) => l.active);
  const rateLine = rateLines.find((l) => l.id === rateLineId);
  const [airCategory, setAirCategory] = useState<"normal" | "special">("normal");
  const [photos, setPhotos] = useState<File[]>([]);
  const goodsNames = useGoodsNames();
  const nameHints = suggestGoodsNames(form.description, goodsNames.data ?? []);
  const isAir = isAirWarehouse(form.warehouse_code);
  const isExpress = form.warehouse_code === "BCL";
  const airRate = airRatePerKg(form.warehouse_code, airCategory);
  const trackingText = form.external_tracking
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");

  const { data: warehouses } = useQuery({
    queryKey: ["warehouses-all"],
    queryFn: async () => {
      const { data } = await supabase.from("warehouses").select("code, name").order("code");
      return data ?? [];
    },
  });

  const mut = useMutation({
    mutationFn: async () => {
      if (isAir && !(form.weight_kg > 0)) throw new Error("Enter the weight (kg) for this air parcel.");
      if (!isAir && (rate === "" || Number(rate) <= 0)) throw new Error("Choose a cargo category or enter the rate for this item.");
      // Look up customer by shipping_mark
      let customer_id: string | null = null;
      let customer: { id: string; full_name: string | null; phone: string | null } | null = null;
      if (form.shipping_mark) {
        const { data } = await supabase
          .from("profiles")
          .select("id, full_name, phone")
          .eq("shipping_mark", form.shipping_mark.trim().toUpperCase())
          .maybeSingle();
        customer_id = data?.id ?? null;
        customer = data ?? null;
        if (customer_id) await ensureContactShadow(customer_id, data?.full_name, data?.phone);
      }
      const { data: u } = await supabase.auth.getUser();
      const { data: inserted, error } = await supabase
        .from("packages")
        .insert({
          customer_id,
          shipping_mark: form.shipping_mark.trim().toUpperCase() || null,
          warehouse_code: form.warehouse_code,
          supplier_name: form.supplier_name || null,
          description: form.description || null,
          pieces: form.pieces,
          weight_kg: form.weight_kg,
          cbm: form.cbm || 0,
          rate_per_cbm: isAir || rate === "" ? null : Number(rate),
          air_category: isAir ? airCategory : null,
          rate_unit: isAir ? null : rateUnit,
          rate_category: isAir ? null : (rateLine?.name ?? null),
          external_tracking: trackingText || null,
          notes: [consolidate ? "Consolidated" : "", form.notes].filter(Boolean).join(" — ") || null,
          received_by: u.user?.id,
          status: isAir ? "arrived_gh" : "received",
        })
        .select("id, tracking_code")
        .single();
      if (error) throw error;
      // The parcel is already saved; a failed photo must not lose it.
      let photoError: string | null = null;
      if (photos.length > 0) {
        try {
          await addPackagePhotos(inserted.id, [], photos);
        } catch (e) {
          photoError = getErrorMessage(e);
        }
      }
      return { matched: !!customer_id, customer, package: inserted, warehouse: form.warehouse_code, photoError };
    },
    onSuccess: async (res) => {
      if (res.photoError) toast.error(`Parcel saved, but the photo was not: ${res.photoError}. Add it from Stock statistics.`);
      toast.success(
        res.matched
          ? "Package intaken, invoice line created, and matched to customer"
          : "Package intaken (unmatched — no customer with that mark)",
      );
      // Auto-trigger WhatsApp notification for the customer
      if (res.matched && res.customer && res.package) {
        const first = (res.customer.full_name ?? "there").split(" ")[0];
        const mark = form.shipping_mark.trim().toUpperCase();
        const msg = isAir
          ? `Hello ${first}, your ${isExpress ? "express air" : "air cargo"} parcel has arrived at NDL Accra! Weight: ${form.weight_kg} kg (${airCategory === "special" ? "Special" : "Normal"} goods). Total: $${(airRate * form.weight_kg).toFixed(2)}. Mark: ${mark}. Tracking: ${trackingText || res.package.tracking_code}. Reply on WhatsApp to arrange collection or delivery.\n\n— NDL (Next Day Logistics)\nPortal: https://www.ndlgh.com/portal\nWhatsApp: 0500229352`
          : waTemplates.packageReceived(
          res.customer.full_name ?? "there",
          trackingText || res.package.tracking_code,
          res.warehouse,
          {
            courier: trackingText,
            pieces: form.pieces,
            weightKg: form.weight_kg,
            cbm: form.cbm,
            description: form.description,
          },
        );
        await notifyCustomer({
          customerId: res.customer.id,
          phone: res.customer.phone,
          event: "package_received",
          message: msg,
          packageId: res.package.id,
        });
      }
      onDone();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });


  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <PackageIcon className="h-5 w-5 text-brand-orange" /> Intake package
        </DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="grid gap-3"
      >
        <div className="grid grid-cols-3 gap-3">
          <div className="grid gap-2 col-span-2">
            <Label>Shipping mark</Label>
            <MarkPicker
              value={form.shipping_mark}
              onChange={(v) => setForm({ ...form, shipping_mark: v })}
            />
          </div>
          <div className="grid gap-2">
            <Label>Warehouse</Label>
            <Select
              value={form.warehouse_code}
              onValueChange={(v) => setForm({ ...form, warehouse_code: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {warehouses?.map((w) => (
                  <SelectItem key={w.code} value={w.code}>
                    {w.code} — {w.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <label className="flex items-center gap-2 rounded-md border border-brand-orange/40 bg-brand-orange/5 px-3 py-2 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[hsl(var(--primary))]"
            checked={consolidate}
            onChange={(e) => setConsolidate(e.target.checked)}
          />
          Consolidate — several items, one total CBM &amp; weight
        </label>

        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label>Supplier / sender</Label>
            <Input
              value={form.supplier_name}
              onChange={(e) => setForm({ ...form, supplier_name: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>{consolidate ? "All tracking numbers (one per line)" : "Tracking number"}</Label>
            {consolidate ? (
              <Textarea
                rows={3}
                placeholder={"YT7647153201083\nYT7647243795144"}
                value={form.external_tracking}
                onChange={(e) => setForm({ ...form, external_tracking: e.target.value })}
              />
            ) : (
              <Input
                value={form.external_tracking}
                onChange={(e) => setForm({ ...form, external_tracking: e.target.value })}
              />
            )}
          </div>
        </div>

        <div className="grid gap-2">
          <Label>Description</Label>
          <Input
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          {nameHints.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">English name:</span>
              {nameHints.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className="rounded-full border border-brand-sky/40 bg-brand-sky/5 px-2 py-0.5 font-medium text-brand-navy hover:bg-brand-sky/15"
                  onClick={() => setForm({ ...form, description: h.name_en })}
                >
                  {h.name_en} <span lang="zh" className="text-muted-foreground">{h.name_zh}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-2">
          <Label htmlFor="intake-photos">Goods photo (optional)</Label>
          <input
            id="intake-photos"
            type="file"
            accept="image/*"
            multiple
            className="block text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-sm file:font-medium"
            onChange={(e) => setPhotos([...(e.target.files ?? [])].slice(0, 4))}
          />
          {photos.length > 0 && <span className="text-[11px] text-muted-foreground">{photos.length} photo(s) will be saved with this parcel.</span>}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="grid gap-2">
            <Label>Pieces</Label>
            <Input
              type="number"
              min="1"
              value={form.pieces}
              onChange={(e) => setForm({ ...form, pieces: Number(e.target.value) })}
            />
          </div>
          <div className="grid gap-2">
            <Label>Weight (kg)</Label>
            <Input
              type="number"
              step="0.01"
              value={form.weight_kg || ""}
              onChange={(e) => setForm({ ...form, weight_kg: Number(e.target.value) })}
            />
          </div>
          <div className="grid gap-2">
            <Label>CBM</Label>
            <Input
              type="number"
              step="0.001"
              min="0"
              value={form.cbm || ""}
              onChange={(e) => setForm({ ...form, cbm: Number(e.target.value) })}
            />
          </div>
        </div>

        {isAir ? (
          <div className="grid grid-cols-2 gap-3 rounded-md border border-brand-sky/40 bg-brand-sky/5 p-3">
            <div className="grid gap-2">
              <Label>Air cargo type</Label>
              <Select value={airCategory} onValueChange={(v) => setAirCategory(v as "normal" | "special")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal goods — ${airRatePerKg(form.warehouse_code, "normal")}/kg</SelectItem>
                  <SelectItem value="special">Special goods — ${airRatePerKg(form.warehouse_code, "special")}/kg</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-[11px] text-muted-foreground">
                Air parcels are recorded on arrival in Accra. Customer gets an SMS right away.
              </span>
            </div>
            <div className="grid gap-1 content-center">
              <span className="text-xs text-muted-foreground">Invoice amount</span>
              <span className="font-mono text-xl font-bold text-brand-navy">
                ${(airRate * (form.weight_kg || 0)).toFixed(2)}
              </span>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-3 rounded-md border border-brand-orange/40 bg-brand-orange/5 p-3">
          <div className="col-span-2 grid gap-2">
            <Label>Cargo category</Label>
            <Select
              value={rateLineId}
              onValueChange={(v) => {
                const line = rateLines.find((l) => l.id === v);
                setRateLineId(v);
                if (line) {
                  setRate(String(line.price));
                  setRateUnit(line.unit);
                }
              }}
            >
              <SelectTrigger aria-label="Cargo category">
                <SelectValue placeholder="Choose from the rate card…" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {rateLines.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.name} — ${l.price.toFixed(2)} / {RATE_UNIT_LABEL[l.unit]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Rate (USD per {RATE_UNIT_LABEL[rateUnit]})</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="e.g. 275"
            />
            <span className="text-[11px] text-muted-foreground">
              The category fills this in; you can still change it. No minimum volume is added.
            </span>
          </div>
          <div className="grid gap-1 content-center">
            <span className="text-xs text-muted-foreground">Invoice amount</span>
            <span className="font-mono text-xl font-bold text-brand-navy">
              ${lineAmount(rateUnit, Number(rate) || 0, { cbm: form.cbm || 0, weightKg: form.weight_kg || 0, pieces: form.pieces || 0 }).toFixed(2)}
            </span>
          </div>
        </div>
        )}

        <div className="grid gap-2">
          <Label>Notes</Label>
          <Textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>

        <DialogFooter>
          <Button
            type="submit"
            disabled={mut.isPending}
            className="bg-brand-orange hover:bg-brand-orange/90"
          >
            {mut.isPending ? "Saving…" : "Save intake"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

function EditPackageDialog({ id, onDone }: { id: string; onDone: () => void }) {
  const { data: warehouses } = useQuery({
    queryKey: ["warehouses-all"],
    queryFn: async () =>
      (await supabase.from("warehouses").select("code, name").order("code")).data ?? [],
  });

  const { data: pkg, isLoading } = useQuery({
    queryKey: ["package-edit", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("packages")
        .select(
          "id, tracking_code, shipping_mark, warehouse_code, supplier_name, description, pieces, weight_kg, cbm, external_tracking, notes, status",
        )
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const [form, setForm] = useState<{
    shipping_mark: string;
    warehouse_code: string;
    supplier_name: string;
    description: string;
    pieces: number;
    weight_kg: number;
    cbm: number;
    external_tracking: string;
    notes: string;
  } | null>(null);

  // Hydrate form once when data arrives
  if (pkg && !form) {
    setForm({
      shipping_mark: pkg.shipping_mark ?? "",
      warehouse_code: pkg.warehouse_code ?? "CN",
      supplier_name: pkg.supplier_name ?? "",
      description: pkg.description ?? "",
      pieces: pkg.pieces,
      weight_kg: Number(pkg.weight_kg),
      cbm: Number(pkg.cbm ?? 0),
      external_tracking: pkg.external_tracking ?? "",
      notes: pkg.notes ?? "",
    });
  }

  const locked =
    pkg?.status === "delivered" || pkg?.status === "returned" || pkg?.status === "lost";

  const mut = useMutation({
    mutationFn: async () => {
      if (!form) return;
      // Re-match customer if shipping mark changed
      let customer_id: string | null | undefined = undefined;
      if (form.shipping_mark) {
        const { data } = await supabase
          .from("profiles")
          .select("id, full_name, phone")
          .eq("shipping_mark", form.shipping_mark.trim().toUpperCase())
          .maybeSingle();
        customer_id = data?.id ?? null;
        if (customer_id) await ensureContactShadow(customer_id, data?.full_name, data?.phone);
      }
      const patch = {
        shipping_mark: form.shipping_mark.trim().toUpperCase() || null,
        warehouse_code: form.warehouse_code,
        supplier_name: form.supplier_name || null,
        description: form.description || null,
        pieces: form.pieces,
        weight_kg: form.weight_kg,
        cbm: form.cbm || 0,
        external_tracking: form.external_tracking || null,
        notes: form.notes || null,
        ...(customer_id !== undefined ? { customer_id } : {}),
      };
      const { error } = await supabase.from("packages").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Package updated");
      onDone();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  if (isLoading || !form) {
    return (
      <DialogContent className="max-w-2xl">
        <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
      </DialogContent>
    );
  }


  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <PackageIcon className="h-5 w-5 text-brand-orange" />
          Edit {pkg?.external_tracking || pkg?.tracking_code}
        </DialogTitle>
      </DialogHeader>
      {locked && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
          This package is {pkg?.status}. Fields are read-only.
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="grid gap-3"
      >
        <fieldset disabled={locked} className="grid gap-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-2 col-span-2">
              <Label>Shipping mark</Label>
              <MarkPicker
                value={form.shipping_mark}
                onChange={(v) => setForm({ ...form, shipping_mark: v })}
              />
            </div>
            <div className="grid gap-2">
              <Label>Warehouse</Label>
              <Select
                value={form.warehouse_code}
                onValueChange={(v) => setForm({ ...form, warehouse_code: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {warehouses?.map((w) => (
                    <SelectItem key={w.code} value={w.code}>
                      {w.code} — {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Supplier / sender</Label>
              <Input
                value={form.supplier_name}
                onChange={(e) => setForm({ ...form, supplier_name: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label>External tracking</Label>
              <Input
                value={form.external_tracking}
                onChange={(e) => setForm({ ...form, external_tracking: e.target.value })}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Description</Label>
            <Input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-2">
              <Label>Pieces</Label>
              <Input
                type="number"
                min="1"
                value={form.pieces}
                onChange={(e) => setForm({ ...form, pieces: Number(e.target.value) })}
              />
            </div>
            <div className="grid gap-2">
              <Label>Weight (kg)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.weight_kg}
                onChange={(e) => setForm({ ...form, weight_kg: Number(e.target.value) })}
              />
            </div>
            <div className="grid gap-2">
              <Label>CBM</Label>
              <Input
                type="number"
                step="0.001"
                min="0"
                value={form.cbm}
                onChange={(e) => setForm({ ...form, cbm: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Notes</Label>
            <Textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </fieldset>
        <DialogFooter>
          <Button
            type="submit"
            disabled={mut.isPending || locked}
            className="bg-brand-orange hover:bg-brand-orange/90"
          >
            {mut.isPending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
