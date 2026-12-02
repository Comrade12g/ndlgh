CREATE OR REPLACE FUNCTION public.prepare_container_invoices(_shipment_id uuid) RETURNS SETOF uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pkg public.packages; inv uuid; src uuid; item uuid; price record; cust uuid;
BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 PERFORM 1 FROM public.shipments WHERE id=_shipment_id AND status<>'cancelled' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Shipment not available'; END IF;
 IF EXISTS (SELECT 1 FROM public.shipment_packages sp JOIN public.packages p ON p.id=sp.package_id WHERE sp.shipment_id=_shipment_id AND (p.customer_id IS NULL OR (SELECT count(*) FROM public.shipment_packages x WHERE x.package_id=p.id)>1)) THEN RAISE EXCEPTION 'Resolve unmatched customers or multiple container assignments first'; END IF;
 FOR cust IN SELECT DISTINCT p.customer_id FROM public.packages p JOIN public.shipment_packages sp ON sp.package_id=p.id WHERE sp.shipment_id=_shipment_id LOOP
  inv:=NULL;
  SELECT id INTO inv FROM public.invoices WHERE customer_id=cust AND shipment_id=_shipment_id AND status='draft' AND NOT is_consolidated AND billing_version=2 ORDER BY created_at LIMIT 1 FOR UPDATE;
  FOR pkg IN SELECT p.* FROM public.packages p JOIN public.shipment_packages sp ON sp.package_id=p.id WHERE sp.shipment_id=_shipment_id AND p.customer_id=cust LOOP
   IF EXISTS (SELECT 1 FROM public.invoice_items it JOIN public.invoices i ON i.id=it.invoice_id WHERE it.package_id=pkg.id AND NOT i.is_consolidated AND i.status NOT IN ('draft','void')) THEN CONTINUE; END IF;
   IF EXISTS (SELECT 1 FROM public.invoice_items it JOIN public.invoices i ON i.id=it.invoice_id WHERE it.package_id=pkg.id AND i.status='draft' AND NOT i.is_consolidated AND i.shipment_id IS NOT NULL AND i.shipment_id<>_shipment_id) THEN RAISE EXCEPTION 'A draft already bills this cargo in a different container'; END IF;
   IF inv IS NULL THEN INSERT INTO public.invoices(customer_id,shipment_id,currency,status,created_by,billing_version) VALUES(cust,_shipment_id,'USD','draft',auth.uid(),2) RETURNING id INTO inv; END IF;
   IF EXISTS (SELECT 1 FROM public.invoice_items WHERE invoice_id=inv AND package_id=pkg.id) THEN CONTINUE; END IF;
   item:=NULL; src:=NULL;
   SELECT it.id,it.invoice_id INTO item,src FROM public.invoice_items it JOIN public.invoices i ON i.id=it.invoice_id WHERE it.package_id=pkg.id AND i.status='draft' AND NOT i.is_consolidated ORDER BY it.created_at LIMIT 1 FOR UPDATE OF it,i;
   IF item IS NOT NULL THEN
    UPDATE public.invoice_items SET invoice_id=inv WHERE id=item;
    PERFORM public.recompute_invoice_totals(src);
    UPDATE public.invoices SET status='void' WHERE id=src AND NOT EXISTS(SELECT 1 FROM public.invoice_items WHERE invoice_id=src) AND amount_paid=0;
   ELSE
    SELECT * INTO price FROM public.price_package_line(pkg);
    INSERT INTO public.invoice_items(invoice_id,package_id,description,qty,unit,unit_price,amount) VALUES(inv,pkg.id,coalesce(nullif(pkg.external_tracking,''),pkg.tracking_code)||' — '||coalesce(pkg.description,'Freight'),price.qty,price.unit,price.unit_price,round(price.amount,2));
   END IF;
  END LOOP;
  IF inv IS NOT NULL THEN PERFORM public.recompute_invoice_totals(inv); RETURN NEXT inv; END IF;
 END LOOP;
END $$;