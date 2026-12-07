import { useEffect, useRef, useState } from "react";

// Keep only the Nth <part> (voice N) so the side-scroller shows one line with its lyrics.
function extractPart(xmlText: string, voice: number): string {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  const parts = Array.from(doc.getElementsByTagName("part"));
  const keep = parts[voice - 1] ?? parts[0];
  const keepId = keep?.getAttribute("id");
  parts.forEach((p) => p !== keep && p.remove());
  Array.from(doc.getElementsByTagName("score-part")).forEach((sp) => sp.getAttribute("id") !== keepId && sp.remove());
  Array.from(doc.getElementsByTagName("part-group")).forEach((g) => g.remove());
  return new XMLSerializer().serializeToString(doc);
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
        const xml = extractPart(await res.text(), voice);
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
        await osmd.load(xml);
        osmd.zoom = 1.1;
        osmd.render();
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
