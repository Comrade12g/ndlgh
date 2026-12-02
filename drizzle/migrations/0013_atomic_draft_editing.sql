CREATE FUNCTION public.save_invoice_draft(_invoice_id uuid,_lines jsonb,_shipment_id uuid DEFAULT NULL,_due_date date DEFAULT NULL,_notes text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE inv public.invoices; r jsonb; lid uuid; pid uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'sales_accountant')) THEN RAISE EXCEPTION 'Only accounting staff can edit drafts'; END IF;
 SELECT * INTO inv FROM public.invoices WHERE id=_invoice_id FOR UPDATE;
 IF NOT FOUND OR inv.status<>'draft' OR inv.amount_paid<>0 OR inv.is_consolidated THEN RAISE EXCEPTION 'Select an unpaid customer draft'; END IF;
 IF jsonb_typeof(_lines)<>'array' OR jsonb_array_length(_lines)=0 THEN RAISE EXCEPTION 'Add at least one line'; END IF;
 UPDATE public.invoices SET shipment_id=_shipment_id,due_date=_due_date,notes=_notes WHERE id=_invoice_id;
 DELETE FROM public.invoice_items WHERE invoice_id=_invoice_id AND id NOT IN (SELECT (x->>'id')::uuid FROM jsonb_array_elements(_lines) x WHERE nullif(x->>'id','') IS NOT NULL);
 FOR r IN SELECT * FROM jsonb_array_elements(_lines) LOOP
  IF nullif(trim(r->>'description'),'') IS NULL OR (r->>'qty')::numeric<0 OR (r->>'unit_price')::numeric<0 OR r->>'qty' IS NULL OR r->>'unit_price' IS NULL THEN RAISE EXCEPTION 'Enter description, nonnegative quantity and rate'; END IF;
  lid:=nullif(r->>'id','')::uuid; pid:=NULL;
  IF lid IS NOT NULL THEN
   SELECT package_id INTO pid FROM public.invoice_items WHERE id=lid AND invoice_id=_invoice_id;
   IF NOT FOUND THEN RAISE EXCEPTION 'Draft changed; reload and try again'; END IF;
  END IF;
  IF pid IS NOT NULL AND (SELECT count(*) FROM public.shipment_packages sp JOIN public.packages p ON p.id=sp.package_id WHERE sp.package_id=pid AND sp.shipment_id=_shipment_id AND p.customer_id=inv.customer_id)<>1 THEN RAISE EXCEPTION 'Cargo line belongs to a different container'; END IF;
  IF lid IS NULL THEN INSERT INTO public.invoice_items(invoice_id,description,qty,unit_price,amount) VALUES(_invoice_id,r->>'description',(r->>'qty')::numeric,(r->>'unit_price')::numeric,round((r->>'qty')::numeric*(r->>'unit_price')::numeric,2));
  ELSE UPDATE public.invoice_items SET description=r->>'description',qty=(r->>'qty')::numeric,unit_price=(r->>'unit_price')::numeric,amount=round((r->>'qty')::numeric*(r->>'unit_price')::numeric,2) WHERE id=lid; END IF;
 END LOOP;
 PERFORM public.recompute_invoice_totals(_invoice_id);
END $$;
REVOKE ALL ON FUNCTION public.save_invoice_draft(uuid,jsonb,uuid,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_invoice_draft(uuid,jsonb,uuid,date,text) TO authenticated;
CREATE FUNCTION public.create_manual_invoice_draft(_customer_id uuid,_lines jsonb,_shipment_id uuid DEFAULT NULL,_due_date date DEFAULT NULL,_notes text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE inv uuid; BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'sales_accountant')) THEN RAISE EXCEPTION 'Only accounting staff can create invoices'; END IF;
 INSERT INTO public.invoices(customer_id,shipment_id,currency,status,created_by) VALUES(_customer_id,_shipment_id,'USD','draft',auth.uid()) RETURNING id INTO inv;
 PERFORM public.save_invoice_draft(inv,_lines,_shipment_id,_due_date,_notes);
 RETURN inv;
END $$;
REVOKE ALL ON FUNCTION public.create_manual_invoice_draft(uuid,jsonb,uuid,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_manual_invoice_draft(uuid,jsonb,uuid,date,text) TO authenticated;