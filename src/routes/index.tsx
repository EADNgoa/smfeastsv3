import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getActivePlaylist } from "@/lib/choir.functions";
import SheetPdf from "@/components/SheetPdf";

const activeQuery = queryOptions({ queryKey: ["active-playlist"], queryFn: () => getActivePlaylist() });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Stella Maris Feasts Choir" },
      { name: "description", content: "Practice your voice part for each hymn on this week's choir list." },
      { property: "og:title", content: "Stella Maris Feasts Choir" },
      { property: "og:description", content: "Practice your voice part for each hymn on this week's choir list." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(activeQuery),
  component: Index,
  errorComponent: ({ error }) => (
    <main className="mx-auto max-w-xl p-8 text-center">
      <p className="text-muted-foreground">{error instanceof Error ? error.message : "Could not load the list."}</p>
    </main>
  ),
  notFoundComponent: () => <p className="p-8">Not found</p>,
});

function Index() {
  const { data } = useSuspenseQuery(activeQuery);
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-5 py-10">
        <p className="text-xs uppercase tracking-[0.3em] text-primary">Stella Maris Feasts Choir</p>
        <h1 className="mt-2 font-display text-5xl text-foreground">{data ? "Hymn list" : "No list yet"}</h1>
        {data ? (
          <>
            <p className="mt-1 text-sm text-muted-foreground">{data.name}{data.date ? ` · ${new Date(`${data.date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}` : ""} · tap your voice number</p>
            {data.voices.length > 0 ? (
              <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full border-collapse text-left">
                  <caption className="sr-only">Hymns and choir voice assignments</caption>
                  <thead>
                    <tr className="border-b border-border bg-secondary text-xs text-muted-foreground">
                      <th scope="col" className="min-w-36 px-4 py-3 font-medium">Hymn</th>
                      {data.voices.map((voice) => <th key={voice.id} scope="col" className="w-12 min-w-12 px-1 py-3 text-center font-semibold text-primary">{voice.name}</th>)}
                      {data.items.some((item) => item.sheet) && <th scope="col" className="w-16 min-w-16 px-2 py-3 text-center font-medium">Sheet</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item, idx) => (
                      <tr key={`${item.folder}-${idx}`} className="border-b border-border last:border-b-0">
                        <th scope="row" className="px-4 py-4 font-display text-xl font-normal text-card-foreground">
                          <span className="mr-2 text-muted-foreground">{idx + 1}.</span>{item.title}
                        </th>
                        {item.mappedVoices.map((v) => (
                          <td key={v.id} className="px-1 py-4 text-center">
                            {v.number !== null ? (
                              <Link to="/sing/$folder/$voice" params={{ folder: item.folder, voice: String(v.number) }}
                                aria-label={`${item.title}, ${v.name}, voice ${v.number}`}
                                className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-primary font-semibold text-primary-foreground shadow-sm transition hover:opacity-90">
                                {v.number}
                              </Link>
                            ) : <span className="text-muted-foreground" aria-label={`${item.title}, ${v.name}, not assigned`}>—</span>}
                          </td>
                        ))}
                        {data.items.some((hymn) => hymn.sheet) && <td className="px-2 py-4 text-center">
                          {item.sheet && <SheetPdf url={item.sheet} title={item.title} label="Sheet"
                            className="mx-auto grid h-10 place-items-center rounded-full border border-border px-2 text-xs font-medium text-muted-foreground transition hover:bg-accent" />}
                        </td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
            <ol className="mt-8 divide-y divide-border rounded-xl border border-border bg-card">
              {data.items.map((item, idx) => (
                <li key={`${item.folder}-${idx}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4">
                  <span className="min-w-0 font-display text-xl text-card-foreground">
                    <span className="mr-2 text-muted-foreground">{idx + 1}.</span>
                    {item.title}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {item.sheet && (
                      <SheetPdf
                        url={item.sheet}
                        title={item.title}
                        label="Sheet"
                        className="grid h-10 place-items-center rounded-full border border-border px-3 text-xs font-medium text-muted-foreground transition hover:bg-accent"
                      />
                    )}
                    {item.voices.map((n) => (
                      <Link
                        key={n}
                        to="/sing/$folder/$voice"
                        params={{ folder: item.folder, voice: String(n) }}
                        aria-label={`${item.title}, voice ${n}`}
                        className="grid h-10 w-10 place-items-center rounded-full bg-primary font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
                      >
                        {n}
                      </Link>
                    ))}
                  </span>
                </li>
              ))}
            </ol>
            )}
          </>
        ) : (
          <p className="mt-4 text-muted-foreground">The admin hasn't shared a list yet. Check back soon.</p>
        )}
        <Link to="/admin" className="mt-12 inline-block text-xs text-muted-foreground underline">Login</Link>
      </div>
    </main>
  );
}
