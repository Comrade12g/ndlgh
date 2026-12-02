ALTER TABLE public.shipments ADD COLUMN seal_no text;
ALTER TABLE public.invoices ADD COLUMN billing_version integer NOT NULL DEFAULT 1;
ALTER TABLE public.invoices ALTER COLUMN billing_version SET DEFAULT 2;
ALTER TABLE public.invoices ADD COLUMN billing_review_reason text;
UPDATE public.invoices i SET billing_review_reason = 'Legacy cargo assignment: review container and package lines before issuing or releasing' WHERE i.is_consolidated OR EXISTS (SELECT 1 FROM public.invoice_items it WHERE it.invoice_id=i.id AND it.package_id IS NOT NULL AND (i.shipment_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.shipment_packages sp WHERE sp.package_id=it.package_id AND sp.shipment_id=i.shipment_id) OR (SELECT count(*) FROM public.shipment_packages sp WHERE sp.package_id=it.package_id)>1));
CREATE TABLE public.cargo_releases (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid REFERENCES public.profiles(id), shipment_id uuid REFERENCES public.shipments(id), package_ids uuid[] NOT NULL, released_by uuid NOT NULL, released_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT ON public.cargo_releases TO authenticated;
GRANT ALL ON public.cargo_releases TO service_role;
ALTER TABLE public.cargo_releases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read releases" ON public.cargo_releases FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Customers read own releases" ON public.cargo_releases FOR SELECT TO authenticated USING (customer_id=auth.uid());
ALTER POLICY "Customers view own invoices" ON public.invoices TO authenticated USING (customer_id=auth.uid() AND status NOT IN ('draft','void') AND NOT is_consolidated);

CREATE OR REPLACE FUNCTION public.fn_autoinvoice_package() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.fn_reprice_package() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN RETURN NEW; END $$;

CREATE OR REPLACE FUNCTION public.prepare_container_invoices(_shipment_id uuid) RETURNS SETOF uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.packages; inv uuid; src uuid; item uuid; price record; cust uuid;
BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 PERFORM 1 FROM public.shipments WHERE id=_shipment_id AND status<>'cancelled' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Shipment not available'; END IF;
 IF EXISTS (SELECT 1 FROM public.shipment_packages sp JOIN public.packages p ON p.id=sp.package_id WHERE sp.shipment_id=_shipment_id AND (p.customer_id IS NULL OR (SELECT count(*) FROM public.shipment_packages x WHERE x.package_id=p.id)>1)) THEN RAISE EXCEPTION 'Resolve unmatched customers or multiple container assignments first'; END IF;
 FOR cust IN SELECT DISTINCT p.customer_id FROM public.packages p JOIN public.shipment_packages sp ON sp.package_id=p.id WHERE sp.shipment_id=_shipment_id LOOP
  inv:=NULL;
  SELECT id INTO inv FROM public.invoices WHERE customer_id=cust AND shipment_id=_shipment_id AND status='draft' AND NOT is_consolidated AND billing_version=2 ORDER BY created_at LIMIT 1 FOR UPDATE;
  FOR p IN SELECT p.* FROM public.packages p JOIN public.shipment_packages sp ON sp.package_id=p.id WHERE sp.shipment_id=_shipment_id AND p.customer_id=cust LOOP
   IF EXISTS (SELECT 1 FROM public.invoice_items it JOIN public.invoices i ON i.id=it.invoice_id WHERE it.package_id=p.id AND NOT i.is_consolidated AND i.status NOT IN ('draft','void')) THEN CONTINUE; END IF;
   IF EXISTS (SELECT 1 FROM public.invoice_items it JOIN public.invoices i ON i.id=it.invoice_id WHERE it.package_id=p.id AND i.status='draft' AND NOT i.is_consolidated AND i.shipment_id IS NOT NULL AND i.shipment_id<>_shipment_id) THEN RAISE EXCEPTION 'A draft already bills this cargo in a different container'; END IF;
   IF inv IS NULL THEN INSERT INTO public.invoices(customer_id,shipment_id,currency,status,created_by,billing_version) VALUES(cust,_shipment_id,'USD','draft',auth.uid(),2) RETURNING id INTO inv; END IF;
   IF EXISTS (SELECT 1 FROM public.invoice_items WHERE invoice_id=inv AND package_id=p.id) THEN CONTINUE; END IF;
   item:=NULL; src:=NULL;
   SELECT it.id,it.invoice_id INTO item,src FROM public.invoice_items it JOIN public.invoices i ON i.id=it.invoice_id WHERE it.package_id=p.id AND i.status='draft' AND NOT i.is_consolidated ORDER BY it.created_at LIMIT 1 FOR UPDATE OF it,i;
   IF item IS NOT NULL THEN
    UPDATE public.invoice_items SET invoice_id=inv WHERE id=item;
    PERFORM public.recompute_invoice_totals(src);
    UPDATE public.invoices SET status='void' WHERE id=src AND NOT EXISTS(SELECT 1 FROM public.invoice_items WHERE invoice_id=src) AND amount_paid=0;
   ELSE
    SELECT * INTO price FROM public.price_package_line(p);
    INSERT INTO public.invoice_items(invoice_id,package_id,description,qty,unit,unit_price,amount) VALUES(inv,p.id,coalesce(nullif(p.external_tracking,''),p.tracking_code)||' — '||coalesce(p.description,'Freight'),price.qty,price.unit,price.unit_price,round(price.amount,2));
   END IF;
  END LOOP;
  IF inv IS NOT NULL THEN PERFORM public.recompute_invoice_totals(inv); RETURN NEXT inv; END IF;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.prepare_container_invoices(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.prepare_container_invoices(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.fn_autoinvoice_package_manual(_package_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE s uuid; BEGIN IF auth.uid() IS NOT NULL AND NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF; SELECT shipment_id INTO s FROM public.shipment_packages WHERE package_id=_package_id; IF s IS NOT NULL THEN PERFORM public.prepare_container_invoices(s); END IF; END $$;
CREATE OR REPLACE FUNCTION public.fn_generate_consolidated_invoice(_shipment_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE i uuid; BEGIN SELECT x INTO i FROM public.prepare_container_invoices(_shipment_id) x LIMIT 1; RETURN i; END $$;
COMMENT ON FUNCTION public.fn_generate_consolidated_invoice(uuid) IS 'DEPRECATED: use prepare_container_invoices; no combined customer invoice is generated';
CREATE OR REPLACE FUNCTION public.fn_shipment_status_invoicing() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NEW.status<>OLD.status AND NEW.status IN ('departed','in_transit','arrived','clearing','cleared') THEN PERFORM public.prepare_container_invoices(NEW.id); END IF; RETURN NEW; END $$;

CREATE FUNCTION public.validate_container_invoice() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.status='sent' AND (TG_OP='INSERT' OR OLD.status='draft') THEN
  IF NEW.is_consolidated THEN RAISE EXCEPTION 'Combined customer invoices cannot be issued'; END IF;
  IF TG_OP='UPDATE' AND NOT EXISTS(SELECT 1 FROM public.invoice_items WHERE invoice_id=NEW.id) THEN RAISE EXCEPTION 'Add at least one invoice line'; END IF;
  IF EXISTS(SELECT 1 FROM public.invoice_items it WHERE it.invoice_id=NEW.id AND it.package_id IS NOT NULL AND (NEW.shipment_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.shipment_packages sp JOIN public.packages p ON p.id=sp.package_id WHERE sp.package_id=it.package_id AND sp.shipment_id=NEW.shipment_id AND p.customer_id=NEW.customer_id) OR (SELECT count(*) FROM public.shipment_packages sp WHERE sp.package_id=it.package_id)<>1)) THEN RAISE EXCEPTION 'Invoice cargo must belong to this customer and one container'; END IF;
  NEW.billing_review_reason:=NULL;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER trg_validate_container_invoice BEFORE INSERT OR UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.validate_container_invoice();
CREATE FUNCTION public.validate_container_item() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE i public.invoices; BEGIN
 SELECT * INTO i FROM public.invoices WHERE id=NEW.invoice_id FOR UPDATE;
 IF i.billing_version=2 AND NEW.package_id IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM public.shipment_packages sp JOIN public.packages p ON p.id=sp.package_id WHERE sp.package_id=NEW.package_id AND sp.shipment_id=i.shipment_id AND p.customer_id=i.customer_id) THEN RAISE EXCEPTION 'Cargo does not belong to this invoice container'; END IF;
  IF EXISTS(SELECT 1 FROM public.invoice_items it JOIN public.invoices x ON x.id=it.invoice_id WHERE it.package_id=NEW.package_id AND it.id<>NEW.id AND NOT x.is_consolidated AND x.status<>'void') THEN RAISE EXCEPTION 'Cargo is already invoiced'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER trg_validate_container_item BEFORE INSERT OR UPDATE ON public.invoice_items FOR EACH ROW EXECUTE FUNCTION public.validate_container_item();
CREATE FUNCTION public.guard_container_assignment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE pid uuid; sid uuid; BEGIN
 IF TG_OP='DELETE' THEN pid:=OLD.package_id; sid:=OLD.shipment_id; ELSE pid:=NEW.package_id; sid:=NEW.shipment_id; END IF;
 PERFORM 1 FROM public.packages WHERE id=pid FOR UPDATE;
 IF TG_OP<>'DELETE' AND EXISTS(SELECT 1 FROM public.shipment_packages WHERE package_id=pid AND shipment_id<>sid) THEN RAISE EXCEPTION 'Cargo already belongs to another container'; END IF;
 IF TG_OP='DELETE' AND EXISTS(SELECT 1 FROM public.invoice_items it JOIN public.invoices i ON i.id=it.invoice_id WHERE it.package_id=pid AND NOT i.is_consolidated AND i.status<>'void') THEN RAISE EXCEPTION 'Remove the draft invoice line or void the invoice before unloading cargo'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
CREATE TRIGGER trg_guard_container_assignment BEFORE INSERT OR UPDATE OR DELETE ON public.shipment_packages FOR EACH ROW EXECUTE FUNCTION public.guard_container_assignment();

CREATE FUNCTION public.record_invoice_payment(_invoice_id uuid,_amount numeric,_method public.payment_method,_reference text DEFAULT NULL,_notes text DEFAULT NULL,_request_id uuid DEFAULT gen_random_uuid()) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE i public.invoices; paid numeric; existing uuid; BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'sales_accountant')) THEN RAISE EXCEPTION 'Only accounting staff can record payments'; END IF;
 SELECT * INTO i FROM public.invoices WHERE id=_invoice_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found'; END IF;
 SELECT id INTO existing FROM public.payments WHERE id=_request_id AND invoice_id=_invoice_id;
 IF existing IS NOT NULL THEN RETURN existing; END IF;
 IF i.status IN ('draft','void') OR i.is_consolidated OR i.currency<>'USD' THEN RAISE EXCEPTION 'Select an issued USD customer invoice'; END IF;
 IF _amount IS NULL OR _amount<=0 OR _amount<>round(_amount,2) OR _amount>i.total-i.amount_paid THEN RAISE EXCEPTION 'Amount must be positive and no more than the invoice balance'; END IF;
 INSERT INTO public.payments(id,invoice_id,customer_id,amount,currency,method,reference,notes,received_by) VALUES(_request_id,i.id,i.customer_id,_amount,'USD',_method,_reference,_notes,auth.uid());
 INSERT INTO public.transactions(txn_type,direction,amount,currency,customer_id,invoice_id,payment_id,reference,notes,created_by) VALUES('customer_receipt','credit',_amount,'USD',i.customer_id,i.id,_request_id,_reference,_notes,auth.uid());
 paid:=i.amount_paid+_amount;
 UPDATE public.invoices SET amount_paid=paid,status=CASE WHEN paid>=total THEN 'paid'::public.invoice_status ELSE 'partial'::public.invoice_status END WHERE id=i.id;
 RETURN _request_id;
END $$;
REVOKE ALL ON FUNCTION public.record_invoice_payment(uuid,numeric,public.payment_method,text,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_invoice_payment(uuid,numeric,public.payment_method,text,text,uuid) TO authenticated;

CREATE FUNCTION public.guard_paid_cargo_release() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.status='delivered' AND OLD.status<>'delivered' THEN
  IF OLD.status NOT IN ('arrived_gh','ready_delivery') THEN RAISE EXCEPTION 'Cargo is not ready for collection'; END IF;
  IF (SELECT count(*) FROM public.shipment_packages WHERE package_id=NEW.id)<>1 OR NOT EXISTS(SELECT 1 FROM public.invoice_items it JOIN public.invoices i ON i.id=it.invoice_id JOIN public.shipment_packages sp ON sp.package_id=it.package_id AND sp.shipment_id=i.shipment_id WHERE it.package_id=NEW.id AND i.customer_id=NEW.customer_id AND NOT i.is_consolidated AND i.status='paid' AND i.amount_paid>=i.total) THEN RAISE EXCEPTION 'Cargo requires a paid invoice for its container; review legacy assignments if needed'; END IF;
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER trg_guard_paid_cargo_release BEFORE UPDATE OF status ON public.packages FOR EACH ROW EXECUTE FUNCTION public.guard_paid_cargo_release();
CREATE FUNCTION public.release_container_cargo(_customer_id uuid,_shipment_id uuid,_package_ids uuid[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE rid uuid; BEGIN
 IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 IF cardinality(_package_ids)=0 OR _package_ids IS NULL THEN RAISE EXCEPTION 'Select cargo to release'; END IF;
 PERFORM 1 FROM public.packages WHERE id=ANY(_package_ids) ORDER BY id FOR UPDATE;
 IF (SELECT count(*) FROM public.packages p JOIN public.shipment_packages sp ON sp.package_id=p.id WHERE p.id=ANY(_package_ids) AND p.customer_id=_customer_id AND sp.shipment_id=_shipment_id)<>cardinality(_package_ids) THEN RAISE EXCEPTION 'Select only this customer cargo in this container'; END IF;
 UPDATE public.packages SET status='delivered' WHERE id=ANY(_package_ids);
 INSERT INTO public.cargo_releases(customer_id,shipment_id,package_ids,released_by) VALUES(_customer_id,_shipment_id,_package_ids,auth.uid()) RETURNING id INTO rid;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.release_container_cargo(uuid,uuid,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.release_container_cargo(uuid,uuid,uuid[]) TO authenticated;