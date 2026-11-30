# Ishu Photo Gallery - setup guide

## Website features
- Public visitors can create an album, upload up to 20 images (8 MB each), set an album password, and share its QR/link.
- Visitors must enter their name and the album password to view; images are downloadable.
- Admin login is separate from album passwords. Admin can create/upload, rename albums, change any album password, delete albums, view visits/unlocks/download events and visitor names/time.
- Private Supabase Storage; public upload is authorized with a per-album upload token. Admin uses Supabase Auth.

## Setup
1. Create a Supabase project.
2. Supabase SQL Editor: run `supabase/schema.sql`.
3. Storage: create a **private** bucket named `gallery-private`.
4. Authentication: create your admin user (email/password). Copy the user UUID from Auth users and insert into `admins`: `insert into public.admins(user_id) values ('YOUR-USER-UUID');`
5. Edit `config.js` with your Supabase Project URL and anon key.
6. Deploy Edge Functions from `supabase/functions`: `create-album`, `album-access`, `track-event`, `manage-album`, `public-create-album`, `public-upload-photo`. For all functions, set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` secrets (Supabase normally provides URL/service role; verify anon key).
7. Deploy the project folder to Netlify (drag the folder or connect Git).
8. Admin panel: `/admin.html`.

**Important:** Public album creation is open. Upload controls are limited to 20 photos per album and 8 MB/photo, but this is not a CAPTCHA/rate-limit system. For a public production website, add CAPTCHA and rate limiting before sharing widely. Supabase setup and functions deployment are required; the ZIP alone is not a live backend.

## Privacy note
Visitor names are self-entered, not verified identities. Activity timestamps record visits/unlocks/download clicks. Download tracking records click events, not proof a file was saved.
