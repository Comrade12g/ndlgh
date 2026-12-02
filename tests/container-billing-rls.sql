-- Run through the database data tool; every fixture is rolled back.
BEGIN;
DO $$ DECLARE customer uuid; draft uuid; issued uuid; BEGIN
 SELECT p.id INTO customer FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role<>'customer') LIMIT 1;
 IF customer IS NULL THEN RAISE EXCEPTION 'No customer fixture'; END IF;
 INSERT INTO public.invoices(number,customer_id,currency,status) VALUES('QA-RLS-DRAFT',customer,'USD','draft') RETURNING id INTO draft;
 INSERT INTO public.invoices(number,customer_id,currency,status) VALUES('QA-RLS-ISSUED',customer,'USD','sent') RETURNING id INTO issued;
 PERFORM set_config('request.jwt.claim.sub',customer::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF EXISTS(SELECT 1 FROM public.invoices WHERE id=draft) THEN RAISE EXCEPTION 'Draft visible to customer'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.invoices WHERE id=issued) THEN RAISE EXCEPTION 'Issued invoice missing for customer'; END IF;
 EXECUTE 'RESET ROLE';
END $$;
ROLLBACK;