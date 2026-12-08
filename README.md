# TokenEconomizer

TokenEconomizer is an OpenAI-compatible proxy for AI coding agents using Gemini's OpenAI-compatible API. It trims irrelevant tool descriptions, detects repeated failure loops, and records usage for a dashboard.

The app uses TanStack Start and Cloudflare Workers, with Supabase Auth and Postgres. Dashboard users sign in to manage settings and credentials; coding agents authenticate with revocable TokenEconomizer proxy keys.

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. These are browser-visible project settings; use only the Supabase anon/publishable key.

3. Create `.dev.vars` for Worker-only bindings:

   ```dotenv
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-supabase-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
   UPSTREAM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
   UPSTREAM_KEY_ENCRYPTION_KEY=
   ```

   The proxy appends `/chat/completions` to this base URL. Its default model is `gemini-3.8-flash`; token prices default to zero for the Gemini free tier.
   Generate a random secret (for example, `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`) and set it as `UPSTREAM_KEY_ENCRYPTION_KEY`. Never put the service-role key, encryption key, or provider API keys in `VITE_*` variables or commit `.env` / `.dev.vars`.

4. Apply the SQL migrations in `supabase/migrations/` to your Supabase project, then start the app:

   ```bash
   npm run dev
   ```

## Build and deploy

```bash
npm run build
npx wrangler deploy
```

Configure the same Worker bindings and secrets in Cloudflare before deploying. The Worker needs `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTREAM_BASE_URL` (default: `https://generativelanguage.googleapis.com/v1beta/openai`), and `UPSTREAM_KEY_ENCRYPTION_KEY`. Set browser-visible `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build variables.

## Supabase setup

- Configure the site URL and allowed redirect URLs for `/auth/callback`, password reset, and your production domain.
- Configure the desired OAuth providers in Supabase Auth. Email/password and email OTP flows are provided by the app.
- Keep account creation invite-only in Supabase Auth. Invite users from the Supabase dashboard.
- Enable authenticator-app MFA in Supabase Auth.
- Apply the SQL migration. It creates the dashboard data tables and owner-scoped Row Level Security policies.

## Proxy credentials and safety

- Create a TokenEconomizer proxy key in the dashboard and copy it when issued; the raw key is shown once and only its hash is stored.
- Save each user's upstream provider key in the dashboard. It is encrypted at rest using `UPSTREAM_KEY_ENCRYPTION_KEY`.
- The default model is `gemini-3.8-flash`. Free-tier token prices are zero by default; update the per-user pricing settings if using a paid tier.
- `UPSTREAM_BASE_URL` is server-configured and cannot be changed by a dashboard user. Provider keys are sent only to that fixed upstream.
- Agent requests use `Authorization: Bearer <TokenEconomizer proxy key>`. The proxy does not forward that key upstream.
- Configure a strong random `UPSTREAM_KEY_ENCRYPTION_KEY` and keep a secure backup; changing it makes previously stored provider keys unreadable.

The proxy endpoint is `/api/proxy/v1/chat/completions`. It accepts OpenAI-compatible JSON requests and passes streaming responses through.
