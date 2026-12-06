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

- **App server logic.** Use TanStack Start server functions for app-internal data and keep provider credentials in server-only connections; this modern app does not add new backend edge functions.
- Keep Radix-backed UI components out of the active route import graph because the published site failed while loading them; prefer native, accessible equivalents.
- Keep unused query providers out of the active server import graph; the dashboard needs no cache provider, and its React Query import currently crashes published startup.
- Keep Vite 8.0.16 paired with Rolldown 1.0.3 because Vite 8.1/Rolldown 1.2.x triggers a published startup failure (`__commonJSMin is not a function`).
- Fetch keyless Open-Meteo readings from the browser because live server-side requests to those feeds fail while browser requests succeed.
