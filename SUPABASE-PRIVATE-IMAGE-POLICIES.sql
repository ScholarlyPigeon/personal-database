-- V31 Longform image access policies.
-- Before running: create a PRIVATE Storage bucket named pi-longform-images
-- in the same Supabase project as the existing intranet.
-- No existing note tables/rows are changed. This script is safe to rerun.
-- The restrictive policy additionally guards against broad preexisting
-- storage policies, without narrowing access to any OTHER bucket.
begin;

drop policy if exists "pi_v31_longform_private_owner_only" on storage.objects;
create policy "pi_v31_longform_private_owner_only"
on storage.objects as restrictive for all to public
using (
  bucket_id <> 'pi-longform-images'
  or (
    (select auth.uid()) is not null
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
)
with check (
  bucket_id <> 'pi-longform-images'
  or (
    (select auth.uid()) is not null
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
);

drop policy if exists "pi_v31_longform_read_own_images" on storage.objects;
create policy "pi_v31_longform_read_own_images"
on storage.objects for select to authenticated
using (
  bucket_id = 'pi-longform-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "pi_v31_longform_upload_own_images" on storage.objects;
create policy "pi_v31_longform_upload_own_images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'pi-longform-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

commit;
