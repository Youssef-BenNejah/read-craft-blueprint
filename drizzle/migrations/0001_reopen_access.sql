DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['projects','team_members','tickets','ticket_groups','project_documents'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Signed-in select %1$s" ON public.%1$I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Signed-in insert %1$s" ON public.%1$I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Signed-in update %1$s" ON public.%1$I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Signed-in delete %1$s" ON public.%1$I', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated', t);
    EXECUTE format('CREATE POLICY "Allow all select on %1$s" ON public.%1$I FOR SELECT TO anon, authenticated USING (true)', t);
    EXECUTE format('CREATE POLICY "Allow all insert on %1$s" ON public.%1$I FOR INSERT TO anon, authenticated WITH CHECK (true)', t);
    EXECUTE format('CREATE POLICY "Allow all update on %1$s" ON public.%1$I FOR UPDATE TO anon, authenticated USING (true)', t);
    EXECUTE format('CREATE POLICY "Allow all delete on %1$s" ON public.%1$I FOR DELETE TO anon, authenticated USING (true)', t);
  END LOOP;
END $$;
DROP POLICY IF EXISTS "Signed-in upload ticket-images" ON storage.objects;
DROP POLICY IF EXISTS "Owner update ticket-images" ON storage.objects;
DROP POLICY IF EXISTS "Owner delete ticket-images" ON storage.objects;
CREATE POLICY "Public insert ticket-images" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'ticket-images');
CREATE POLICY "Public update ticket-images" ON storage.objects FOR UPDATE TO anon, authenticated USING (bucket_id = 'ticket-images');
CREATE POLICY "Public delete ticket-images" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id = 'ticket-images');