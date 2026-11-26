DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['projects','team_members','tickets','ticket_groups','project_documents'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Allow all select on %1$s" ON public.%1$I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Allow all insert on %1$s" ON public.%1$I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Allow all update on %1$s" ON public.%1$I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Allow all delete on %1$s" ON public.%1$I', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('CREATE POLICY "Signed-in select %1$s" ON public.%1$I FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL)', t);
    EXECUTE format('CREATE POLICY "Signed-in insert %1$s" ON public.%1$I FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL)', t);
    EXECUTE format('CREATE POLICY "Signed-in update %1$s" ON public.%1$I FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL)', t);
    EXECUTE format('CREATE POLICY "Signed-in delete %1$s" ON public.%1$I FOR DELETE TO authenticated USING (auth.uid() IS NOT NULL)', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Public delete ticket-images" ON storage.objects;
DROP POLICY IF EXISTS "Public update ticket-images" ON storage.objects;
DROP POLICY IF EXISTS "Public insert ticket-images" ON storage.objects;
CREATE POLICY "Signed-in upload ticket-images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'ticket-images' AND owner = auth.uid());
CREATE POLICY "Owner update ticket-images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'ticket-images' AND owner = auth.uid()) WITH CHECK (bucket_id = 'ticket-images' AND owner = auth.uid());
CREATE POLICY "Owner delete ticket-images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'ticket-images' AND owner = auth.uid());