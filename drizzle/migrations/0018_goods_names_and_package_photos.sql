CREATE TABLE public.goods_names (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_zh text NOT NULL,
  name_en text NOT NULL,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX goods_names_zh_unique ON public.goods_names (lower(btrim(name_zh)));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goods_names TO authenticated;
GRANT ALL ON public.goods_names TO service_role;
ALTER TABLE public.goods_names ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage goods names" ON public.goods_names
  FOR ALL TO authenticated
  USING ((select public.is_staff((select auth.uid()))))
  WITH CHECK ((select public.is_staff((select auth.uid()))));
CREATE TRIGGER goods_names_set_updated_at BEFORE UPDATE ON public.goods_names
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Staff read package photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'package-photos' AND (select public.is_staff((select auth.uid()))));
CREATE POLICY "Staff upload package photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'package-photos' AND (select public.is_staff((select auth.uid()))));
CREATE POLICY "Staff delete package photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'package-photos' AND (select public.is_staff((select auth.uid()))));