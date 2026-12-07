import { Check, HelpCircle, Mail, PenLine, Phone } from "lucide-react";

/** Plain-word helpers shared by the portal signing page and the private signing link page. */
export const SIGNING_CONTACT = { name: "Kaylie Reed", email: "kaylie.reed@neurongarage.com", phone: "(970) 239-1054", tel: "+19702391054" };

/** Always-visible reminder that a real person can help. */
export function SigningHelpBox() {
  return (
    <aside aria-label="Need help?" data-testid="fa-help" className="rounded-xl border-2 border-portal-navy/20 bg-muted/50 p-4 text-sm space-y-1.5">
      <p className="flex items-center gap-2 font-bold text-portal-navy"><HelpCircle className="h-4 w-4" /> Need help?</p>
      <p>Talk to us or your legal advisor. There is no rush. You do not have to sign until your questions are answered.</p>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-semibold">{SIGNING_CONTACT.name}</span>
        <a className="inline-flex items-center gap-1 underline" href={`tel:${SIGNING_CONTACT.tel}`}><Phone className="h-3.5 w-3.5" /> {SIGNING_CONTACT.phone}</a>
        <a className="inline-flex items-center gap-1 underline break-all" href={`mailto:${SIGNING_CONTACT.email}`}><Mail className="h-3.5 w-3.5" /> {SIGNING_CONTACT.email}</a>
      </p>
    </aside>
  );
}

const WORDS: { word: string; meaning: string }[] = [
  { word: "Franchise Agreement", meaning: "The contract between you and Neuron Garage. It is the same file we emailed you." },
  { word: "Franchisee", meaning: "You, or your LLC. The person or company that will run the camp." },
  { word: "Exhibit", meaning: "An extra page at the end of the agreement. Each exhibit covers one topic." },
  { word: "Geographic Area", meaning: "The area where you will run your Neuron Garage camps. It is written in Exhibit A." },
  { word: "LLC", meaning: "Limited liability company. A business you set up with your state." },
  { word: "Personal Guaranty", meaning: "A personal promise to stand behind what your LLC agrees to in the Franchise Agreement. Exhibit D has the exact words." },
  { word: "Countersign", meaning: "Neuron Garage adds its own signature after everyone else has signed. This is the last step." },
  { word: "FDD", meaning: "Franchise Disclosure Document. The document we emailed you that explains the franchise." },
];

/** Short meanings for the contract words on the signing pages. Closed until the signer opens it. */
export function SigningWords() {
  return (
    <details data-testid="fa-words" className="rounded-xl border p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-portal-navy">What do these words mean?</summary>
      <dl className="mt-3 space-y-2">
        {WORDS.map((w) => <div key={w.word}><dt className="font-semibold inline">{w.word}: </dt><dd className="inline">{w.meaning}</dd></div>)}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">These short meanings are here to help you read. The agreement itself has the exact words.</p>
    </details>
  );
}

/** Shows where the signer is in their own required items. */
export function SigningProgress({ completed, total, current }: { completed: number; total: number; current: number | null }) {
  const done = total > 0 && current === null;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  return (
    <section data-testid="fa-progress" aria-label="Signing progress" className="rounded-xl border-2 border-portal-navy/20 bg-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-portal-navy">{done ? "Your signatures are complete" : `Signature ${current} of ${total}`}</p>
        <p className="text-sm text-muted-foreground">{completed} of {total} done</p>
      </div>
      <div role="progressbar" aria-label="Signatures completed" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed} className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-portal-navy transition-all" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-sm">{done ? "Thank you. There are no more places for you to sign." : "We will take one place at a time. Only the places you need to sign are shown."}</p>
    </section>
  );
}

/** A compact receipt for finished items, without reopening every signature box. */
export function SignedSummary({ items }: { items: { key: string; title: string; when: string }[] }) {
  if (!items.length) return null;
  return (
    <section aria-label="Completed signatures" className="rounded-xl border border-success bg-success/10 p-4 space-y-2" data-testid="fa-signed-summary">
      <h3 className="font-bold text-success">Already signed</h3>
      <ul className="space-y-2">
        {items.map((item) => <li key={item.key} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span><span className="font-semibold">{item.title}</span><br /><span className="text-muted-foreground">{item.when}</span></span></li>)}
      </ul>
    </section>
  );
}

/** Says, once, what typing a name does. */
export function SignatureNote({ name }: { name: string }) {
  return (
    <div data-testid="fa-signature-note" className="rounded-xl border-2 border-portal-navy/20 bg-card p-4 text-sm space-y-1">
      <p className="flex items-center gap-2 font-bold text-portal-navy"><PenLine className="h-4 w-4" /> How signing works</p>
      <p><span className="font-semibold">Typing your full legal name creates your electronic signature.</span> Use your name exactly as shown{name ? <>: <span className="font-semibold">{name}</span></> : null}.</p>
      <p>Each signature is saved for good with that item, so please check the information first. Take your time.</p>
    </div>
  );
}
