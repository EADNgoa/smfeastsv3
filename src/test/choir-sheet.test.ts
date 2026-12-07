import { describe, expect, it } from "vitest";

import { buildHymn } from "@/lib/hymn-files";

describe("Hymn sheet music file", () => {
  it("finds the printed score named {Folder}Sheet.pdf", () => {
    const h = buildHymn("AmchimChitnam", [
      "AmchimChitnam.xml",
      "AmchimChitnam1.m4a",
      "AmchimChitnamSheet.pdf",
      "AmchimChitnamViolins.pdf",
    ]);

    expect(h.sheet).toBe(
      "https://raw.githubusercontent.com/EEAAtech/CNY26/main/AmchimChitnam/AmchimChitnamSheet.pdf",
    );
  });

  it("ignores other PDFs such as the organ or accompaniment parts", () => {
    const h = buildHymn("DevaXellieLitTown", [
      "DevaXellieLitTown.xml",
      "DevaXellieLitTownAccSheet.pdf",
      "DevaXellieLitTownIntro.pdf",
      "DevaXellieLitTownSheetORG.pdf",
    ]);

    expect(h.sheet).toBeUndefined();
  });

  it("matches the sheet name regardless of capitalisation", () => {
    const h = buildHymn("GreatAmen3", ["GreatAmen3.xml", "GREATAMEN3sheet.pdf"]);

    expect(h.sheet).toBe(
      "https://raw.githubusercontent.com/EEAAtech/CNY26/main/GreatAmen3/GREATAMEN3sheet.pdf",
    );
  });
});
