# Personal Intranet V31 — Longform Resources & Images

Built from the full V30 Enchanted Evergreen + Longform release.

## What's new
- Named, reorderable resources; open links in a new tab. Add, rename, edit URL, move earlier/later, remove.
- Multiple images, arranged as one large image, two side by side, or three thumbnails across with horizontal scrolling for more. Click a thumbnail for a full-size viewer with previous/next controls and an option to open the original image.
- Add a direct web image URL, choose one or multiple local images, or paste a screenshot into the composer, an expanded saved note, its popout, or the attachment area. Image captions are optional.
- The composer attachment area can collapse; saved notes and popouts show the resources and gallery below the thought. Archived Longform notes display their attachments read-only.
- Existing single image/link URLs appear as a gallery image and a generic named resource, without a destructive on-load migration. Valid HTTP(S) direct image and document URLs work immediately.
- Drafts retain attachment references and the original editing ID. Images uploaded to private storage are not converted to base64 or placed in the note JSON.
- Longform rich resource collections stay in Longform or can be archived. Moving a note with multiple/custom resources or private images to another page is blocked rather than silently losing attachments; existing legacy single URL pairs remain movable.

## Step 1: update the GitHub files
1. Download the usual JSON backup via the intranet Tools menu.
2. Close all intranet tabs/devices during the update.
3. Extract the full ZIP and replace the existing website files at their existing paths (including the assets folder). The SQL file is for the Supabase dashboard, not required by GitHub Pages.
4. Commit, wait for Pages to update, reopen and test one named link / direct image URL.

## Step 2: one-time private screenshot storage
Named links and direct image URLs do not require this step. Uploading/pasting a screenshot requires the private image bucket. This does not change the existing database_state table, its data, or the Safe Sync schema.

1. Open the SAME Supabase project used by the intranet.
2. In **Storage**, choose **New bucket**, name it exactly `pi-longform-images`.
   - **Public bucket must remain OFF** (private).
   - If the dashboard exposes the file size limit, set 6 MB (or at least 6 MB / 6 MiB as supported).
   - If it exposes allowed MIME types, use: image/png, image/jpeg, image/webp, image/gif, image/avif. The app also enforces those types and a 6 MiB limit.
3. In **SQL Editor**, create a new query. Open `SUPABASE-PRIVATE-IMAGE-POLICIES.sql` from this ZIP, copy the whole file and run it. The policies allow signed-in users to upload and read only files in their own auth-ID folder inside this bucket. The restrictive policy prevents broader existing policies from granting other users access to that bucket; policies for other buckets are unaffected.
4. Reopen Longform while signed in to cloud sync. Start a disposable note, paste a small screenshot, wait until it says added, save the thought, reload and check it. Try opening the same note on another signed-in device.
5. Add sensitive screenshots only after this private upload/read test succeeds.

The app uses the existing authenticated Supabase client and never generates permanent public image URLs. It stores each uploaded image's private object path in the synced note and downloads the image using the signed-in session. The bytes are not stored inside localStorage or the JSON backup. Your JSON backup keeps the references; recovering an uploaded image also requires the file itself to remain in the bucket. Removing an image from a note does not permanently delete the private file, protecting archived/backup references. Storage usage may accumulate; review the bucket separately if you want to clean it up. A direct image URL, in contrast, stays on its source website and must be a real image address that site allows to load. Clipboard paste support varies by mobile/browser; the local-file upload button provides a fallback.

Supabase docs: https://supabase.com/docs/guides/storage/buckets/fundamentals
Access controls: https://supabase.com/docs/guides/storage/security/access-control
Private downloads: https://supabase.com/docs/reference/javascript/storage-from-download

## Verification
- All JavaScript checked for syntax; active page local assets and loader order validated.
- Isolated attachment UI / data tests exercised named link entry, legacy conversion, multi-image gallery count, clipboard dispatch, upload success/failure, and metadata-only saves.
- Mocked Supabase client tests verified signed-in identity folder, upload MIME/size restrictions, unauthorized folder rejection, and private download behavior.
- Live browser rendering / real Supabase Storage could not be tested in the available workspace. No production account, bucket or policies were changed.
