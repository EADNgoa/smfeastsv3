import { useEffect, useRef, useState } from "react";
import { Download, FileText, Loader2, Minus, Plus, X } from "lucide-react";
import { deliverFile } from "@/lib/download";

type Status = "loading" | "ready" | "error";

function sheetName(url: string) {
  const last = url.split("/").pop() ?? "sheet.pdf";
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

// pdf.js is browser-only, so it is loaded here rather than at module scope.
async function renderPages(blob: Blob, holder: HTMLElement, width: number, live: () => boolean) {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  if (!live()) return;
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: await blob.arrayBuffer() });
  const pdf = await task.promise;
  if (!live()) {
    void task.destroy();
    return;
  }
  holder.replaceChildren();
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, window.devicePixelRatio || 1) * (width / base.width);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    canvas.className = "mb-3 w-full rounded-sm bg-white shadow-sm";
    holder.appendChild(canvas);
    await page.render({ canvas, viewport }).promise;
    page.cleanup();
    if (!live()) {
      void task.destroy();
      return;
    }
  }
  void task.destroy();
}

export default function SheetPdf({
  url,
  title,
  label,
  className,
}: {
  url: string;
  title?: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const blobRef = useRef<Blob | null>(null);
  const holderRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const runRef = useRef(0);
  const name = sheetName(url);

  const show = async (blob: Blob, z: number) => {
    const holder = holderRef.current;
    const scroll = scrollRef.current;
    if (!holder || !scroll) return;
    const run = ++runRef.current;
    const live = () => run === runRef.current;
    setStatus("loading");
    setError(null);
    try {
      await renderPages(blob, holder, Math.max(280, scroll.clientWidth * z), live);
      if (live()) setStatus("ready");
    } catch (e) {
      if (!live()) return;
      setError(e instanceof Error ? e.message : "Could not open the sheet music");
      setStatus("error");
    }
  };

  const openViewer = async () => {
    setOpen(true);
    if (blobRef.current) {
      void show(blobRef.current, zoom);
      return;
    }
    setStatus("loading");
    setError(null);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Could not open the sheet music (${res.status})`);
      const blob = await res.blob();
      blobRef.current = blob;
      void show(blob, zoom);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open the sheet music");
      setStatus("error");
    }
  };

  const close = () => {
    runRef.current += 1;
    setOpen(false);
  };

  const changeZoom = (next: number) => {
    const z = Math.min(4, Math.max(1, Number(next.toFixed(2))));
    setZoom(z);
    if (blobRef.current) void show(blobRef.current, z);
  };

  const download = () => {
    const blob = blobRef.current;
    if (blob) void deliverFile(blob, name);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={openViewer}
        aria-label={label ? `View and download the sheet music${title ? ` for ${title}` : ""}` : "View and download the sheet music"}
        title="Sheet music (PDF)"
        className={className}
      >
        {label ? (
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-4 w-4" />
            {label}
          </span>
        ) : (
          <FileText className="h-5 w-5" />
        )}
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-50 flex flex-col bg-background">
          <header className="flex items-center gap-1 border-b border-border px-3 py-2">
            <h2 className="min-w-0 flex-1 truncate font-display text-lg text-foreground">{title ?? name}</h2>
            <button type="button" onClick={() => changeZoom(zoom - 0.25)} aria-label="Zoom out" className="p-2 text-muted-foreground">
              <Minus className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => changeZoom(zoom + 0.25)} aria-label="Zoom in" className="p-2 text-muted-foreground">
              <Plus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={download}
              disabled={status !== "ready"}
              aria-label="Download sheet music"
              className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Download</span>
            </button>
            <button type="button" onClick={close} aria-label="Close sheet music" className="p-2 text-muted-foreground">
              <X className="h-5 w-5" />
            </button>
          </header>
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto bg-muted/40 p-3">
            <div ref={holderRef} style={{ width: `${zoom * 100}%` }} className="mx-auto" />
            {status === "loading" && (
              <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading sheet music…
              </p>
            )}
            {status === "error" && <p className="py-10 text-center text-sm text-destructive">{error}</p>}
          </div>
        </div>
      )}
    </>
  );
}
