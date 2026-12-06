import { useEffect, useRef, useState } from "react";
import { getDocument, type PDFDocumentProxy } from "pdfjs-dist";
import { Download, Loader2, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdfPage } from "./FullFddViewer";

/**
 * The full finished franchise agreement the prospect was emailed. The file's fingerprint is checked
 * before it is shown, so the prospect reads and signs the exact copy they received.
 */
export function AgreementViewer({ url, sha256, fileName, jump, onReady, onRetry }: {
  url: string | null; sha256: string; fileName: string;
  /** Page to scroll to. `n` changes on every click so the same page can be jumped to again. */
  jump: { page: number; n: number } | null;
  onReady: (ready: boolean) => void; onRetry: () => void;
}) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(600);
  const ready = useRef(onReady); ready.current = onReady;
  const fail = useRef(() => { setError(true); ready.current(false); });

  useEffect(() => {
    if (!root) return;
    const observer = new ResizeObserver(() => setWidth(Math.max(200, root.clientWidth - 24)));
    observer.observe(root); return () => observer.disconnect();
  }, [root]);

  useEffect(() => {
    if (!url) return;
    let disposed = false;
    let loaded: PDFDocumentProxy | null = null;
    ready.current(false); setError(false); setDoc(null); setBlob(null);
    void (async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("download failed");
      const bytes = await response.arrayBuffer();
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      const fingerprint = Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
      if (fingerprint !== sha256) throw new Error("fingerprint mismatch");
      const file = new Blob([bytes], { type: "application/pdf" });
      loaded = await getDocument({ data: new Uint8Array(bytes), isEvalSupported: false }).promise;
      await loaded.getPage(1);
      if (disposed) { void loaded.destroy(); return; }
      setDoc(loaded); setBlob(file); ready.current(true);
    })().catch(() => { if (!disposed) fail.current(); });
    return () => { disposed = true; ready.current(false); if (loaded) void loaded.destroy(); };
  }, [url, sha256]);

  useEffect(() => {
    if (!jump || !root || !doc) return;
    const target = root.querySelector<HTMLElement>(`[data-page="${jump.page}"]`);
    if (!target) return;
    root.scrollTop = target.offsetTop - 8;
    root.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [jump, root, doc]);

  const download = () => {
    if (!blob) return;
    const href = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = href; a.download = fileName; a.click(); window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  };

  return <section aria-label="Full Franchise Agreement" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-bold text-portal-navy">Your Franchise Agreement</h2>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" title="Zoom out" aria-label="Zoom out" disabled={!doc || zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.25))}><ZoomOut className="h-4 w-4" /></Button>
        <span className="w-12 text-center text-xs">{Math.round(zoom * 100)}%</span>
        <Button variant="outline" size="icon" title="Zoom in" aria-label="Zoom in" disabled={!doc || zoom >= 2} onClick={() => setZoom((z) => Math.min(2, z + 0.25))}><ZoomIn className="h-4 w-4" /></Button>
        <Button variant="outline" size="sm" disabled={!blob} onClick={download}><Download className="h-4 w-4" /> Download</Button>
      </div>
    </div>
    {error ? <div role="alert" className="border border-destructive rounded-md p-4 space-y-3">
      <p>Your agreement could not be opened. Please try again before signing.</p>
      <Button variant="outline" onClick={() => { setError(false); onRetry(); }}><RotateCw className="h-4 w-4" /> Try again</Button>
    </div> : !doc ? <p role="status" className="flex gap-2 items-center p-4"><Loader2 className="h-4 w-4 animate-spin" /> Opening your full agreement…</p> : null}
    <div ref={setRoot} tabIndex={0} aria-label="Agreement pages" className="relative h-[70vh] min-h-80 max-h-[900px] overflow-auto border rounded-md bg-muted p-3 space-y-4">
      {!error && doc && Array.from({ length: doc.numPages }, (_, i) => (
        <div key={i} data-page={i + 1}>
          <PdfPage doc={doc} number={i + 1} width={width * zoom} root={root} onError={fail.current} label="Agreement page" />
        </div>
      ))}
    </div>
  </section>;
}
