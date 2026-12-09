import { XMLBuilder, XMLParser } from "fast-xml-parser";
import { z } from "zod";

export const playlistSchema = z.object({
  name: z.string().min(1).max(50),
  date: z.string().max(20),
  visible: z.boolean(),
  voices: z.array(z.object({ id: z.string().min(1).max(100), name: z.string().trim().min(1).max(3) })).default([]),
  items: z.array(z.object({
    folder: z.string().min(1).max(200),
    title: z.string().max(200),
    mapping: z.record(z.string(), z.number().int().min(1).max(9)).default({}),
  })).max(200),
}).superRefine((p, ctx) => {
  const ids = new Set(p.voices.map((v) => v.id));
  if (ids.size !== p.voices.length) ctx.addIssue({ code: "custom", message: "Each voice must have its own ID", path: ["voices"] });
  if (new Set(p.voices.map((v) => v.name.toLowerCase())).size !== p.voices.length) {
    ctx.addIssue({ code: "custom", message: "Give each voice a different name", path: ["voices"] });
  }
  p.items.forEach((item, index) => {
    if (Object.keys(item.mapping).some((id) => !ids.has(id))) {
      ctx.addIssue({ code: "custom", message: "A hymn mapping refers to a removed voice", path: ["items", index, "mapping"] });
    }
  });
});

export type Playlist = z.infer<typeof playlistSchema>;
export type PlaylistItem = Playlist["items"][number];
export type NamedVoice = Playlist["voices"][number];

// Stable IDs keep hymn assignments intact when a group is renamed.
export function removeNamedVoice(p: Playlist, id: string): Playlist {
  return { ...p, voices: p.voices.filter((v) => v.id !== id), items: p.items.map((item) => {
    const mapping = { ...item.mapping };
    delete mapping[id];
    return { ...item, mapping };
  }) };
}

export function mappedVoices(voices: NamedVoice[], item: PlaylistItem) {
  return voices.map((voice) => ({ ...voice, number: item.mapping[voice.id] ?? null }));
}

const parser = new XMLParser({
  ignoreAttributes: false, attributeNamePrefix: "@_", allowBooleanAttributes: true,
  isArray: (n) => ["playlist", "item", "voice", "mapping"].includes(n),
});
const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: "@_", format: true, suppressEmptyNode: true, suppressBooleanAttributes: false });
type XmlMapping = { "@_voice"?: string; "@_number"?: string | number };
type XmlItem = { "@_folder"?: string; "@_title"?: string; mapping?: XmlMapping[] };
type XmlPlaylist = {
  "@_name"?: string; "@_date"?: string; "@_visible"?: string | boolean;
  voice?: { "@_id"?: string; "@_name"?: string }[]; item?: XmlItem[];
};

export function parsePlaylists(xml: string): Playlist[] {
  const doc = parser.parse(xml) as { playlists?: { playlist?: XmlPlaylist[] } };
  return (doc.playlists?.playlist ?? []).map((p) => ({
    name: String(p["@_name"] ?? ""), date: String(p["@_date"] ?? ""), visible: String(p["@_visible"]) === "true",
    voices: (p.voice ?? []).map((v) => ({ id: String(v["@_id"] ?? ""), name: String(v["@_name"] ?? "") })),
    items: (p.item ?? []).map((i) => ({
      folder: String(i["@_folder"] ?? ""), title: String(i["@_title"] ?? ""),
      mapping: Object.fromEntries((i.mapping ?? []).filter((m) => m["@_voice"] && /^[1-9]$/.test(String(m["@_number"]))).map((m) => [String(m["@_voice"]), Number(m["@_number"])])),
    })),
  }));
}

export function serializePlaylists(playlists: Playlist[]): string {
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + builder.build({ playlists: {
    playlist: playlists.map((p) => ({
      "@_name": p.name, "@_date": p.date, "@_visible": String(p.visible),
      voice: p.voices.map((v) => ({ "@_id": v.id, "@_name": v.name })),
      item: p.items.map((i) => ({
        "@_folder": i.folder, "@_title": i.title,
        mapping: Object.entries(i.mapping).map(([id, n]) => ({ "@_voice": id, "@_number": n })),
      })),
    })),
  } });
}
