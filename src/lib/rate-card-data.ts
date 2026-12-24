import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { RateCardLine, RateUnit } from "@/lib/rate-card";

export function useRateCard() {
  return useQuery({
    queryKey: ["rate-card"],
    queryFn: async (): Promise<RateCardLine[]> => {
      const { data, error } = await supabase
        .from("rate_card")
        .select("id, section, name, description, unit, price, sort_order, active")
        .order("sort_order")
        .order("id");
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, unit: r.unit as RateUnit, price: Number(r.price) }));
    },
    staleTime: 60_000,
  });
}
