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

## Choir app
- GitHub PAT and hashed admin password live in the `app_config` table (service-role only), set from /admin; why: user wanted an in-app config box.
- Admin auth is an encrypted cookie session (SESSION_SECRET), no Supabase Auth; why: single director, members never log in.
- Playlists persist as `playlists.xml` in EEAAtech/CNY26 via the GitHub contents API; why: user wants data in the repo.
- Voice N = the Nth `<part>` in the folder's MusicXML; ScoreView strips other parts and renders with OSMD single horizontal staffline.
- File-name rules that decide which file in a hymn folder is a voice track, the MusicXML or the sheet PDF live in `src/lib/hymn-files.ts`, which must stay free of server/auth imports so they can be unit tested; `choir.server.ts` re-exports them.
- PDFs from the repo are shown by fetching them to a Blob and rendering with pdf.js, never in an iframe: raw.githubusercontent.com sends `X-Frame-Options: deny`.

- Playlist types, validation, named-voice mapping helpers, and XML serialization live in the client-safe `src/lib/playlists.ts`; use stable voice IDs so renaming a group never changes its hymn assignments.
