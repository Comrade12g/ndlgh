import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Converts a cedi amount to the USD credited on the invoice, rounded to cents. */
export function ghsToUsd(ghs: number, rate: number): number {
  if (!(rate > 0)) throw new Error("Enter a valid exchange rate");
  return Math.round((ghs / rate) * 100) / 100;
}
export function usdToGhs(usd: number, rate: number): number {
  return Math.round(usd * rate * 100) / 100;
}

/** Latest USD→GHS rate from Treasury (newest effective date wins). */
export function useUsdGhsRate() {
  return useQuery({
    queryKey: ["fx-rate", "USD"],
    queryFn: async () => {
      const { data, error } = await supabase.from("fx_rates").select("rate_to_ghs, effective_date")
        .eq("currency", "USD").order("effective_date", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data ? { rate: Number(data.rate_to_ghs), date: data.effective_date } : null;
    },
  });
}
