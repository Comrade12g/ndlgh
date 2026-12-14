import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Plus, Ship, PackagePlus, Trash2, Search, Pencil, FileText } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errors";
import { sanitizePostgrestTerm } from "@/lib/utils";
import { notifyCustomer, type NotificationEvent } from "@/lib/notifications";
import { waTemplates } from "@/lib/whatsapp";
import { downloadStoredInvoice } from "@/lib/invoice-download";
import { createPackingListPdf } from "@/lib/packing-list-pdf";

export const Route = createFileRoute("/_authenticated/shipments")({
  head: () => ({ meta: [{ title: "Container operations | NDL Ops" }, { name: "description", content: "Load NDL cargo, export manifests and prepare separate customer container invoices." }, { property: "og:title", content: "Container operations | NDL Ops" }, { property: "og:description", content: "Manage NDL container cargo and billing." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ShipmentsPage,
});

type ShipmentStatus =
  | "planning"
  | "loading"
  | "departed"
  | "in_transit"
  | "arrived"
  | "clearing"
  | "cleared"
  | "closed"
  | "cancelled";

// Pipeline order — used to compute "next step" and to prevent skipping stages by accident.
const PIPELINE: ShipmentStatus[] = [
  "planning",
  "loading",
  "departed",
  "in_transit",
  "arrived",
  "clearing",
  "cleared",
  "closed",
];

function ShipmentsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  const { data: shipments, isLoading } = useQuery({
    queryKey: ["shipments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select(
          "id, code, mode, origin_warehouse, destination_warehouse, status, etd, eta, total_cbm, total_weight_kg, container_no",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="p-6 md:p-8">
      <PageHeader
        eyebrow="Freight"
        title="Shipments"
        description="Sea groupage, full containers, air freight, and intercity consolidations."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-brand-orange hover:bg-brand-orange/90">
                <Plus className="mr-2 h-4 w-4" /> New shipment
              </Button>
            </DialogTrigger>
            <NewShipmentDialog
              onDone={() => {
                setOpen(false);
                qc.invalidateQueries({ queryKey: ["shipments"] });
              }}
            />
          </Dialog>
        }
      />

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
        ) : !shipments?.length ? (
          <EmptyState
            title="No shipments yet"
            description="Create your first consolidation to move packages to Ghana."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Code</th>
                  <th className="px-4 py-3 text-left">Mode</th>
                  <th className="px-4 py-3 text-left">Route</th>
                  <th className="px-4 py-3 text-left">Container / Ref</th>
                  <th className="px-4 py-3 text-left">ETD</th>
                  <th className="px-4 py-3 text-left">ETA</th>
                  <th className="px-4 py-3 text-right">CBM</th>
                  <th className="px-4 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {shipments.map((s) => (
                  <tr
                    key={s.id}
                    className="cursor-pointer border-t hover:bg-muted/30"
                    onClick={() => setDetailId(s.id)}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-bold text-brand-navy">
                      {s.code}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-brand-sky/10 px-2 py-0.5 text-xs font-semibold uppercase text-brand-sky">
                        {s.mode.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <span className="font-semibold text-brand-navy">{s.origin_warehouse}</span>
                      <span className="mx-1">→</span>
                      <span className="font-semibold text-brand-navy">
                        {s.destination_warehouse}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{s.container_no ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.etd ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.eta ?? "—"}</td>
                    <td className="px-4 py-3 text-right">{Number(s.total_cbm).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={statusTone(s.status)}>{s.status}</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={!!detailId} onOpenChange={(o) => !o && setDetailId(null)}>
        {detailId && (
          <ShipmentDetailDialog
            id={detailId}
            onChanged={() => qc.invalidateQueries({ queryKey: ["shipments"] })}
          />
        )}
      </Dialog>
    </div>
  );
}

function NewShipmentDialog({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({
    mode: "sea_lcl" as "sea_lcl" | "sea_fcl" | "air" | "intercity",
    origin_warehouse: "CN",
    destination_warehouse: "GH",
    container_no: "",
    seal_no: "",
    bol_no: "",
    vessel_or_flight: "",
    carrier: "",
    booking_no: "",
    port_of_loading: "",
    port_of_discharge: "",
    etd: "",
    eta: "",
  });

  const { data: warehouses } = useQuery({
    queryKey: ["warehouses-all"],
    queryFn: async () =>
      (await supabase.from("warehouses").select("code, name").order("code")).data ?? [],
  });

  const mut = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("shipments").insert({
        ...form,
        etd: form.etd || null,
        eta: form.eta || null,
        container_no: form.container_no || null,
        seal_no: form.seal_no || null,
        bol_no: form.bol_no || null,
        vessel_or_flight: form.vessel_or_flight || null,
        carrier: form.carrier || null,
        booking_no: form.booking_no || null,
        port_of_loading: form.port_of_loading || null,
        port_of_discharge: form.port_of_discharge || null,
        created_by: u.user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Shipment created — now load packages onto it");
      onDone();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <DialogContent className="max-w-xl">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Ship className="h-5 w-5 text-brand-orange" /> New shipment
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
          <div className="grid gap-2">
            <Label>Mode</Label>
            <Select
              value={form.mode}
              onValueChange={(v) => setForm({ ...form, mode: v as typeof form.mode })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sea_lcl">Sea LCL</SelectItem>
                <SelectItem value="sea_fcl">Sea FCL</SelectItem>
                <SelectItem value="air">Air</SelectItem>
                <SelectItem value="intercity">Intercity</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Origin</Label>
            <Select
              value={form.origin_warehouse}
              onValueChange={(v) => setForm({ ...form, origin_warehouse: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {warehouses?.map((w) => (
                  <SelectItem key={w.code} value={w.code}>
                    {w.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Destination</Label>
            <Select
              value={form.destination_warehouse}
              onValueChange={(v) => setForm({ ...form, destination_warehouse: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {warehouses?.map((w) => (
                  <SelectItem key={w.code} value={w.code}>
                    {w.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label>Container / AWB</Label>
            <Input
              value={form.container_no}
              onChange={(e) => setForm({ ...form, container_no: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>BOL no.</Label>
            <Input
              value={form.bol_no}
              onChange={(e) => setForm({ ...form, bol_no: e.target.value })}
            />
          </div>
        </div>
        <div className="grid gap-2"><Label>Seal number</Label><Input value={form.seal_no} onChange={(e) => setForm({ ...form, seal_no: e.target.value })} /></div>
        <div className="grid gap-2">
          <Label>Vessel / Flight</Label>
          <Input
            value={form.vessel_or_flight}
            onChange={(e) => setForm({ ...form, vessel_or_flight: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label>Carrier</Label>
            <Input
              placeholder="PIL / MSC / Maersk"
              value={form.carrier}
              onChange={(e) => setForm({ ...form, carrier: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>Booking no.</Label>
            <Input
              value={form.booking_no}
              onChange={(e) => setForm({ ...form, booking_no: e.target.value })}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label>Port of loading</Label>
            <Input
              placeholder="Shanghai"
              value={form.port_of_loading}
              onChange={(e) => setForm({ ...form, port_of_loading: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>Port of discharge</Label>
            <Input
              placeholder="Tema"
              value={form.port_of_discharge}
              onChange={(e) => setForm({ ...form, port_of_discharge: e.target.value })}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label>ETD</Label>
            <Input
              type="date"
              value={form.etd}
              onChange={(e) => setForm({ ...form, etd: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>ETA</Label>
            <Input
              type="date"
              value={form.eta}
              onChange={(e) => setForm({ ...form, eta: e.target.value })}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            type="submit"
            disabled={mut.isPending}
            className="bg-brand-orange hover:bg-brand-orange/90"
          >
            {mut.isPending ? "Saving…" : "Create shipment"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

/** Recomputes and persists a shipment's total_cbm / total_weight_kg from its currently-loaded packages. */
async function recomputeShipmentTotals(shipmentId: string) {
  const { data: links } = await supabase
    .from("shipment_packages")
    .select("package_id")
    .eq("shipment_id", shipmentId);
  const packageIds = (links ?? []).map((l) => l.package_id);
  let total_cbm = 0;
  let total_weight_kg = 0;
  if (packageIds.length) {
    const { data: pkgs } = await supabase
      .from("packages")
      .select("cbm, weight_kg")
      .in("id", packageIds);
    for (const p of pkgs ?? []) {
      total_cbm += Number(p.cbm ?? 0);
      total_weight_kg += Number(p.weight_kg ?? 0);
    }
  }
  await supabase.from("shipments").update({ total_cbm, total_weight_kg }).eq("id", shipmentId);
}

function ShipmentDetailDialog({ id, onChanged }: { id: string; onChanged: () => void }) {
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const { data: shipment, isLoading } = useQuery({
    queryKey: ["shipment-detail", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select(
          "id, code, mode, origin_warehouse, destination_warehouse, container_no, seal_no, bol_no, vessel_or_flight, etd, eta, actual_departure, actual_arrival, status, total_cbm, total_weight_kg, freight_cost, freight_currency",
        )
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const { data: loadedPackages } = useQuery({
    queryKey: ["shipment-packages", id],
    queryFn: async () => {
      const { data: links, error } = await supabase
        .from("shipment_packages")
        .select("package_id")
        .eq("shipment_id", id);
      if (error) throw error;
      const ids = (links ?? []).map((l) => l.package_id);
      if (!ids.length) return [];
      const { data } = await supabase
        .from("packages")
        .select("id, tracking_code, external_tracking, shipping_mark, customer_id, pieces, description, weight_kg, cbm, status")
        .in("id", ids);
      return data ?? [];
    },
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["shipment-detail", id] });
    qc.invalidateQueries({ queryKey: ["shipment-packages", id] });
    onChanged();
  };

  const removePackage = useMutation({
    mutationFn: async (packageId: string) => {
      const { error } = await supabase
        .from("shipment_packages")
        .delete()
        .eq("shipment_id", id)
        .eq("package_id", packageId);
      if (error) throw error;
      await supabase.from("packages").update({ status: "received" }).eq("id", packageId);
      await recomputeShipmentTotals(id);
    },
    onSuccess: () => {
      toast.success("Package removed from shipment");
      invalidateAll();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const advanceStatus = useMutation({
    mutationFn: async (next: ShipmentStatus) => {
      const patch: { status: ShipmentStatus; actual_departure?: string; actual_arrival?: string } =
        { status: next };
      if (next === "departed") patch.actual_departure = new Date().toISOString().slice(0, 10);
      if (next === "arrived") patch.actual_arrival = new Date().toISOString().slice(0, 10);
      const { error } = await supabase.from("shipments").update(patch).eq("id", id);
      if (error) throw error;

      // Cascade package status with the shipment's lifecycle
      const packageStatus =
        next === "departed" ? "in_transit" : next === "arrived" ? "arrived_gh" : null;
      if (packageStatus && loadedPackages?.length) {
        await supabase
          .from("packages")
          .update({ status: packageStatus })
          .in(
            "id",
            loadedPackages.map((p) => p.id),
          );
      }
      return { next };
    },
    onSuccess: async ({ next }) => {
      toast.success("Shipment updated");
      invalidateAll();

      // Notify affected customers of key milestones
      const templateFor: Record<string, keyof typeof waTemplates | undefined> = {
        departed: "shipmentDeparted",
        arrived: "shipmentArrived",
        cleared: "shipmentCleared",
      };
      const eventFor: Record<string, NotificationEvent | undefined> = {
        departed: "shipment_departed",
        arrived: "shipment_arrived",
        cleared: "shipment_cleared",
      };
      const tplKey = templateFor[next];
      const evt = eventFor[next];
      if (!tplKey || !evt || !loadedPackages?.length) return;

      // Fetch shipment ref + eta once, and each package's customer contact info
      const [{ data: ship }, { data: pkgs }] = await Promise.all([
        supabase.from("shipments").select("ndl_reference, eta, mode").eq("id", id).maybeSingle(),
        supabase
          .from("packages")
          .select("id, customer_id, profiles:customer_id(full_name, phone)")
          .in("id", loadedPackages.map((p) => p.id))
          .not("customer_id", "is", null),
      ]);
      const ref = ship?.ndl_reference ?? "";
      if (!ref) return;
      const mode = ship?.mode ?? null;
      const seen = new Set<string>();
      for (const p of (pkgs ?? []) as Array<{
        id: string;
        customer_id: string | null;
        profiles: { full_name: string | null; phone: string | null } | null;
      }>) {
        if (!p.customer_id || seen.has(p.customer_id)) continue;
        seen.add(p.customer_id);
        const name = p.profiles?.full_name ?? "there";
        const msg =
          tplKey === "shipmentDeparted"
            ? waTemplates.shipmentDeparted(name, ref, ship?.eta ?? null)
            : tplKey === "shipmentArrived"
              ? waTemplates.shipmentArrived(name, ref, mode)
              : waTemplates.shipmentCleared(name, ref, mode);
        // Log all, but only open WhatsApp for the first (avoid popup storm)
        await notifyCustomer({
          customerId: p.customer_id,
          phone: p.profiles?.phone ?? null,
          event: evt,
          message: msg,
          shipmentId: id,
          autoOpen: seen.size === 1,
        });
      }
      if (seen.size > 1) {
        toast.info(`Logged ${seen.size} customer notifications — open Customer Service to send the rest.`);
      }
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const { data: billing } = useQuery({ queryKey: ["container-invoices", id], queryFn: async () => {
    const { data, error } = await supabase.from("invoices").select("id,number,status,total,customer_id,profiles(full_name,shipping_mark)").eq("shipment_id", id).eq("is_consolidated", false).neq("status", "void");
    if (error) throw error; return data ?? [];
  } });
  const genConsolidated = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("prepare_container_invoices", {
        _shipment_id: id,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => { toast.success("Separate customer drafts prepared — review and issue in Invoices"); qc.invalidateQueries({ queryKey: ["container-invoices", id] }); qc.invalidateQueries({ queryKey: ["invoices"] }); },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  if (isLoading || !shipment) {
    return (
      <DialogContent className="max-w-2xl">
        <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
      </DialogContent>
    );
  }

  const canEditLoad = shipment.status === "planning" || shipment.status === "loading";
  const stepIdx = PIPELINE.indexOf(shipment.status as ShipmentStatus);
  const nextStep = stepIdx >= 0 ? PIPELINE[stepIdx + 1] : undefined;

  return (
    <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-center justify-between gap-2 pr-6">
          <span className="font-mono">{shipment.code}</span>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={statusTone(shipment.status)}>{shipment.status}</StatusBadge>
            {shipment.status !== "closed" && shipment.status !== "cancelled" && (
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="mr-1 h-3 w-3" /> Edit
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={genConsolidated.isPending || !loadedPackages?.length}
              onClick={() => genConsolidated.mutate()}
              title="Prepare separate customer drafts for this container"
            >
              <FileText className="mr-1 h-3 w-3" /> Prepare invoices
            </Button>
          </div>
        </DialogTitle>
      </DialogHeader>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        {editOpen && (
          <EditShipmentDialog
            id={id}
            onDone={() => {
              setEditOpen(false);
              invalidateAll();
            }}
          />
        )}
      </Dialog>

      <div className="grid gap-4 text-sm">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Route</div>
            <div className="font-semibold text-brand-navy">
              {shipment.origin_warehouse} → {shipment.destination_warehouse}
            </div>
            <div className="text-muted-foreground">
              {shipment.mode.replace("_", " ")}{" "}
              {shipment.container_no ? `· ${shipment.container_no}` : ""}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Schedule</div>
            <div>
              ETD {shipment.etd ?? "—"}{" "}
              {shipment.actual_departure ? `(actual ${shipment.actual_departure})` : ""}
            </div>
            <div className="text-muted-foreground">
              ETA {shipment.eta ?? "—"}{" "}
              {shipment.actual_arrival ? `(actual ${shipment.actual_arrival})` : ""}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-md bg-muted p-3 sm:grid-cols-4">
          <div>
            <div className="text-xs text-muted-foreground">Total PCS</div>
            <div className="font-bold">{(loadedPackages ?? []).reduce((a, p) => a + Number(p.pieces ?? 1), 0)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Invoiced USD</div>
            <div className="font-bold">{(billing ?? []).reduce((a, i) => a + Number(i.total), 0).toFixed(2)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Total CBM</div>
            <div className="font-bold">{Number(shipment.total_cbm).toFixed(3)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Total weight</div>
            <div className="font-bold">{Number(shipment.total_weight_kg).toFixed(1)} kg</div>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">
              Loaded packages ({loadedPackages?.length ?? 0})
            </div>
            {canEditLoad && (
              <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline">
                    <PackagePlus className="mr-1 h-3 w-3" /> Add packages
                  </Button>
                </DialogTrigger>
                <AddPackagesDialog
                  shipmentId={id}
                  originWarehouse={shipment.origin_warehouse}
                  onDone={() => {
                    setAddOpen(false);
                    invalidateAll();
                  }}
                />
              </Dialog>
            )}
          </div>
          {!loadedPackages?.length ? (
            <div className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
              No packages loaded yet.
            </div>
          ) : (
            <div className="max-h-[45vh] overflow-auto rounded-md border">
              <table className="w-full min-w-[640px] text-xs">
                <thead className="sticky top-0 bg-muted text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left">Mark</th>
                    <th className="px-3 py-2 text-left">Description</th>
                    <th className="px-3 py-2 text-right">Pcs</th>
                    <th className="px-3 py-2 text-right">KG</th>
                    <th className="px-3 py-2 text-right">CBM</th>
                    <th className="px-3 py-2 text-left">Supplier tracking</th>
                    {canEditLoad && <th className="w-10" />}
                  </tr>
                </thead>
                <tbody>
                  {loadedPackages.map((p) => {
                    const codes = String(p.external_tracking || p.tracking_code || "").split(/[\/,;\s]+/).filter(Boolean);
                    return (
                      <tr key={p.id} className="border-t align-top">
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-brand-navy">{p.shipping_mark ?? <span className="text-orange-600">Unmatched</span>}</td>
                        <td className="max-w-[160px] truncate px-3 py-2" title={p.description ?? ""}>{p.description || "—"}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{p.pieces ?? 1}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{Number(p.weight_kg).toFixed(1)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{Number(p.cbm).toFixed(3)}</td>
                        <td className="px-3 py-2">
                          <div className="flex max-w-[260px] flex-wrap gap-1">
                            {codes.slice(0, 3).map((c) => (
                              <span key={c} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">{c}</span>
                            ))}
                            {codes.length > 3 && (
                              <span className="rounded bg-brand-navy/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand-navy" title={codes.slice(3).join("\n")}>+{codes.length - 3} more</span>
                            )}
                          </div>
                        </td>
                        {canEditLoad && (
                          <td className="px-1 py-1">
                            <Button size="icon" variant="ghost" aria-label="Remove package" onClick={() => removePackage.mutate(p.id)}>
                              <Trash2 className="h-4 w-4 text-red-600" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t bg-muted/50 font-semibold">
                  <tr>
                    <td className="px-3 py-2" colSpan={2}>Totals · {loadedPackages.length} parcels</td>
                    <td className="px-3 py-2 text-right tabular-nums">{loadedPackages.reduce((a, p) => a + Number(p.pieces ?? 1), 0)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{loadedPackages.reduce((a, p) => a + Number(p.weight_kg), 0).toFixed(1)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{loadedPackages.reduce((a, p) => a + Number(p.cbm), 0).toFixed(3)}</td>
                    <td colSpan={canEditLoad ? 2 : 1} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        <div className="border-t pt-3"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-brand-navy">Customer invoices ({billing?.length ?? 0})</h3><Button size="sm" variant="outline" asChild><Link to="/invoices">Review & issue</Link></Button><Button size="sm" variant="outline" disabled={!loadedPackages?.length} onClick={() => {
          const esc = (value: unknown) => '"' + String(value ?? "").replaceAll('"', '""') + '"';
          const rows = [["Container", "Customer mark", "Supplier tracking", "Description", "Pieces", "CBM", "Weight kg"], ...(loadedPackages ?? []).map((p) => [shipment.container_no || shipment.code, p.shipping_mark, p.external_tracking || p.tracking_code, p.description, p.pieces, p.cbm, p.weight_kg])];
          const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
          const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `${shipment.code}-manifest.csv`; a.click(); URL.revokeObjectURL(url);
        }}><FileText className="mr-1 h-3 w-3" />Manifest CSV</Button><Button size="sm" variant="outline" disabled={!loadedPackages?.length} onClick={() => { createPackingListPdf(shipment, loadedPackages ?? []).save(`${shipment.container_no || shipment.code}-packing-list.pdf`); }}><FileText className="mr-1 h-3 w-3" />Packing list PDF</Button><Button size="sm" variant="outline" disabled={!billing?.length} onClick={async () => {
          let ok = 0;
          for (const i of billing ?? []) { try { await downloadStoredInvoice(i.id); ok++; } catch (e) { toast.error(`${i.number}: ${getErrorMessage(e)}`); } }
          toast.success(`Downloaded ${ok} invoice${ok === 1 ? "" : "s"}`);
        }}><FileText className="mr-1 h-3 w-3" />All invoices (PDF)</Button></div><div className="max-h-48 overflow-auto">{billing?.map((i) => <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-xs"><span>{i.profiles?.shipping_mark || "—"} · {i.number}</span><span>USD {Number(i.total).toFixed(2)} · {i.status}</span></div>)}</div></div>
        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          {shipment.status !== "cancelled" && shipment.status !== "closed" && (
            <Button
              size="sm"
              variant="outline"
              className="text-red-600"
              onClick={() => advanceStatus.mutate("cancelled")}
            >
              Cancel shipment
            </Button>
          )}
          {nextStep && shipment.status !== "cancelled" && (
            <Button
              size="sm"
              className="bg-brand-orange hover:bg-brand-orange/90"
              disabled={advanceStatus.isPending || (nextStep === "departed" && !loadedPackages?.length)}
              onClick={() => advanceStatus.mutate(nextStep)}
              title={
                nextStep === "departed" && !loadedPackages?.length
                  ? "Load at least one package first"
                  : undefined
              }
            >
              Mark as {nextStep.replace("_", " ")}
            </Button>
          )}
        </DialogFooter>
      </div>
    </DialogContent>
  );
}

function AddPackagesDialog({
  shipmentId,
  originWarehouse,
  onDone,
}: {
  shipmentId: string;
  originWarehouse: string | null;
  onDone: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const { data: available, isLoading } = useQuery({
    queryKey: ["loadable-packages", originWarehouse, search],
    queryFn: async () => {
      // Packages already on ANY shipment must be excluded
      const { data: linked } = await supabase.from("shipment_packages").select("package_id");
      const linkedIds = new Set((linked ?? []).map((l) => l.package_id));

      let q = supabase
        .from("packages")
        .select("id, tracking_code, external_tracking, shipping_mark, description, weight_kg, cbm, status")
        .in("status", ["received", "weighed"])
        .order("received_at", { ascending: false })
        .limit(300);
      if (originWarehouse) q = q.eq("warehouse_code", originWarehouse);
      const term = sanitizePostgrestTerm(search);
      if (term) q = q.or(`tracking_code.ilike.%${term}%,external_tracking.ilike.%${term}%,shipping_mark.ilike.%${term}%`);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []).filter((p) => !linkedIds.has(p.id));
    },
  });

  const mut = useMutation({
    mutationFn: async () => {
      const ids = Array.from(selected);
      if (!ids.length) throw new Error("Select at least one package");
      const { error } = await supabase
        .from("shipment_packages")
        .insert(ids.map((package_id) => ({ shipment_id: shipmentId, package_id })));
      if (error) throw error;
      await supabase.from("packages").update({ status: "loaded" }).in("id", ids);
      await recomputeShipmentTotals(shipmentId);
    },
    onSuccess: () => {
      toast.success(`${selected.size} package(s) loaded`);
      onDone();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle>Add packages to shipment</DialogTitle>
      </DialogHeader>
      <div className="grid gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search supplier tracking, NDL code or shipping mark…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        {!!available?.length && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{selected.size} of {available.length} selected</span>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setSelected(new Set(available.map((p) => p.id)))}>Select all</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
            </div>
          </div>
        )}
        <div className="max-h-[50vh] overflow-y-auto rounded-md border">
          {isLoading ? (
            <div className="p-6 text-center text-sm text-muted-foreground">Loading…</div>
          ) : !available?.length ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No unloaded packages{originWarehouse ? ` at ${originWarehouse}` : ""}.
            </div>
          ) : (
            available.map((p) => (
              <label
                key={p.id}
                className="flex cursor-pointer items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-muted/40"
              >
                <Checkbox checked={selected.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                <div className="flex-1">
                  <div className="font-mono text-xs font-semibold text-brand-navy">
                    {p.external_tracking || p.tracking_code}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {p.shipping_mark ?? "unmatched"} · {p.description ?? ""} ·{" "}
                    {Number(p.weight_kg).toFixed(1)}kg · {Number(p.cbm).toFixed(3)} CBM
                  </div>
                </div>
              </label>
            ))
          )}
        </div>
        <DialogFooter>
          <Button
            onClick={() => mut.mutate()}
            disabled={mut.isPending || !selected.size}
            className="bg-brand-orange hover:bg-brand-orange/90"
          >
            {mut.isPending ? "Loading…" : `Load ${selected.size || ""} package(s)`}
          </Button>
        </DialogFooter>
      </div>
    </DialogContent>
  );
}

function EditShipmentDialog({ id, onDone }: { id: string; onDone: () => void }) {
  const { data: warehouses } = useQuery({
    queryKey: ["warehouses-all"],
    queryFn: async () =>
      (await supabase.from("warehouses").select("code, name").order("code")).data ?? [],
  });

  const { data: shipment } = useQuery({
    queryKey: ["shipment-edit", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select(
          "id, mode, origin_warehouse, destination_warehouse, container_no, seal_no, bol_no, vessel_or_flight, carrier, port_of_loading, port_of_discharge, etd, eta, status, notes",
        )
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const [form, setForm] = useState<{
    mode: "sea_lcl" | "sea_fcl" | "air" | "intercity";
    origin_warehouse: string;
    destination_warehouse: string;
    container_no: string;
    seal_no: string; carrier: string; port_of_loading: string; port_of_discharge: string;
    bol_no: string;
    vessel_or_flight: string;
    etd: string;
    eta: string;
    notes: string;
  } | null>(null);

  if (shipment && !form) {
    setForm({
      mode: shipment.mode as "sea_lcl" | "sea_fcl" | "air" | "intercity",
      origin_warehouse: shipment.origin_warehouse ?? "CN",
      destination_warehouse: shipment.destination_warehouse ?? "GH",
      container_no: shipment.container_no ?? "",
      seal_no: shipment.seal_no ?? "", carrier: shipment.carrier ?? "", port_of_loading: shipment.port_of_loading ?? "", port_of_discharge: shipment.port_of_discharge ?? "",
      bol_no: shipment.bol_no ?? "",
      vessel_or_flight: shipment.vessel_or_flight ?? "",
      etd: shipment.etd ?? "",
      eta: shipment.eta ?? "",
      notes: shipment.notes ?? "",
    });
  }

  const mut = useMutation({
    mutationFn: async () => {
      if (!form) return;
      const { error } = await supabase
        .from("shipments")
        .update({
          mode: form.mode,
          origin_warehouse: form.origin_warehouse,
          destination_warehouse: form.destination_warehouse,
          container_no: form.container_no || null,
          seal_no: form.seal_no || null, carrier: form.carrier || null, port_of_loading: form.port_of_loading || null, port_of_discharge: form.port_of_discharge || null,
          bol_no: form.bol_no || null,
          vessel_or_flight: form.vessel_or_flight || null,
          etd: form.etd || null,
          eta: form.eta || null,
          notes: form.notes || null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Shipment updated");
      onDone();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  if (!form) {
    return (
      <DialogContent className="max-w-xl">
        <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
      </DialogContent>
    );
  }

  return (
    <DialogContent className="max-w-xl">
      <DialogHeader>
        <DialogTitle>Edit shipment</DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="grid gap-3"
      >
        <div className="grid grid-cols-3 gap-3">
          <div className="grid gap-2">
            <Label>Mode</Label>
            <Select
              value={form.mode}
              onValueChange={(v) => setForm({ ...form, mode: v as typeof form.mode })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sea_lcl">Sea LCL</SelectItem>
                <SelectItem value="sea_fcl">Sea FCL</SelectItem>
                <SelectItem value="air">Air</SelectItem>
                <SelectItem value="intercity">Intercity</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Origin</Label>
            <Select
              value={form.origin_warehouse}
              onValueChange={(v) => setForm({ ...form, origin_warehouse: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {warehouses?.map((w) => (
                  <SelectItem key={w.code} value={w.code}>
                    {w.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Destination</Label>
            <Select
              value={form.destination_warehouse}
              onValueChange={(v) => setForm({ ...form, destination_warehouse: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {warehouses?.map((w) => (
                  <SelectItem key={w.code} value={w.code}>
                    {w.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label>Container / AWB</Label>
            <Input
              value={form.container_no}
              onChange={(e) => setForm({ ...form, container_no: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>BOL no.</Label>
            <Input
              value={form.bol_no}
              onChange={(e) => setForm({ ...form, bol_no: e.target.value })}
            />
          </div>
        </div>
        <div className="grid gap-2"><Label>Seal number</Label><Input value={form.seal_no} onChange={(e) => setForm({ ...form, seal_no: e.target.value })} /></div>
        <div className="grid gap-2">
          <Label>Vessel / Flight</Label>
          <Input
            value={form.vessel_or_flight}
            onChange={(e) => setForm({ ...form, vessel_or_flight: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label>ETD</Label>
            <Input
              type="date"
              value={form.etd}
              onChange={(e) => setForm({ ...form, etd: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>ETA</Label>
            <Input
              type="date"
              value={form.eta}
              onChange={(e) => setForm({ ...form, eta: e.target.value })}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">{(["carrier", "port_of_loading", "port_of_discharge"] as const).map((key) => <div key={key} className="grid gap-2"><Label>{key.replaceAll("_", " ")}</Label><Input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></div>)}</div>
        <DialogFooter>
          <Button
            type="submit"
            disabled={mut.isPending}
            className="bg-brand-orange hover:bg-brand-orange/90"
          >
            {mut.isPending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
