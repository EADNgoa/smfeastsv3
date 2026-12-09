import { describe, expect, it } from "vitest";
import { mappedVoices, parsePlaylists, playlistSchema, removeNamedVoice, serializePlaylists, type Playlist } from "@/lib/playlists";

const example = (): Playlist => ({
  name: "Christmas", date: "2026-12-25", visible: true,
  voices: ["SUP", "ALT", "TEN", "BAS"].map((name) => ({ id: name.toLowerCase(), name })),
  items: [{ folder: "RingOutYourJoy", title: "Ring out your joy", mapping: { sup: 3, alt: 2, ten: 1, bas: 3 } }],
});

describe("Named choir voices", () => {
  it("keeps SUP, ALT, TEN, BAS in order with the requested 3,2,1,3 mappings", () => {
    const p = example();
    expect(mappedVoices(p.voices, p.items[0]!)).toEqual([
      { id: "sup", name: "SUP", number: 3 }, { id: "alt", name: "ALT", number: 2 },
      { id: "ten", name: "TEN", number: 1 }, { id: "bas", name: "BAS", number: 3 },
    ]);
    expect(playlistSchema.safeParse(p).success).toBe(true);
  });
  it("preserves names and separate shared-number assignments through XML saving and reading", () => {
    const p = example();
    expect(parsePlaylists(serializePlaylists([p]))).toEqual([p]);
  });
  it("loads old playlists without named voices or mappings", () => {
    expect(parsePlaylists('<playlists><playlist name="Old" visible><item folder="GreatAmen" title="Amen" /></playlist></playlists>')).toEqual([
      { name: "Old", date: "", visible: true, voices: [], items: [{ folder: "GreatAmen", title: "Amen", mapping: {} }] },
    ]);
  });
  it("allows three-character names but rejects longer and empty names", () => {
    const p = example();
    expect(playlistSchema.safeParse(p).success).toBe(true);
    p.voices[0]!.name = "SOPR";
    expect(playlistSchema.safeParse(p).success).toBe(false);
    p.voices[0]!.name = " ";
    expect(playlistSchema.safeParse(p).success).toBe(false);
  });
  it("accepts single digit part numbers and rejects zero, multiple digits and fractions", () => {
    for (const number of [0, 10, 1.5]) {
      const p = example(); p.items[0]!.mapping["sup"] = number;
      expect(playlistSchema.safeParse(p).success).toBe(false);
    }
    const p = example(); p.items[0]!.mapping["sup"] = 9;
    expect(playlistSchema.safeParse(p).success).toBe(true);
  });
  it("preserves assignments when a voice is renamed and removes only that group's assignments when deleted", () => {
    const p = example(); p.voices[0]!.name = "SOP";
    expect(mappedVoices(p.voices, p.items[0]!)[0]?.number).toBe(3);
    const updated = removeNamedVoice(p, "sup");
    expect(updated.voices.map((v) => v.name)).toEqual(["ALT", "TEN", "BAS"]);
    expect(updated.items[0]?.mapping).toEqual({ alt: 2, ten: 1, bas: 3 });
  });
  it("keeps an unassigned group in its column rather than shifting the next group's button", () => {
    const p = example(); delete p.items[0]!.mapping["alt"];
    expect(mappedVoices(p.voices, p.items[0]!).map((v) => v.number)).toEqual([3, null, 1, 3]);
  });
  it("keeps mappings scoped to each hymn and list", () => {
    const p = example(); p.items.push({ folder: "Amen", title: "Amen", mapping: { sup: 1, bas: 2 } });
    const other = example(); other.items[0]!.mapping["sup"] = 2;
    const [saved, savedOther] = parsePlaylists(serializePlaylists([p, other]));
    expect(saved?.items.map((i) => i.mapping["sup"])).toEqual([3, 1]);
    expect(savedOther?.items[0]?.mapping["sup"]).toBe(2);
  });
});
