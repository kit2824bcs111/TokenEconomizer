TokenEconomizer

TokenEconomizer is an OpenAI-compatible proxy for AI coding agents using Gemini's OpenAI-compatible API. It trims irrelevant tool descriptions, detects repeated failure loops, and records usage for a dashboard.

The app uses TanStack Start and Cloudflare Workers, with Supabase Auth and Postgres. Dashboard users sign in to manage settings and credentials; coding agents authenticate with revocable TokenEconomizer proxy keys.
