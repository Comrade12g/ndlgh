CREATE OR REPLACE FUNCTION public.fn_autoinvoice_package()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_invoice_id uuid; v_price record; v_desc text;
BEGIN
  IF NEW.customer_id IS NULL THEN RETURN NEW; END IF;
  SELECT id INTO v_invoice_id FROM public.invoices
   WHERE customer_id = NEW.customer_id AND status = 'draft'
     AND shipment_id IS NULL AND is_consolidated = false
   ORDER BY created_at DESC LIMIT 1;
  IF v_invoice_id IS NULL THEN
    INSERT INTO public.invoices (customer_id, currency, status, created_by)
    VALUES (NEW.customer_id, 'USD', 'draft', NEW.received_by)
    RETURNING id INTO v_invoice_id;
  END IF;
  SELECT * INTO v_price FROM public.price_package_line(NEW);
  v_desc := COALESCE(NULLIF(NEW.description,''), 'Freight') || ' — ' || COALESCE(NULLIF(NEW.external_tracking,''), NEW.tracking_code);
  INSERT INTO public.invoice_items (invoice_id, package_id, description, qty, unit, unit_price, amount)
  VALUES (v_invoice_id, NEW.id, v_desc, v_price.qty, v_price.unit, v_price.unit_price, v_price.amount);
  PERFORM public.recompute_invoice_totals(v_invoice_id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_autoinvoice_package_manual(_package_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
    VALUES (v_pkg.customer_id, 'USD', 'draft') RETURNING id INTO v_invoice_id;
  END IF;
  SELECT * INTO v_price FROM public.price_package_line(v_pkg);
  v_desc := COALESCE(NULLIF(v_pkg.description,''), 'Freight') || ' — ' || COALESCE(NULLIF(v_pkg.external_tracking,''), v_pkg.tracking_code);
  INSERT INTO public.invoice_items (invoice_id, package_id, description, qty, unit, unit_price, amount)
  VALUES (v_invoice_id, v_pkg.id, v_desc, v_price.qty, v_price.unit, v_price.unit_price, v_price.amount);
  PERFORM public.recompute_invoice_totals(v_invoice_id);
END;
$$;

ALTER TABLE public.invoices ALTER COLUMN currency SET DEFAULT 'USD';

CREATE OR REPLACE FUNCTION public.fn_invoice_usd_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.currency IS DISTINCT FROM 'USD' THEN
    RAISE EXCEPTION 'Invoices must be in USD';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invoice_usd_only ON public.invoices;
CREATE TRIGGER trg_invoice_usd_only BEFORE INSERT OR UPDATE OF currency ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.fn_invoice_usd_only();