CREATE TABLE public.sales_referrals (
  customer_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  sales_id uuid NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_referrals TO authenticated;
GRANT ALL ON public.sales_referrals TO service_role;
ALTER TABLE public.sales_referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Sales see own referrals" ON public.sales_referrals FOR SELECT TO authenticated
  USING (sales_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage referrals" ON public.sales_referrals FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX sales_referrals_sales_idx ON public.sales_referrals(sales_id);

CREATE OR REPLACE FUNCTION public.get_sales_commission(_sales_id uuid DEFAULT NULL)
RETURNS TABLE(sales_id uuid, sales_name text, customer_id uuid, customer_name text, shipping_mark text,
  joined_at timestamptz, shipped_parcels integer, shipped_cbm numeric, commission_usd numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.sales_id, sp.full_name, r.customer_id, cp.full_name, cp.shipping_mark, r.created_at,
    COUNT(p.id)::int, COALESCE(SUM(p.cbm),0), COUNT(p.id) * 5.0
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
REVOKE ALL ON FUNCTION public.get_sales_commission(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_sales_commission(uuid) TO authenticated;