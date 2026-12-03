import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/sales-commission")({
  head: () => ({ meta: [{"title": "Sales commission | NDL Ops"}, {"name": "description", "content": "Review NDL referred customers and shipped cargo commissions."}, {"property": "og:title", "content": "Sales commission | NDL Ops"}, {"property": "og:description", "content": "Review NDL referred customers and shipped cargo commissions."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}] }),
  component: SalesCommissionPage,
});

type Row = {
  sales_id: string;
  sales_name: string | null;
  customer_id: string;
  customer_name: string | null;
  shipping_mark: string;
  joined_at: string;
  shipped_parcels: number;
  shipped_cbm: number;
  commission_usd: number;
};

function SalesCommissionPage() {
  const ctx = Route.useRouteContext();
  const isAdmin = (ctx.roles ?? []).includes("admin");
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["sales-commission"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_sales_commission", {});
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const totals = data.reduce(
    (a, r) => ({
      customers: a.customers + 1,
      parcels: a.parcels + r.shipped_parcels,
      cbm: a.cbm + Number(r.shipped_cbm),
      usd: a.usd + Number(r.commission_usd),
    }),
    { customers: 0, parcels: 0, cbm: 0, usd: 0 },
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{isAdmin ? "Sales commission" : "My customers & commission"}</h1>
        <p className="text-sm text-muted-foreground">
          Customers you register are credited to you. You earn $5 for every CBM (cubic meter) your customers ship from China.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card label="Customers" value={String(totals.customers)} />
        <Card label="Parcels shipped" value={String(totals.parcels)} />
        <Card label="CBM shipped" value={totals.cbm.toFixed(2)} />
        <Card label="Commission earned" value={`$${totals.usd.toFixed(2)}`} />
      </div>
      {error && <p className="text-sm text-destructive">Couldn't load your customers. Please refresh.</p>}
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              {isAdmin && <th className="p-2">Sales person</th>}
              <th className="p-2">Customer</th>
              <th className="p-2">Mark</th>
              <th className="p-2">Joined</th>
              <th className="p-2 text-right">Parcels shipped</th>
              <th className="p-2 text-right">CBM shipped</th>
              <th className="p-2 text-right">Commission</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td className="p-3" colSpan={7}>Loading…</td></tr>
            )}
            {!isLoading && data.length === 0 && (
              <tr><td className="p-3 text-muted-foreground" colSpan={7}>No customers yet. Customers you create from the CRM will appear here.</td></tr>
            )}
            {data.map((r) => (
              <tr key={r.customer_id} className="border-t">
                {isAdmin && <td className="p-2">{r.sales_name ?? "—"}</td>}
                <td className="p-2">{r.customer_name ?? "—"}</td>
                <td className="p-2 font-mono">{r.shipping_mark}</td>
                <td className="p-2">{new Date(r.joined_at).toLocaleDateString()}</td>
                <td className="p-2 text-right">{r.shipped_parcels}</td>
                <td className="p-2 text-right">{Number(r.shipped_cbm).toFixed(2)}</td>
                <td className="p-2 text-right font-semibold">${Number(r.commission_usd).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}
