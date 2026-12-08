import { describe, expect, it } from "vitest";

import { extractPart } from "@/components/ScoreView";

const score = (part1: string, part2: string, part3 = "") => `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list>
    <score-part id="P1"><part-name>One</part-name></score-part>
    <score-part id="P2"><part-name>Two</part-name></score-part>
    <score-part id="P3"><part-name>Three</part-name></score-part>
  </part-list>
  <part id="P1">${part1}</part>
  <part id="P2">${part2}</part>
  <part id="P3">${part3}</part>
</score-partwise>`;

const sungMeasure = (number: number, text: string) => `<measure number="${number}">
  <note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type>
    <lyric><syllabic>single</syllabic><text>${text}</text></lyric>
  </note>
</measure>`;

const restMeasure = (number: number) => `<measure number="${number}">
  <note><rest measure="yes"/><duration>4</duration><type>whole</type></note>
</measure>`;

function cueWords(xml: string): string[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return Array.from(doc.getElementsByTagName("words")).map((w) => w.textContent ?? "");
}

describe("Other-voice lyric cues", () => {
  it("adds the singing parts' lyrics above a bar where the selected part only rests", () => {
    const result = extractPart(
      score(`${sungMeasure(1, "Listen")}${restMeasure(2)}`, `${restMeasure(1)}${restMeasure(2)}`, `${restMeasure(1)}${sungMeasure(2, "Come in")}`),
      1,
    );
    const doc = new DOMParser().parseFromString(result.xml, "application/xml");

    expect(cueWords(result.xml)).toEqual(["Come in"]);
    expect(doc.querySelector("direction")?.getAttribute("placement")).toBe("above");
    expect(doc.getElementsByTagName("part")).toHaveLength(1);
    expect(doc.getElementsByTagName("score-part")).toHaveLength(1);
  });

  it("does not add cues to bars where the selected part sings", () => {
    const result = extractPart(score(sungMeasure(1, "My line"), sungMeasure(1, "Other line")), 1);

    expect(cueWords(result.xml)).toEqual([]);
    expect(result.cueTexts).toEqual([]);
  });

  it("puts each other singing part on its own cue line and skips silent parts", () => {
    const result = extractPart(score(restMeasure(1), sungMeasure(1, "Second line"), sungMeasure(1, "Third line")), 1);

    expect(cueWords(result.xml)).toEqual(["Second line\nThird line"]);
    expect(result.cueTexts).toEqual(["Second line\nThird line"]);
  });

  it("leaves a rest bar without cues when no other part has lyrics", () => {
    const result = extractPart(score(restMeasure(1), restMeasure(1), restMeasure(1)), 1);

    expect(cueWords(result.xml)).toEqual([]);
  });
});
