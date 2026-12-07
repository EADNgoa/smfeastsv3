import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  adminSession, buildHymn, checkPassword, getPat, hasPassword, isAdmin, listHymns,
  readPlaylists, requireAdmin, setConfig, setPassword, writePlaylists, type Playlist,
} from "./choir.server";

export const getActivePlaylist = createServerFn({ method: "GET" }).handler(async () => {
  const [{ playlists }, hymns] = await Promise.all([readPlaylists(), listHymns()]);
  const active = playlists.find((p) => p.visible);
  if (!active) return null;
  return {
    name: active.name,
    date: active.date,
    items: active.items.map((i) => {
      const h = hymns.find((x) => x.folder === i.folder);
      return {
        folder: i.folder,
        title: i.title || i.folder,
        voices: (h?.voices ?? []).map((v) => v.n),
        sheet: h?.sheet,
      };
    }),
  };
});

export const getHymn = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ folder: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const [hymns, { playlists }] = await Promise.all([listHymns(), readPlaylists()]);
    const h = hymns.find((x) => x.folder === data.folder);
    if (!h) return null;
    const title = playlists.find((p) => p.visible)?.items.find((i) => i.folder === h.folder)?.title ?? h.folder;
    return { ...buildHymn(h.folder, []), ...h, title };
  });

export const getAdminState = createServerFn({ method: "GET" }).handler(async () => ({
  passwordSet: await hasPassword(),
  loggedIn: await isAdmin(),
}));

export const firstSetup = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().min(6).max(200), pat: z.string().max(500) }).parse(d))
  .handler(async ({ data }) => {
    if (await hasPassword()) throw new Error("A password is already set. Please log in.");
    await setPassword(data.password);
    if (data.pat.trim()) await setConfig("github_pat", data.pat.trim());
    await (await adminSession()).update({ admin: true });
    return { ok: true };
  });

export const login = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    if (!(await checkPassword(data.password))) return { ok: false };
    await (await adminSession()).update({ admin: true });
    return { ok: true };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  await (await adminSession()).clear();
  return { ok: true };
});

export const saveSettings = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pat: z.string().max(500), password: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    if (data.pat.trim()) await setConfig("github_pat", data.pat.trim());
    if (data.password) {
      if (data.password.length < 6) throw new Error("Password must be at least 6 characters");
      await setPassword(data.password);
    }
    return { ok: true };
  });

export const getAdminData = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const [{ playlists }, hymns, pat] = await Promise.all([readPlaylists(), listHymns(), getPat()]);
  return { playlists, folders: hymns.map((h) => h.folder), patSet: pat !== null };
});

const playlistSchema = z.object({
  name: z.string().min(1).max(50),
  date: z.string().max(20),
  visible: z.boolean(),
  items: z.array(z.object({ folder: z.string().min(1).max(200), title: z.string().max(200) })).max(200),
});

export const savePlaylists = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ playlists: z.array(playlistSchema).max(500), message: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    // Only one playlist may be shown to the choir at a time: keep the first visible one.
    let seen = false;
    const fixed: Playlist[] = data.playlists.map((p) => {
      const visible = p.visible && !seen;
      if (visible) seen = true;
      return { ...p, visible };
    });
    await writePlaylists(fixed, data.message || "Update choir playlists");
    return { ok: true };
  });
