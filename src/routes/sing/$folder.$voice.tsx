import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { lazy, Suspense, useRef, useState } from "react";
import { ArrowLeft, Maximize, Pause, Play } from "lucide-react";
import { ClientOnly } from "@tanstack/react-router";
import { getHymn } from "@/lib/choir.functions";
import SheetPdf from "@/components/SheetPdf";

const ScoreView = lazy(() => import("@/components/ScoreView"));

const hymnQuery = (folder: string) =>
  queryOptions({
    queryKey: ["hymn", folder],
    queryFn: async () => {
      const h = await getHymn({ data: { folder } });
      if (!h) throw notFound();
      return h;
    },
  });

export const Route = createFileRoute("/sing/$folder/$voice")({
  head: ({ params }) => ({
    meta: [
      { title: `Voice ${params.voice} — ${params.folder}` },
      { name: "description", content: "Sing along with your voice part." },
      { property: "og:title", content: `Voice ${params.voice} — ${params.folder}` },
      { property: "og:description", content: "Sing along with your voice part." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(hymnQuery(params.folder)),
  component: Sing,
  errorComponent: ({ error }) => <p className="p-8">{error instanceof Error ? error.message : "Could not load."}</p>,
  notFoundComponent: () => (
    <p className="p-8">
      Hymn not found. <Link to="/" className="underline">Back</Link>
    </p>
  ),
});

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function PlayButton({ src, tone, label }: { src: string; tone: "green" | "blue"; label: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const cls = tone === "green" ? "bg-play-green text-play-foreground" : "bg-play-blue text-play-foreground";
  return (
    <>
      <audio ref={ref} src={src} preload="none" onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} onDurationChange={(e) => setDur(e.currentTarget.duration)} />
      <button
        type="button"
        aria-label={label}
        onClick={() => {
          const a = ref.current;
          if (!a) return;
          if (a.paused) {
            document.querySelectorAll("audio").forEach((o) => o !== a && o.pause());
            void a.play();
          } else a.pause();
        }}
        className={`grid h-11 w-11 place-items-center rounded-full shadow-md ${cls}`}
      >
        {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 translate-x-px" />}
      </button>
      {playing && dur > 0 && Number.isFinite(dur) && (
        <span className="flex min-w-0 flex-1 items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>{fmt(time)}</span>
          <input type="range" min={0} max={dur} step={0.1} value={time} aria-label={`${label} position`}
            className={`min-w-16 flex-1 ${tone === "green" ? "accent-play-green" : "accent-play-blue"}`}
            onChange={(e) => { const a = ref.current; if (a) { a.currentTime = Number(e.target.value); setTime(a.currentTime); } }} />
          <span>{fmt(dur)}</span>
        </span>
      )}
    </>
  );
}

function Sing() {
  const { folder, voice } = Route.useParams();
  const { data } = useSuspenseQuery(hymnQuery(folder));
  const n = Number(voice);
  const v = data.voices.find((x) => x.n === n);

  const goLandscape = async () => {
    try {
      await document.documentElement.requestFullscreen();
      const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      await o.lock?.("landscape");
    } catch {
      /* not supported on this phone */
    }
  };

  return (
    <main className="flex h-dvh flex-col bg-background">
      <header className="flex items-center gap-3 border-b border-border px-3 py-2">
        <Link to="/" aria-label="Back to list" className="p-2 text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        {v && <PlayButton src={v.m4a} tone="green" label="Play practice track" />}
        {v?.mp3 && <PlayButton src={v.mp3} tone="blue" label="Play mp3 track" />}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl text-foreground">{data.title}</h1>
          <p className="text-xs text-muted-foreground">Voice {voice} · swipe to scroll</p>
        </div>
        {data.sheet && (
          <SheetPdf url={data.sheet} title={data.title} className="shrink-0 p-2 text-muted-foreground" />
        )}
        <button type="button" onClick={goLandscape} aria-label="Full screen landscape" className="p-2 text-muted-foreground">
          <Maximize className="h-5 w-5" />
        </button>
      </header>
      <div className="portrait-hint bg-secondary px-3 py-1 text-center text-xs text-secondary-foreground">
        Turn your phone sideways for the best view
      </div>
      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto overscroll-x-contain bg-card">
        {data.xml ? (
          <ClientOnly fallback={<p className="p-6 text-muted-foreground">Loading music…</p>}>
            <Suspense fallback={<p className="p-6 text-muted-foreground">Loading music…</p>}>
              <ScoreView url={data.xml} voice={n} />
            </Suspense>
          </ClientOnly>
        ) : (
          <p className="p-6 text-muted-foreground">No sheet music file in this hymn's folder.</p>
        )}
      </div>
    </main>
  );
}
