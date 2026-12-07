import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ESIGN_CONSENT_AGREE, ESIGN_CONSENT_INTRO, ESIGN_CONSENT_POINTS, ESIGN_CONSENT_TITLE } from "@/lib/portalForms/esign";

/** The approved e-sign notice. Every agreement signer must agree to it before any signature. */
export function ConsentCard({ busy, onAgree }: { busy: boolean; onAgree: () => void }) {
  const [ok, setOk] = useState(false);
  return (
    <section className="rounded-xl border-2 border-portal-navy p-6 space-y-4" data-testid="fa-consent">
      <div className="flex items-center gap-2"><ShieldCheck className="h-7 w-7 text-portal-navy" /><h2 className="text-2xl font-bold text-portal-navy">{ESIGN_CONSENT_TITLE}</h2></div>
      <p className="text-sm leading-relaxed">{ESIGN_CONSENT_INTRO}</p>
      <ul className="list-disc pl-5 space-y-3 text-sm leading-relaxed">
        {ESIGN_CONSENT_POINTS.map((pt) => <li key={pt.label}><span className="font-semibold">{pt.label}{pt.label.endsWith("?") ? "" : ":"}</span> {pt.text}</li>)}
      </ul>
      <label className="flex items-start gap-3 rounded-lg bg-muted p-4 text-sm font-medium cursor-pointer">
        <Checkbox checked={ok} onCheckedChange={(v) => setOk(!!v)} className="mt-0.5" /> {ESIGN_CONSENT_AGREE}
      </label>
      <Button disabled={!ok || busy} className="w-full bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90" onClick={onAgree}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} I agree — continue to the agreement
      </Button>
    </section>
  );
}
