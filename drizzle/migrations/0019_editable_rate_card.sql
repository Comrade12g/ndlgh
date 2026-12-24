CREATE TABLE public.rate_card (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section text NOT NULL,
  name text NOT NULL,
  description text,
  unit text NOT NULL DEFAULT 'CBM' CHECK (unit IN ('CBM','TON','UNIT')),
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.rate_card TO authenticated;
GRANT ALL ON public.rate_card TO service_role;
ALTER TABLE public.rate_card ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff view rate card" ON public.rate_card FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Accounting add rate card lines" ON public.rate_card FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'sales_accountant'));
CREATE POLICY "Accounting edit rate card lines" ON public.rate_card FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'sales_accountant'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'sales_accountant'));
CREATE TRIGGER trg_rate_card_updated BEFORE UPDATE ON public.rate_card FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.rate_card (section, name, description, unit, price, sort_order) VALUES
  ('Standard cargo','All goods','Less than 0.5 CBM','CBM',285,10),
  ('Standard cargo','General goods','0.5 CBM and above','CBM',235,20),
  ('Special cargo','Sensitive goods','Liquids, powders, magnetic or battery-powered items, branded goods, electrical appliances','CBM',265,30),
  ('Special cargo','Mixed items / express goods','Small express parcels or shipments of mixed goods','CBM',265,40),
  ('Special cargo','Dangerous goods','Starting from $285','CBM',285,50),
  ('Special cargo','Large goods','One box over 0.5 CBM','CBM',285,60),
  ('Heavy goods','Heavy goods','1 CBM weighing 500 KG or more','CBM',265,70),
  ('Heavy goods','Very heavy goods','1 CBM weighing 1,000 KG or more','TON',285,80),
  ('Other items','Shoes',NULL,'CBM',250,90),
  ('Other items','Shoes (branded)',NULL,'CBM',280,100),
  ('Other items','Perfume',NULL,'CBM',310,110),
  ('Other items','Paint',NULL,'CBM',350,120),
  ('Other items','Battery',NULL,'CBM',460,130),
  ('Other items','Mobile phones',NULL,'UNIT',18,140),
  ('Other items','Tablets',NULL,'UNIT',20,150),
  ('Other items','Computers',NULL,'UNIT',25,160);

ALTER TABLE public.packages
  ADD COLUMN rate_unit text CHECK (rate_unit IN ('CBM','TON','UNIT')),
  ADD COLUMN rate_category text;
COMMENT ON COLUMN public.packages.rate_per_cbm IS 'Rate in USD chosen at receiving. Charged per rate_unit (CBM when rate_unit is null).';

CREATE OR REPLACE FUNCTION public.price_package_line(_pkg packages)
 RETURNS TABLE(unit_price numeric, amount numeric, unit text, qty numeric)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  r_kg numeric; r_cbm numeric; amt_kg numeric := 0; amt_cbm numeric := 0; q numeric;
BEGIN
  IF _pkg.air_category IS NOT NULL THEN
    IF _pkg.warehouse_code = 'BCL' THEN
      r_kg := CASE WHEN _pkg.air_category = 'special' THEN 35 ELSE 30 END;
    ELSE
      r_kg := CASE WHEN _pkg.air_category = 'special' THEN 25 ELSE 20 END;
    END IF;
    RETURN QUERY SELECT r_kg, round(r_kg * COALESCE(_pkg.weight_kg,0), 2)::numeric, 'KG'::text, COALESCE(_pkg.weight_kg,0)::numeric;
    RETURN;
  END IF;
  IF _pkg.rate_per_cbm IS NOT NULL THEN
    IF _pkg.rate_unit = 'UNIT' THEN
      q := COALESCE(_pkg.pieces,0);
      RETURN QUERY SELECT _pkg.rate_per_cbm::numeric, round(_pkg.rate_per_cbm * q, 2)::numeric, 'UNIT'::text, q;
      RETURN;
    ELSIF _pkg.rate_unit = 'TON' THEN
      q := round(COALESCE(_pkg.weight_kg,0) / 1000, 3);
      RETURN QUERY SELECT _pkg.rate_per_cbm::numeric, round(_pkg.rate_per_cbm * q, 2)::numeric, 'TON'::text, q;
      RETURN;
    END IF;
    RETURN QUERY SELECT _pkg.rate_per_cbm::numeric, round(_pkg.rate_per_cbm * COALESCE(_pkg.cbm,0), 2)::numeric, 'CBM'::text, COALESCE(_pkg.cbm,0)::numeric;
    RETURN;
  END IF;
  SELECT r.price INTO r_kg FROM public.rates r
   WHERE r.active AND r.unit='KG' AND (r.origin_code=_pkg.warehouse_code OR r.origin_code IS NULL)
   ORDER BY (r.origin_code=_pkg.warehouse_code) DESC, r.effective_from DESC LIMIT 1;
  SELECT r.price INTO r_cbm FROM public.rates r
   WHERE r.active AND r.unit='CBM' AND (r.origin_code=_pkg.warehouse_code OR r.origin_code IS NULL)
   ORDER BY (r.origin_code=_pkg.warehouse_code) DESC, r.effective_from DESC LIMIT 1;
  amt_kg := COALESCE(r_kg,0)*COALESCE(_pkg.weight_kg,0);
  amt_cbm := COALESCE(r_cbm,0)*COALESCE(_pkg.cbm,0);
  IF amt_cbm > amt_kg THEN
    RETURN QUERY SELECT COALESCE(r_cbm,0)::numeric, amt_cbm::numeric, 'CBM'::text, COALESCE(_pkg.cbm,0)::numeric;
  ELSE
    RETURN QUERY SELECT COALESCE(r_kg,0)::numeric, amt_kg::numeric, 'KG'::text, COALESCE(_pkg.weight_kg,0)::numeric;
  END IF;
END;
$function$;