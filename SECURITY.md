# Security model

This document is the security baseline for Application Tracker. Every change
must keep these guarantees; anything that weakens one needs an explicit
decision recorded here.

## Current architecture (local-first)

All data lives in the browser's `localStorage` under
`application-tracker:applications:v1`. There is no server, no accounts, and no
data leaves the device. The threat model is therefore:

1. **Stored-data injection.** `localStorage` is writable by the user, browser
   extensions, and any script that ever runs on the origin. It is treated as an
   untrusted input, not as our own state: everything read from it passes
   through `src/lib/sanitize.ts` (strict shape validation, status allow-list,
   UUID check, length limits, control-character stripping) before it enters
   application state. Records that fail validation are dropped, not "fixed up".
2. **Malicious URLs.** The application link is the only user field ever used as
   something other than text. `sanitizeUrl()` allow-lists `http:`/`https:` and
   rejects everything else (`javascript:`, `data:`, `file:`, …), both on form
   submit and again on load from storage. Links render with
   `rel="noopener noreferrer"` and the document sends no referrer at all
   (`<meta name="referrer" content="no-referrer">`).
3. **XSS.** React escapes all interpolated text; `dangerouslySetInnerHTML`,
   `eval`, and string-based timers are banned in this codebase. The CSP in
   `index.html` (no remote scripts, `object-src 'none'`, `base-uri 'self'`)
   is the backstop, not the primary defense.
4. **Resource exhaustion.** Field lengths, tag counts, history length, and the
   total number of applications are capped (`LIMITS` in `sanitize.ts`) so a
   corrupted or hostile store can't wedge the UI or overflow the storage quota.

## Rules for contributors

- Never render user input as HTML. No `dangerouslySetInnerHTML`.
- Any new field that leaves "plain text rendered by React" (URLs, uploaded
  files, exports) needs its own validator in `sanitize.ts` plus a note here.
- Data crossing a trust boundary (storage, future API, future import feature)
  is validated at the boundary — components may assume `JobApplication` values
  are already clean, and only those values.
- Keep dependencies minimal; run `pnpm audit` before adding or upgrading one.
- CSP: never add `unsafe-eval`; never add remote origins to `script-src`.

## When the Supabase backend lands (planned)

The storage layer swap must come with, before any real data is stored:

- **Row Level Security on every table**, enforcing `user_id = auth.uid()` for
  select/insert/update/delete. The anon key is public by design; RLS is the
  actual access control.
- Server-side validation mirroring `sanitize.ts` (client checks are UX, the
  database constraints are the guarantee): status CHECK constraint, length
  limits, `user_id` set from the session, never from the request body.
- Auth via Supabase Auth with email confirmation; session tokens stay in
  Supabase's client storage — never copy them into our own storage.
- HTTPS-only host with the CSP moved from `<meta>` to response headers, plus
  `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, and
  `Referrer-Policy: no-referrer`. Add the Supabase project origin to
  `connect-src` and nothing else.
- No secrets in the repo: only the public URL + anon key go in `.env`
  (`VITE_`-prefixed); service-role keys never ship to the client or the repo.
