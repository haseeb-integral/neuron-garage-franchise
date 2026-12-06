import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { spouseContact } from "@/lib/franchiseAgreement";
import { isEmail } from "@/lib/portalForms/logic";

/** Spouse or domestic partner who signs Exhibit B. Staff-typed details win; otherwise the prospect's form answer shows. */
export function SpouseForAgreement({ candidateDbId, editable = false }: { candidateDbId?: string; editable?: boolean }) {
  const qc = useQueryClient();
  const key = ["spouse-for-agreement", candidateDbId];
  const q = useQuery({
    queryKey: key,
    enabled: !!candidateDbId,
    queryFn: async () => {
      const [cand, rfc] = await Promise.all([
        supabase.from("candidates").select("spouse_name, spouse_email").eq("id", candidateDbId!).maybeSingle(),
        supabase.from("candidate_portal_forms").select("answers, status").eq("candidate_id", candidateDbId!).eq("form_key", "rfc").maybeSingle(),
      ]);
      if (cand.error ?? rfc.error) throw cand.error ?? rfc.error;
      const sent = rfc.data && rfc.data.status !== "draft";
      return {
        staffName: cand.data?.spouse_name ?? "", staffEmail: cand.data?.spouse_email ?? "",
        rfcAnswers: sent && rfc.data!.answers && typeof rfc.data!.answers === "object" ? rfc.data!.answers as Record<string, unknown> : null,
      };
    },
  });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (q.data) { setName(q.data.staffName); setEmail(q.data.staffEmail); } }, [q.data]);

  if (!candidateDbId || q.isLoading) return null;
  if (q.isError || !q.data) return <p className="text-xs text-destructive">Spouse or partner details could not be loaded.</p>;
  const c = spouseContact(q.data);
  const dirty = name.trim() !== q.data.staffName || email.trim() !== q.data.staffEmail;
  const badEmail = !!email.trim() && !isEmail(email);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("candidates")
      .update({ spouse_name: name.trim() || null, spouse_email: email.trim().toLowerCase() || null }).eq("id", candidateDbId);
    setSaving(false);
    if (error) { toast.error("Could not save", { description: error.message }); return; }
    toast.success("Spouse or partner details saved");
    await qc.invalidateQueries({ queryKey: key });
  };

  return (
    <div className="rounded-md border p-3 space-y-2" data-testid="spouse-for-agreement">
      <div className="text-xs font-semibold">Spouse or domestic partner (signs Exhibit B)</div>
      {c.status === "none" && <p className="text-sm text-muted-foreground">The prospect's form says they are not married and have no domestic partner.</p>}
      {c.status === "unknown" && <p className="text-sm text-muted-foreground">We do not know yet if the prospect is married or has a domestic partner. If they do, add the name and email here.</p>}
      {c.status === "partnered" && (
        <p className="text-sm">
          <span className="font-medium">{c.name || "Name not given"}</span>
          {c.email && <span className="text-muted-foreground"> · {c.email} · {c.emailSource === "staff" ? "typed by staff" : "from the prospect's form"}</span>}
        </p>
      )}
      {c.missingEmail && (
        <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>We have no email for the spouse or partner. They must sign Exhibit B through their own private link, so please get their email before signing day.</span>
        </p>
      )}
      {editable && (
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <Label htmlFor="fa-spouse-name" className="text-xs">Name</Label>
            <Input id="fa-spouse-name" className="h-8 w-48 text-sm" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder={c.name || "Full name"} />
          </div>
          <div>
            <Label htmlFor="fa-spouse-email" className="text-xs">Email</Label>
            <Input id="fa-spouse-email" type="email" className="h-8 w-60 text-sm" maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} placeholder={c.email || "name@example.com"} />
          </div>
          <Button size="sm" variant="outline" disabled={!dirty || badEmail || saving} onClick={save}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
          </Button>
          {badEmail && <span className="text-xs text-destructive">Enter a valid email address.</span>}
        </div>
      )}
      {editable && <p className="text-xs text-muted-foreground">What you type here is used instead of the prospect's form answer. Leave it empty to use the form answer.</p>}
    </div>
  );
}
