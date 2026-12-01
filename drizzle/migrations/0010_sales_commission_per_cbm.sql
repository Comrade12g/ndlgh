CREATE OR REPLACE FUNCTION public.get_sales_commission(_sales_id uuid DEFAULT NULL)
RETURNS TABLE(sales_id uuid, sales_name text, customer_id uuid, customer_name text, shipping_mark text,
  joined_at timestamptz, shipped_parcels integer, shipped_cbm numeric, commission_usd numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.sales_id, sp.full_name, r.customer_id, cp.full_name, cp.shipping_mark, r.created_at,
    COUNT(p.id)::int, COALESCE(SUM(p.cbm),0), ROUND(COALESCE(SUM(p.cbm),0) * 5.0, 2)
  FROM sales_referrals r
  JOIN profiles cp ON cp.id = r.customer_id
  LEFT JOIN profiles sp ON sp.id = r.sales_id
  LEFT JOIN packages p ON p.customer_id = r.customer_id
    AND p.status IN ('loaded','in_transit','arrived_gh','ready_delivery','delivered')
  WHERE (public.has_role(auth.uid(),'admin') AND (_sales_id IS NULL OR r.sales_id = _sales_id))
     OR (NOT public.has_role(auth.uid(),'admin') AND r.sales_id = auth.uid())
  GROUP BY r.sales_id, sp.full_name, r.customer_id, cp.full_name, cp.shipping_mark, r.created_at
  ORDER BY r.created_at DESC
$$;