import { useEffect, useRef, useState } from "react";

// Keep only the Nth <part> (voice N) so the side-scroller shows one line with its lyrics.
// Where that part has a whole bar of rests, add the other parts' lyrics above the bar as cues.
export function extractPart(xmlText: string, voice: number): { xml: string; cueTexts: string[] } {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  const parts = Array.from(doc.getElementsByTagName("part"));
  const keep = parts[voice - 1] ?? parts[0];
  if (!keep) throw new Error("This MusicXML file has no voice parts");
  const keepId = keep.getAttribute("id");
  const cueTexts: string[] = [];

  Array.from(keep.children)
    .filter((child) => child.tagName === "measure")
    .forEach((measure, measureIndex) => {
      const notes = Array.from(measure.children).filter((child) => child.tagName === "note");
      if (notes.length === 0 || !notes.every((note) => note.getElementsByTagName("rest").length > 0)) return;

      const lines = parts.flatMap((part) => {
        if (part === keep) return [];
        const otherMeasure = Array.from(part.children).filter((child) => child.tagName === "measure")[measureIndex];
        if (!otherMeasure) return [];
        const syllables = Array.from(otherMeasure.getElementsByTagName("lyric")).map((lyric) =>
          Array.from(lyric.children)
            .filter((child) => child.tagName === "text" || child.tagName === "elision")
            .map((child) => child.textContent ?? "")
            .join(""),
        );
        const line = syllables.join(" ").replace(/\s+/g, " ").trim();
        return line ? [line] : [];
      });
      if (lines.length === 0) return;

      const text = lines.join("\n");
      const direction = doc.createElement("direction");
      direction.setAttribute("placement", "above");
      const directionType = doc.createElement("direction-type");
      const words = doc.createElement("words");
      words.textContent = text;
      directionType.appendChild(words);
      direction.appendChild(directionType);
      measure.insertBefore(direction, notes[0] ?? null);
      cueTexts.push(text);
    });

  parts.forEach((p) => p !== keep && p.remove());
  Array.from(doc.getElementsByTagName("score-part")).forEach((sp) => sp.getAttribute("id") !== keepId && sp.remove());
  Array.from(doc.getElementsByTagName("part-group")).forEach((g) => g.remove());
  return { xml: new XMLSerializer().serializeToString(doc), cueTexts };
}

export default function ScoreView({ url, voice }: { url: string; voice: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ OpenSheetMusicDisplay }, res] = await Promise.all([import("opensheetmusicdisplay"), fetch(url)]);
        if (!res.ok) throw new Error("Could not download the sheet music");
        const { xml, cueTexts } = extractPart(await res.text(), voice);
        if (cancelled || !ref.current) return;
        ref.current.innerHTML = "";
        const osmd = new OpenSheetMusicDisplay(ref.current, {
          autoResize: false,
          backend: "svg",
          drawTitle: false,
          drawSubtitle: false,
          drawComposer: false,
          drawPartNames: false,
          renderSingleHorizontalStaffline: true,
        });
        osmd.EngravingRules.UnknownTextHeight = 1.25;
        await osmd.load(xml);
        osmd.zoom = 1.1;
        osmd.render();
        const cues = new Set(cueTexts.map((text) => text.replace(/\s+/g, "")));
        ref.current.querySelectorAll<SVGGElement>("g.osmd-words").forEach((group) => {
          if (cues.has((group.textContent ?? "").replace(/\s+/g, ""))) group.classList.add("cue-lyric");
        });
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not show the music");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url, voice]);

  if (error) return <p className="p-6 text-destructive">{error}</p>;
  return <div ref={ref} className="score-view inline-block min-w-full px-2 py-4" />;
}
