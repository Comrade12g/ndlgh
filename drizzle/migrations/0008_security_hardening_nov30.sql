CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT (
    _user_id = auth.uid()
    OR auth.uid() IS NULL AND coalesce(auth.role(),'') IN ('service_role','')
    OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  ) AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT (
    _user_id = auth.uid()
    OR auth.uid() IS NULL AND coalesce(auth.role(),'') IN ('service_role','')
    OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  ) AND EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id
      AND role IN ('admin','ops_warehouse','sales_accountant','sales','accountant','customer_service','sourcing_agent','driver'));
$$;

CREATE OR REPLACE FUNCTION public.fn_generate_consolidated_invoice(_shipment_id uuid)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_invoice_id uuid; v_pkg public.packages; v_price record; v_desc text; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = v_uid
      AND role IN ('admin','accountant','sales_accountant','sales','ops_warehouse','customer_service')) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  SELECT id INTO v_invoice_id FROM public.invoices
   WHERE shipment_id = _shipment_id AND is_consolidated = true LIMIT 1;
  IF v_invoice_id IS NULL THEN
    INSERT INTO public.invoices (shipment_id, currency, status, is_consolidated, customer_id)
    VALUES (_shipment_id, 'USD', 'draft', true, NULL) RETURNING id INTO v_invoice_id;
  ELSE
    DELETE FROM public.invoice_items WHERE invoice_id = v_invoice_id;
  END IF;
  FOR v_pkg IN SELECT p.* FROM public.packages p
    JOIN public.shipment_packages sp ON sp.package_id = p.id WHERE sp.shipment_id = _shipment_id
  LOOP
    SELECT * INTO v_price FROM public.price_package_line(v_pkg);
    v_desc := COALESCE(v_pkg.shipping_mark,'unmatched') || ' · '
           || COALESCE(NULLIF(v_pkg.description,''),'Freight') || ' — ' || v_pkg.tracking_code;
    INSERT INTO public.invoice_items (invoice_id, package_id, description, qty, unit, unit_price, amount)
    VALUES (v_invoice_id, v_pkg.id, v_desc, v_price.qty, v_price.unit, v_price.unit_price, v_price.amount);
  END LOOP;
  PERFORM public.recompute_invoice_totals(v_invoice_id);
  RETURN v_invoice_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_autoinvoice_package_manual(_package_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_pkg public.packages; v_invoice_id uuid; v_price record; v_desc text; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = v_uid
      AND role IN ('admin','ops_warehouse','sales_accountant','sales','accountant','customer_service','sourcing_agent','driver')) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  SELECT * INTO v_pkg FROM public.packages WHERE id = _package_id;
  IF v_pkg.customer_id IS NULL THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.invoice_items WHERE package_id = _package_id) THEN RETURN; END IF;
  SELECT id INTO v_invoice_id FROM public.invoices
   WHERE customer_id = v_pkg.customer_id AND status = 'draft'
     AND shipment_id IS NULL AND is_consolidated = false
   ORDER BY created_at DESC LIMIT 1;
  IF v_invoice_id IS NULL THEN
    INSERT INTO public.invoices (customer_id, currency, status)
    VALUES (v_pkg.customer_id, 'GHS', 'draft') RETURNING id INTO v_invoice_id;
  END IF;
  SELECT * INTO v_price FROM public.price_package_line(v_pkg);
  v_desc := COALESCE(NULLIF(v_pkg.description,''), 'Freight') || ' — ' || v_pkg.tracking_code;
  INSERT INTO public.invoice_items (invoice_id, package_id, description, qty, unit, unit_price, amount)
  VALUES (v_invoice_id, v_pkg.id, v_desc, v_price.qty, v_price.unit, v_price.unit_price, v_price.amount);
  PERFORM public.recompute_invoice_totals(v_invoice_id);
END;
$function$;

-- No self-dealing on ledger / invoices
CREATE OR REPLACE FUNCTION public.fn_block_self_ledger()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NEW.agent_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot record margin entries for yourself';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_block_self_ledger BEFORE INSERT OR UPDATE ON public.agent_margin_ledger
  FOR EACH ROW EXECUTE FUNCTION public.fn_block_self_ledger();

CREATE OR REPLACE FUNCTION public.fn_block_self_invoice()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (NEW.customer_id = auth.uid()
     OR (TG_OP = 'UPDATE' AND OLD.customer_id = auth.uid())) THEN
    RAISE EXCEPTION 'You cannot change an invoice billed to your own account';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_block_self_invoice BEFORE INSERT OR UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.fn_block_self_invoice();

DROP POLICY IF EXISTS "Agents view own margin ledger" ON public.agent_margin_ledger;
CREATE POLICY "Agents view own margin ledger" ON public.agent_margin_ledger FOR SELECT TO authenticated
USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'sales_accountant') OR has_role(auth.uid(),'accountant')
  OR (agent_id = auth.uid() AND has_role(auth.uid(),'sourcing_agent')));

-- must_change_password can only be changed by the server
CREATE OR REPLACE FUNCTION public.fn_protect_must_change_password()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.must_change_password := OLD.must_change_password;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_protect_must_change_password BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.fn_protect_must_change_password();

-- One-time reset codes (server only)
CREATE TABLE public.password_reset_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.password_reset_codes TO service_role;
ALTER TABLE public.password_reset_codes ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON public.password_reset_codes (user_id, created_at DESC);