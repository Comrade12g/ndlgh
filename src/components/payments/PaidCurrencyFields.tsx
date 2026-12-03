import { useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ghsToUsd, usdToGhs, useUsdGhsRate } from "@/lib/fx";

export type PaidCurrency = "USD" | "GHS";

/** Lets staff take USD or cedis; the invoice is always credited in USD at the day's rate. */
export function PaidCurrencyFields({ currency, onCurrency, rate, onRate, amount }: {
  currency: PaidCurrency; onCurrency: (c: PaidCurrency) => void; rate: string; onRate: (r: string) => void; amount: string;
}) {
  const { data: latest } = useUsdGhsRate();
  useEffect(() => { if (!rate && latest) onRate(String(latest.rate)); }, [latest, rate, onRate]);
  const r = Number(rate); const a = Number(amount);
  const hint = r > 0 && a > 0
    ? currency === "GHS" ? `Credits USD ${ghsToUsd(a, r).toFixed(2)} to the invoice` : `≈ GHS ${usdToGhs(a, r).toFixed(2)}`
    : null;
  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-2 gap-2">
        <div className="grid gap-1">
          <Label className="text-xs">Paid in</Label>
          <Select value={currency} onValueChange={(v) => onCurrency(v as PaidCurrency)}>
            <SelectTrigger aria-label="Paid in"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="GHS">Cedis (GHS)</SelectItem></SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <Label className="text-xs">Today's rate (1 USD = GHS)</Label>
          <Input type="number" step="0.0001" min="0" value={rate} onChange={(e) => onRate(e.target.value)} aria-label="Exchange rate" />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {latest ? `Treasury rate ${latest.rate} set ${latest.date}.` : "No Treasury rate set yet — enter today's rate."} {hint}
      </p>
    </div>
  );
}
