import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { OrderInvoice, StockParcel } from "@/lib/stock";

const PAGE = 1000;

async function fetchParcels(): Promise<StockParcel[]> {
  const out: StockParcel[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from("packages")
      .select(
        "id, shipping_mark, customer_id, warehouse_code, received_at, external_tracking, description, pieces, weight_kg, cbm, status, photos_urls, profiles(full_name), shipment_packages(shipment_id, shipments(code, container_no))",
      )
      .order("id")
      .range(offset, offset + PAGE - 1);
    if (error) throw error;
    for (const p of data ?? []) {
      const link = p.shipment_packages[0];
      out.push({
        id: p.id,
        mark: p.shipping_mark,
        customerId: p.customer_id,
        customerName: p.profiles?.full_name ?? null,
        warehouse: p.warehouse_code,
        receivedAt: p.received_at,
        tracking: p.external_tracking,
        description: p.description,
        pieces: Number(p.pieces ?? 0),
        kgs: Number(p.weight_kg ?? 0),
        cbm: Number(p.cbm ?? 0),
        status: p.status,
        photos: p.photos_urls ?? [],
        shipmentId: link?.shipment_id ?? null,
        shipmentCode: link?.shipments?.code ?? null,
        containerNo: link?.shipments?.container_no ?? null,
      });
    }
    if ((data?.length ?? 0) < PAGE) break;
  }
  return out;
}

export function useStockParcels() {
  return useQuery({ queryKey: ["stock-parcels"], queryFn: fetchParcels, refetchInterval: 60_000 });
}

export function useOrderInvoices() {
  return useQuery({
    queryKey: ["stock-order-invoices"],
    queryFn: async () => {
      const out: OrderInvoice[] = [];
      for (let offset = 0; ; offset += PAGE) {
        const { data, error } = await supabase
          .from("invoices")
          .select("customer_id, shipment_id, total, amount_paid, status")
          .eq("is_consolidated", false)
          .neq("status", "void")
          .not("shipment_id", "is", null)
          .order("id")
          .range(offset, offset + PAGE - 1);
        if (error) throw error;
        out.push(...(data ?? []));
        if ((data?.length ?? 0) < PAGE) break;
      }
      return out;
    },
  });
}

export function useGoodsNames() {
  return useQuery({
    queryKey: ["goods-names"],
    queryFn: async () => {
      const { data, error } = await supabase.from("goods_names").select("id, name_zh, name_en, updated_at").order("name_en").limit(1000);
      if (error) throw error;
      return data ?? [];
    },
  });
}
