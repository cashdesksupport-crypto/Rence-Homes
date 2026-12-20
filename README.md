# Rence Homes Limited — Website & Staff Portal

Vite + React + TypeScript frontend (`src/`), Node API handlers (`api/*.js`), Express server for local/self-hosted runs (`server.ts`), Vercel deployment (`vercel.json`).

## Run locally
```bash
npm install
cp .env.example .env      # fill in what you need
npm run dev               # http://localhost:3000
```
Without Supabase keys the app uses a local JSON store in `.data/` (development only).
Set `BOOTSTRAP_DEV_PASSWORD` to sign in to the primary Dev & Maintenance account the first time, then set everyone else's access from **Team**.

## Deploy to Vercel (production)
1. Create a Supabase project, the tables, and a public storage bucket `rence-media`.
2. In Vercel → Settings → Environment Variables set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`.
3. For Google sign-in, enable the Google provider in Supabase and add `https://<domain>/portal` as a redirect URL.
4. Deploy. `vercel.json` routes `/api/auth/*` and `/api/public/*` to their functions and serves the SPA.

The local JSON store does **not** persist on Vercel — production must use Supabase.

## Security notes
- No passwords are stored in source. Never commit `.env`.
- Sessions expire after 7 days and are revoked on sign-out or password change.
- Account activation and password reset require an emailed code (Resend).
