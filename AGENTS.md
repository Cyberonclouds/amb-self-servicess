<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- All clipboard controls use the shared CopyButton with a single root Toaster; why: success is announced only after copying succeeds, and clipboard failures are visible without exposing copied values.
- Wallet charges, token creation and token use run only in the `create_work` / `use_token` database functions; why: the browser must not change balances or read portal credentials directly.
- Portal credentials (`portals` table) are admin-only under RLS; users receive website usernames and passwords only from `create_work`/`use_token`, never authenticator secrets.
- Authenticator keys never leave the server: `create_work`/`use_token` create 30-minute access sessions, and an authenticated server function uses the service-only secret RPC and OTPAuth to return SHA-1 six-digit/30-second TOTP codes; why: automatic refresh must not reveal reusable secrets or consume additional token uses.
- The first account to sign up becomes admin (signup trigger); roles live in `user_roles`.
- Signed-in pages live under `src/routes/_authenticated/` (client-only gate); `/` checks the session itself.
- Super admin (`super_admin` role, given to the first admin) alone manages admin rights and blocking via `set_admin` / `set_blocked`; blocked wallets are refused in `create_work` / `use_token`. Why: role and block changes must be checked in the database, not the browser.
- BVN options and displayed fees live in a browser-safe catalogue; verification forms must not charge or fabricate results until a provider is connected, so presentation does not bypass wallet protections.
- Dashboard news uses a shared feed/editor with database-enforced published reads for customers and management access for admin or super_admin roles; why: both staff dashboards must share posts without granting customers publishing rights.
- Data and Airtime share a signed-in page with URL-selected tabs and a browser-safe catalogue; keep supplier plans empty and purchases non-charging until a real provider is connected, because unconfirmed prices and simulated deliveries must not appear as real transactions.
- Silver eligibility uses the legacy `wallets.premium` flag and `become_premium` RPC; `create_work` enforces eligibility and free staff access; why: preserve existing paid members without client-controlled wallet changes.
- Profile saves use owner-scoped RLS and a validation trigger; dashboard entry redirects incomplete profiles to the protected profile page; why: capture contact details without exposing other accounts.
- Registration reference forms share a browser-safe catalogue and field renderer; submissions and uploads remain disabled pending a processing decision; why: unconnected applications must not charge wallets or imply delivery.
- Pull-down refresh refetches active dashboard queries without reloading the session; why: update account data without duplicate service mutations.
- WhatsApp group link lives in `app_settings` (staff-write, signed-in read); suggestions table is insert-own, staff-read.
