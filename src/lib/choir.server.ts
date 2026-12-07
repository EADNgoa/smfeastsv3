import { useSession } from "@tanstack/react-start/server";
import { XMLBuilder, XMLParser } from "fast-xml-parser";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const REPO = "EEAAtech/CNY26";
export const BRANCH = "main";
const PLAYLIST_FILE = "playlists.xml";

export type PlaylistItem = { folder: string; title: string };
export type Playlist = { name: string; date: string; visible: boolean; items: PlaylistItem[] };
export type Hymn = {
  folder: string;
  voices: { n: number; m4a: string; mp3?: string }[];
  xml?: string;
};

export const rawUrl = (path: string) =>
  `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${path.split("/").map(encodeURIComponent).join("/")}`;

// ---------- config store ----------
async function getConfig(key: string): Promise<string | null> {
  const { data } = await supabaseAdmin.from("app_config").select("value").eq("key", key).maybeSingle();
  return data?.value ?? null;
}
export async function setConfig(key: string, value: string) {
  const { error } = await supabaseAdmin
    .from("app_config")
    .upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw new Error("Could not save settings");
}
export const getPat = () => getConfig("github_pat");
export async function hasPassword() {
  return (await getConfig("admin_password_hash")) !== null;
}

// ---------- password hashing ----------
const toHex = (b: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const fromHex = (h: string) => Uint8Array.from((h.match(/../g) ?? []).map((x) => parseInt(x, 16))) as Uint8Array<ArrayBuffer>;
async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return toHex(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256));
}
export async function setPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await setConfig("admin_password_hash", `${toHex(salt)}:${await pbkdf2(password, salt)}`);
}
export async function checkPassword(password: string) {
  const stored = await getConfig("admin_password_hash");
  if (!stored) return false;
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  return (await pbkdf2(password, fromHex(salt))) === hash;
}

// ---------- session ----------
function sessionConfig() {
  return {
    password: process.env["SESSION_SECRET"]!,
    name: "choir-admin",
    maxAge: 60 * 60 * 24 * 30,
    cookie: { sameSite: "none" as const, secure: true, httpOnly: true, path: "/" },
  };
}
export const adminSession = () => useSession<{ admin?: boolean }>(sessionConfig());
export async function isAdmin() {
  return (await adminSession()).data.admin === true;
}
export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Please log in first");
}

// ---------- GitHub ----------
async function gh(path: string, init: RequestInit = {}) {
  const pat = await getPat();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/vnd.github+json");
  headers.set("User-Agent", "choir-app");
  if (pat) headers.set("Authorization", `Bearer ${pat}`);
  return fetch(`https://api.github.com/${path}`, { ...init, headers });
}

export async function listHymns(): Promise<Hymn[]> {
  const res = await gh(`repos/${REPO}/git/trees/${BRANCH}?recursive=1`);
  if (!res.ok) throw new Error(`Could not read the hymn library from GitHub (${res.status})`);
  const json = (await res.json()) as { tree: { path: string; type: string }[] };
  const files = new Map<string, string[]>();
  const folders: string[] = [];
  for (const t of json.tree) {
    const parts = t.path.split("/");
    if (t.type === "tree" && parts.length === 1 && !t.path.startsWith(".")) folders.push(t.path);
    if (t.type === "blob" && parts.length === 2 && parts[0] && parts[1]) {
      const arr = files.get(parts[0]) ?? [];
      arr.push(parts[1]);
      files.set(parts[0], arr);
    }
  }
  return folders.sort((a, b) => a.localeCompare(b)).map((folder) => buildHymn(folder, files.get(folder) ?? []));
}

export function buildHymn(folder: string, names: string[]): Hymn {
  const lower = new Set(names.map((n) => n.toLowerCase()));
  const find = (n: string) => names.find((x) => x.toLowerCase() === n.toLowerCase());
  const fl = folder.toLowerCase();
  const voices: Hymn["voices"] = [];
  for (const name of names) {
    const low = name.toLowerCase();
    if (!low.startsWith(fl) || !low.endsWith(".m4a")) continue;
    const num = low.slice(fl.length, -4);
    if (!/^\d+$/.test(num)) continue;
    const n = Number(num);
    const mp3 = find(`${folder}${num}.mp3`) ?? find(`${folder}V${num}.mp3`);
    voices.push({ n, m4a: rawUrl(`${folder}/${name}`), ...(mp3 && lower.has(mp3.toLowerCase()) ? { mp3: rawUrl(`${folder}/${mp3}`) } : {}) });
  }
  voices.sort((a, b) => a.n - b.n);
  const xml =
    find(`${folder}.musicxml`) ??
    find(`${folder}.xml`) ??
    names.find((x) => /\.(musicxml|xml)$/i.test(x));
  return { folder, voices, ...(xml ? { xml: rawUrl(`${folder}/${xml}`) } : {}) };
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  allowBooleanAttributes: true,
  isArray: (n) => n === "playlist" || n === "item",
});
const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: "@_", format: true, suppressEmptyNode: true, suppressBooleanAttributes: false });

export async function readPlaylists(): Promise<{ playlists: Playlist[]; sha?: string }> {
  const res = await gh(`repos/${REPO}/contents/${PLAYLIST_FILE}?ref=${BRANCH}`);
  if (res.status === 404) return { playlists: [] };
  if (!res.ok) throw new Error(`Could not read playlists from GitHub (${res.status})`);
  const j = (await res.json()) as { content: string; sha: string };
  const bytes = Uint8Array.from(atob(j.content.replace(/\n/g, "")), (c) => c.charCodeAt(0));
  const doc = parser.parse(new TextDecoder().decode(bytes)) as {
    playlists?: { playlist?: { "@_name"?: string; "@_date"?: string; "@_visible"?: string | boolean; item?: { "@_folder"?: string; "@_title"?: string }[] }[] };
  };
  const playlists = (doc.playlists?.playlist ?? []).map((p) => ({
    name: String(p["@_name"] ?? ""),
    date: String(p["@_date"] ?? ""),
    visible: String(p["@_visible"]) === "true",
    items: (p.item ?? []).map((i) => ({ folder: String(i["@_folder"] ?? ""), title: String(i["@_title"] ?? "") })),
  }));
  return { playlists, sha: j.sha };
}

export async function writePlaylists(playlists: Playlist[], message: string) {
  const pat = await getPat();
  if (!pat) throw new Error("Add your GitHub token in Settings first");
  const { sha } = await readPlaylists();
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    builder.build({
      playlists: {
        playlist: playlists.map((p) => ({
          "@_name": p.name,
          "@_date": p.date,
          "@_visible": String(p.visible),
          item: p.items.map((i) => ({ "@_folder": i.folder, "@_title": i.title })),
        })),
      },
    });
  const bytes = new TextEncoder().encode(xml);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  const res = await gh(`repos/${REPO}/contents/${PLAYLIST_FILE}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, content: btoa(bin), branch: BRANCH, ...(sha ? { sha } : {}) }),
  });
  if (!res.ok) {
    console.error("GitHub write failed", res.status, await res.text());
    throw new Error(`GitHub refused the save (${res.status}). Check that your token can write to the repo.`);
  }
}
