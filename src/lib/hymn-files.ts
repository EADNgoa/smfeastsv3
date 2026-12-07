// Pure naming rules for the hymn library: which file in a folder is which.
// Kept free of server/auth imports so the rules can be unit tested.

export const REPO = "EEAAtech/CNY26";
export const BRANCH = "main";

export type Hymn = {
  folder: string;
  voices: { n: number; m4a: string; mp3?: string }[];
  xml?: string;
  sheet?: string;
};

export const rawUrl = (path: string) =>
  `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${path.split("/").map(encodeURIComponent).join("/")}`;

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
    voices.push({
      n,
      m4a: rawUrl(`${folder}/${name}`),
      ...(mp3 && lower.has(mp3.toLowerCase()) ? { mp3: rawUrl(`${folder}/${mp3}`) } : {}),
    });
  }
  voices.sort((a, b) => a.n - b.n);
  const xml =
    find(`${folder}.musicxml`) ??
    find(`${folder}.xml`) ??
    names.find((x) => /\.(musicxml|xml)$/i.test(x));
  // The printed score for the whole hymn is named {Folder}Sheet.pdf.
  const sheet = find(`${folder}Sheet.pdf`);
  return {
    folder,
    voices,
    ...(xml ? { xml: rawUrl(`${folder}/${xml}`) } : {}),
    ...(sheet ? { sheet: rawUrl(`${folder}/${sheet}`) } : {}),
  };
}
