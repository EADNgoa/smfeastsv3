import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Save, Settings, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  firstSetup, getAdminData, getAdminState, login, logout, savePlaylists, saveSettings,
} from "@/lib/choir.functions";

type Item = { folder: string; title: string };
type Playlist = { name: string; date: string; visible: boolean; items: Item[] };

const stateQuery = queryOptions({ queryKey: ["admin-state"], queryFn: () => getAdminState() });

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Director — Choir Practice" },
      { name: "description", content: "Manage the choir's hymn lists." },
      { property: "og:title", content: "Director — Choir Practice" },
      { property: "og:description", content: "Manage the choir's hymn lists." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(stateQuery),
  component: Admin,
  errorComponent: ({ error }) => <p className="p-8">{error instanceof Error ? error.message : "Error"}</p>,
  notFoundComponent: () => <p className="p-8">Not found</p>,
});

const today = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-5 py-10">
        <Link to="/" className="text-xs text-muted-foreground underline">← Choir view</Link>
        {children}
      </div>
    </main>
  );
}

function Admin() {
  const { data } = useSuspenseQuery(stateQuery);
  if (!data.passwordSet) return <Shell><Setup /></Shell>;
  if (!data.loggedIn) return <Shell><Login /></Shell>;
  return <Shell><Dashboard /></Shell>;
}

function Setup() {
  const qc = useQueryClient();
  const fn = useServerFn(firstSetup);
  const [password, setPassword] = useState("");
  const [pat, setPat] = useState("");
  const m = useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-state"] }),
    onError: (e) => toast.error(e.message),
  });
  return (
    <form className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6" onSubmit={(e) => { e.preventDefault(); m.mutate({ data: { password, pat } }); }}>
      <h1 className="font-display text-3xl">First-time setup</h1>
      <p className="text-sm text-muted-foreground">Choose your director password and paste your GitHub token.</p>
      <Input type="password" placeholder="Password (6+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Password" />
      <Input type="password" placeholder="GitHub token (github_pat_…)" value={pat} onChange={(e) => setPat(e.target.value)} aria-label="GitHub token" />
      <Button type="submit" disabled={m.isPending || password.length < 6}>Save and log in</Button>
    </form>
  );
}

function Login() {
  const qc = useQueryClient();
  const fn = useServerFn(login);
  const [password, setPassword] = useState("");
  const m = useMutation({
    mutationFn: fn,
    onSuccess: (r) => (r.ok ? qc.invalidateQueries({ queryKey: ["admin-state"] }) : toast.error("Wrong password")),
  });
  return (
    <form className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6" onSubmit={(e) => { e.preventDefault(); m.mutate({ data: { password } }); }}>
      <h1 className="font-display text-3xl">Login</h1>
      <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Password" />
      <Button type="submit" disabled={m.isPending}>Log in</Button>
    </form>
  );
}

function SettingsBox({ patSet }: { patSet: boolean }) {
  const fn = useServerFn(saveSettings);
  const qc = useQueryClient();
  const [pat, setPat] = useState("");
  const [password, setPassword] = useState("");
  const m = useMutation({
    mutationFn: fn,
    onSuccess: () => { toast.success("Settings saved"); setPat(""); setPassword(""); void qc.invalidateQueries({ queryKey: ["admin-data"] }); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form className="space-y-3 rounded-xl border border-border bg-card p-4" onSubmit={(e) => { e.preventDefault(); m.mutate({ data: { pat, password } }); }}>
      <p className="text-sm text-muted-foreground">GitHub token: {patSet ? "saved ✓ (enter a new one to replace)" : "not set yet"}</p>
      <Input type="password" placeholder="New GitHub token" value={pat} onChange={(e) => setPat(e.target.value)} aria-label="New GitHub token" />
      <Input type="password" placeholder="New password (leave blank to keep)" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="New password" />
      <Button type="submit" size="sm" disabled={m.isPending || (!pat && !password)}>Save settings</Button>
    </form>
  );
}

function Dashboard() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data, error, isLoading } = useQuery({ queryKey: ["admin-data"], queryFn: () => getAdminData() });
  const [lists, setLists] = useState<Playlist[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const saveFn = useServerFn(savePlaylists);
  const outFn = useServerFn(logout);

  useEffect(() => { if (data) { setLists(data.playlists); setDirty(false); } }, [data]);

  const save = useMutation({
    mutationFn: saveFn,
    onSuccess: () => { toast.success("Saved to GitHub"); void qc.invalidateQueries({ queryKey: ["admin-data"] }); void qc.invalidateQueries({ queryKey: ["active-playlist"] }); },
    onError: (e) => toast.error(e.message),
  });
  const out = useMutation({ mutationFn: outFn, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["admin-state"] }); await router.invalidate(); } });

  const update = (fn: (l: Playlist[]) => Playlist[]) => { setLists((l) => fn(structuredClone(l))); setDirty(true); };
  const folders = data?.folders ?? [];

  return (
    <div className="mt-4 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-4xl">Hymn lists</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowSettings((s) => !s)}><Settings className="h-4 w-4" />Settings</Button>
          <Button variant="ghost" size="sm" onClick={() => out.mutate({})}>Log out</Button>
        </div>
      </div>
      {(showSettings || data?.patSet === false) && <SettingsBox patSet={data?.patSet ?? false} />}
      {isLoading && <p className="text-muted-foreground">Loading from GitHub…</p>}
      {error && <p className="text-destructive">{error.message}</p>}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => { update((l) => [{ name: "New list", date: today(), visible: false, items: [] }, ...l]); setOpen(0); }}>
          <Plus className="h-4 w-4" />New list
        </Button>
        <Button variant="secondary" disabled={!dirty || save.isPending} onClick={() => save.mutate({ data: { playlists: lists.map((x) => ({ ...x, name: x.name.trim() || "Untitled" })), message: "Update choir playlists" } })}>
          <Save className="h-4 w-4" />{save.isPending ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </Button>
      </div>

      <ul className="space-y-3">
        {lists.map((p, pi) => (
          <li key={`${p.name}-${pi}`} className="rounded-xl border border-border bg-card">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3">
              <button type="button" className="min-w-0 text-left" onClick={() => setOpen(open === pi ? null : pi)}>
                <span className="font-display text-xl">{p.name}</span>
                {p.date && <span className="ml-2 text-xs text-muted-foreground">{p.date}</span>}
                <span className="ml-2 text-xs text-muted-foreground">{p.items.length} hymns</span>
                {p.visible && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">Shown to choir</span>}
              </button>
              <span className="flex shrink-0 gap-1">
                <Button size="sm" variant={p.visible ? "default" : "outline"} aria-label={p.visible ? "Hide from choir" : "Show to choir"}
                  onClick={() => update((l) => l.map((x, i) => ({ ...x, visible: i === pi ? !x.visible : false })))}>
                  {p.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </Button>
                <Button size="sm" variant="ghost" aria-label="Delete list"
                  onClick={() => { if (confirm(`Delete list ${p.name}?`)) update((l) => l.filter((_, i) => i !== pi)); }}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </span>
            </div>
            {open === pi && (
              <div className="space-y-2 border-t border-border p-3">
                <div className="grid gap-2 pb-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <Input value={p.name} maxLength={50} placeholder="Short name" aria-label="List name"
                    onChange={(e) => update((l) => { const t = l[pi]; if (t) t.name = e.target.value; return l; })} />
                  <Input type="date" value={p.date} aria-label="List date"
                    onChange={(e) => update((l) => { const t = l[pi]; if (t) t.date = e.target.value; return l; })} />
                </div>
                {p.items.map((it, ii) => (
                  <div key={ii} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <div className="grid min-w-0 gap-1 sm:grid-cols-2">
                      <Input value={it.title} placeholder="Name the choir sees" aria-label="Friendly name"
                        onChange={(e) => update((l) => { const t = l[pi]?.items[ii]; if (t) t.title = e.target.value; return l; })} />
                      <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={it.folder} aria-label="Hymn folder"
                        onChange={(e) => update((l) => { const t = l[pi]?.items[ii]; if (t) t.folder = e.target.value; return l; })}>
                        {folders.map((f) => <option key={f} value={f}>{f}</option>)}
                      </select>
                    </div>
                    <span className="flex shrink-0">
                      <Button size="icon" variant="ghost" aria-label="Move up" disabled={ii === 0}
                        onClick={() => update((l) => { const a = l[pi]?.items; if (a) { const [x] = a.splice(ii, 1); if (x) a.splice(ii - 1, 0, x); } return l; })}><ArrowUp className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Move down" disabled={ii === p.items.length - 1}
                        onClick={() => update((l) => { const a = l[pi]?.items; if (a) { const [x] = a.splice(ii, 1); if (x) a.splice(ii + 1, 0, x); } return l; })}><ArrowDown className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Remove hymn"
                        onClick={() => update((l) => { l[pi]?.items.splice(ii, 1); return l; })}><Trash2 className="h-4 w-4" /></Button>
                    </span>
                  </div>
                ))}
                <AddHymn folders={folders} onAdd={(folder) => update((l) => { l[pi]?.items.push({ folder, title: folder }); return l; })} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {dirty && <p className="text-sm text-muted-foreground">You have unsaved changes — press "Save changes" to store them in GitHub.</p>}
    </div>
  );
}

function AddHymn({ folders, onAdd }: { folders: string[]; onAdd: (f: string) => void }) {
  const [f, setF] = useState("");
  return (
    <div className="flex gap-2 pt-2">
      <select className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm" value={f} onChange={(e) => setF(e.target.value)} aria-label="Hymn to add">
        <option value="">Choose a hymn to add…</option>
        {folders.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <Button size="sm" disabled={!f} onClick={() => { onAdd(f); setF(""); }}><Plus className="h-4 w-4" />Add</Button>
    </div>
  );
}
