# Learnotech Solutions website

The public pages are static HTML, CSS, and JavaScript. On Vercel, the Admin and live content use serverless functions in `api` and Supabase for persistent data and media; no always-running Node server is needed.

## Deploy to Vercel

1. Create a Supabase project and run `supabase-setup.sql` in its SQL Editor. Re-run the script after updates so the articles/repair tables and media-bucket settings are applied.
2. Import this repository into Vercel with the repository root as the project root. Vercel serves `public` as static files and deploys `api/[...route].js` as the API function.
3. Add these environment variables in Vercel for Production and Preview:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only; never expose it with a `NEXT_PUBLIC_` prefix)
   - `SUPABASE_STORAGE_BUCKET` (optional; defaults to `learnotech-media`)
   - `LEARNOTECH_ADMIN_USERNAME`
   - `LEARNOTECH_ADMIN_PASSWORD`
   - `LEARNOTECH_SESSION_SECRET` (a long random secret, stable across deployments)
4. Deploy, then open `/admin` on the deployed site. The Admin login cookie is signed and stateless so it works across separate function invocations.

Admin media uploads go directly from the browser to Supabase Storage using short-lived signed upload URLs, avoiding the Vercel function request-size limit. The setup SQL configures a public bucket with a 50 MB file limit for images and article videos.

The public pages request the latest published content from the Vercel API and fall back to the checked-in JSON snapshots in `public/assets/data` when those API routes are not present. To refresh snapshots from the local SQLite database, run `npm run export:static` with Node.js 22.5 or newer. Existing local SQLite records are not automatically copied into Supabase; migrate or recreate any records you want the deployed Admin to manage.

## Local development

Run `npm start` and open `http://localhost:8080` for the website or `http://localhost:8080/admin` for Admin. The local server can use SQLite and local uploads; set the variables in `.env` as needed. Do not use the example Admin credentials in production.

Vercel functions require Supabase. SQLite data and local uploads are not persistent on Vercel.
