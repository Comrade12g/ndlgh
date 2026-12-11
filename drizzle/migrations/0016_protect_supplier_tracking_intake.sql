CREATE FUNCTION public.supplier_tracking_tokens(_value text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
 SELECT coalesce(array_agg(DISTINCT token ORDER BY token), ARRAY[]::text[]) FROM (
 SELECT lower(regexp_replace(part, '[[:space:]"]', '', 'g')) token
 FROM regexp_split_to_table(replace(coalesce(_value,''),chr(92),','), E'[,;/\n\r]+') part
 ) normalized WHERE token<>'';
$fn$;
CREATE TABLE public.supplier_tracking_registry (
 token text PRIMARY KEY,
 package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE
);
CREATE INDEX supplier_tracking_registry_package_idx ON public.supplier_tracking_registry(package_id);
GRANT ALL ON public.supplier_tracking_registry TO service_role;
REVOKE ALL ON public.supplier_tracking_registry FROM anon, authenticated;
ALTER TABLE public.supplier_tracking_registry ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.supplier_tracking_registry IS 'Private atomic supplier tracking reservations. Historical overlapping cargo is retained; no new duplicate is accepted.';
INSERT INTO public.supplier_tracking_registry(token,package_id)
 SELECT DISTINCT ON (token) token,p.id FROM public.packages p
 CROSS JOIN LATERAL unnest(public.supplier_tracking_tokens(p.external_tracking)) token
 ORDER BY token,p.created_at,p.id;
CREATE FUNCTION public.guard_supplier_tracking_intake() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $fn$
DECLARE old_tokens text[]; new_tokens text[]; t text; owner_id uuid;
BEGIN
 IF TG_OP='UPDATE' THEN
   old_tokens:=public.supplier_tracking_tokens(OLD.external_tracking);
   new_tokens:=public.supplier_tracking_tokens(NEW.external_tracking);
   IF old_tokens=new_tokens THEN RETURN NEW; END IF;
 ELSIF TG_OP='DELETE' THEN
   old_tokens:=public.supplier_tracking_tokens(OLD.external_tracking);
 END IF;
 IF TG_OP IN ('UPDATE','DELETE') THEN
   DELETE FROM public.supplier_tracking_registry WHERE package_id=OLD.id;
   INSERT INTO public.supplier_tracking_registry(token,package_id)
     SELECT DISTINCT ON (token) token,p.id FROM public.packages p
     CROSS JOIN LATERAL unnest(public.supplier_tracking_tokens(p.external_tracking)) token
     WHERE token=ANY(old_tokens) AND p.id<>OLD.id
     ORDER BY token,p.created_at,p.id
     ON CONFLICT (token) DO NOTHING;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 new_tokens:=public.supplier_tracking_tokens(NEW.external_tracking);
 FOREACH t IN ARRAY new_tokens LOOP
   owner_id:=NULL;
   INSERT INTO public.supplier_tracking_registry AS registry(token,package_id) VALUES(t,NEW.id)
     ON CONFLICT (token) DO UPDATE SET package_id=excluded.package_id
     WHERE registry.package_id=excluded.package_id
     RETURNING package_id INTO owner_id;
   IF owner_id IS NULL THEN
     RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='This supplier tracking number is already received. Open the existing package instead.', CONSTRAINT='supplier_tracking_registry_pkey';
   END IF;
 END LOOP;
 RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.guard_supplier_tracking_intake() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_supplier_tracking_intake AFTER INSERT OR UPDATE OF external_tracking OR DELETE ON public.packages FOR EACH ROW EXECUTE FUNCTION public.guard_supplier_tracking_intake();
DO $tests$
DECLARE v text; before_count bigint; after_count bigint;
BEGIN
 IF public.supplier_tracking_tokens(E' SF0203782210032 / sf0203782210032; YT9\\ABC(2)\n" ZTO1 "') <> ARRAY['abc(2)','sf0203782210032','yt9','zto1'] THEN RAISE EXCEPTION 'Tracking normalization test failed'; END IF;
 SELECT count(*) INTO before_count FROM public.packages;
 FOREACH v IN ARRAY ARRAY['sf0203782210032',' SF0203782210032 ','UNUSED-REGRESSION-TRACKING / SF0203782210032','73740565493903','STL130009867137'] LOOP
   BEGIN
     INSERT INTO public.packages(external_tracking) VALUES(v);
     RAISE EXCEPTION 'Duplicate tracking was accepted';
   EXCEPTION WHEN unique_violation THEN
     IF SQLERRM <> 'This supplier tracking number is already received. Open the existing package instead.' THEN RAISE; END IF;
   END;
 END LOOP;
 SELECT count(*) INTO after_count FROM public.packages;
 IF before_count<>after_count OR EXISTS(SELECT 1 FROM public.supplier_tracking_registry WHERE token='unused-regression-tracking') THEN RAISE EXCEPTION 'Duplicate test saved data'; END IF;
END;
$tests$;