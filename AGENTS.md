# Project guidance

## Stack and structure

TokenEconomizer uses TanStack Start, React, and plain JavaScript. File-based pages live in `src/routes/`; server functions are defined in `src/lib/server-fns.js`; the Cloudflare Worker entry is `src/server.js`. Use the `@` alias for imports from `src/`.

The browser Supabase client is in `src/lib/supabaseClient.js`; server-side clients and Cloudflare bindings are in `src/lib/supabase.server.js`. SQL changes belong in `supabase/migrations/`.

## Security invariants

- Browser code may use only the Supabase URL and anon/publishable key. Never expose the service-role key, encryption key, or provider keys through `VITE_*` variables.
- Dashboard reads use the signed-in Supabase client and Row Level Security. Any server function requiring a user must use `requireSupabaseUser`.
- Service-role database operations must explicitly filter by the authenticated user's ID, except the proxy API-key hash lookup that occurs before the owner is known. Every subsequent proxy query and write must be scoped to that owner.
- Proxy API keys are randomly generated, stored only as hashes, shown once, and revocable. Provider keys are encrypted at rest and sent only to server-configured `UPSTREAM_BASE_URL`.
- Validate server-function inputs and surface failures explicitly. Do not silently substitute success-shaped results for failed database or network operations.
- Keep `.env` and `.dev.vars` local and untracked. Use Cloudflare secrets for production-only values.

## Development and validation

- `npm run dev` starts the Vite/TanStack app with the Cloudflare Workers plugin.
- `npm run build` validates both the browser and Worker bundles.
- `npm run lint` runs ESLint.
- Keep route files and their generated route tree consistent; do not hand-edit `src/routeTree.gen.ts`.
- Preserve invite-only Supabase signup, email verification, password reset, OAuth provider flows, and TOTP MFA when changing authentication.
- Keep the chat-completions proxy OpenAI-compatible, including tool calls and response streaming.
