import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import logo from "@/assets/neuron-garage-logo.png";

interface CopyView {
  state: "ready" | "expired" | "invalid";
  signer?: { name: string };
  agreement_date?: string | null;
  file_name?: string;
  expires_at?: string | null;
  url?: string;
}

const CONTACT = "Kaylie Reed, kaylie.reed@neurongarage.com, (970) 239-1054";
const day = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Denver", year: "numeric", month: "long", day: "numeric" }) : "";

async function call(token: string, download: boolean): Promise<CopyView> {
  const { data, error } = await supabase.functions.invoke("fa-sign-link", { body: { action: "signed_copy", token, download } });
  if (error) throw new Error("Please try again.");
  return data as CopyView;
}

/** Download page for the fully signed agreement. Each signer arrives from their own private emailed link; no account. */
export default function SignedAgreementCopy() {
  // The secret is after "#", so it is never sent to a server as part of the page address.
  const [token] = useState(() => window.location.hash.replace(/^#/, "").trim());
  const valid = /^[0-9a-f]{64}$/.test(token);
  const q = useQuery({ queryKey: ["fa-signed-copy", token], enabled: valid, staleTime: Infinity, refetchOnWindowFocus: false, retry: false, queryFn: () => call(token, false) });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { document.title = "Your signed Franchise Agreement | Neuron Garage"; }, []);

  const d = q.data;
  const state = !valid ? "invalid" : d?.state;

  const download = async () => {
    setBusy(true);
    try {
      const res = await call(token, true);
      if (res.state !== "ready" || !res.url) throw new Error("This link no longer works. Please ask us for a new one.");
      const file = await fetch(res.url);
      if (!file.ok) throw new Error("The file could not be downloaded. Please try again.");
      const url = URL.createObjectURL(await file.blob());
      const a = document.createElement("a");
      a.href = url; a.download = res.file_name ?? "Neuron-Garage-Franchise-Agreement-Signed.pdf"; a.click();
      URL.revokeObjectURL(url);
      setDone(true);
    } catch (e) {
      toast.error("That did not work", { description: e instanceof Error ? e.message : "Please try again." });
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="bg-portal-navy text-portal-navy-foreground">
        <div className="mx-auto max-w-3xl px-5 py-4 flex items-center justify-between gap-3">
          <span className="font-bold">Neuron Garage Franchise Agreement</span>
          <img src={logo} alt="Neuron Garage" className="h-8 w-auto rounded bg-background p-0.5" />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-6 space-y-5">
        {valid && q.isLoading && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
        {q.isError && <div role="alert" className="rounded-lg border border-destructive p-4 space-y-3">
          <p className="text-sm">This page could not be loaded.</p>
          <Button variant="outline" onClick={() => q.refetch()}>Try again</Button>
        </div>}

        {state === "invalid" && <Notice title="This link does not work" text={`Please open the newest link from your email. If it still does not work, ask us for a new one. ${CONTACT}.`} />}
        {state === "expired" && <Notice title="This link has expired" text={`For your safety, download links stop working after 30 days. Please ask us for a new one. ${CONTACT}.`} />}

        {state === "ready" && d && (
          <section className="rounded-xl border-2 border-success bg-success/10 p-6 space-y-3" data-testid="signed-copy-ready">
            <h1 className="text-2xl font-extrabold text-portal-navy flex items-center gap-2"><Check className="h-6 w-6 text-success" /> The agreement is fully signed</h1>
            <p className="text-sm">
              Hi {d.signer?.name}. Everyone has signed the Neuron Garage Franchise Agreement, and Neuron Garage has countersigned it.
              {d.agreement_date ? ` The agreement is dated ${day(d.agreement_date)}.` : ""}
            </p>
            <p className="text-sm">The file has the full agreement with every signature, and a signature record at the end. Please save it for your records.</p>
            <Button className="bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90" disabled={busy} onClick={download}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download the signed agreement
            </Button>
            {done && <p role="status" className="text-sm font-semibold text-success">Your download has started. Check your Downloads folder.</p>}
            <p className="text-xs text-muted-foreground">This link is only for you{d.expires_at ? ` and stops working on ${day(d.expires_at)}` : ""}. Questions? {CONTACT}.</p>
          </section>
        )}
      </main>
    </div>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div role="alert" className="rounded-xl border p-5 space-y-2">
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
