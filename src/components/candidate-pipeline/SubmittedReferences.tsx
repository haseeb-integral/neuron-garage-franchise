import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Answers } from "@/lib/portalForms/types";

const DETAILS = [["name", "Name"], ["relationship", "Relationship to prospect"], ["email", "Email"], ["phone", "Phone"]] as const;

/** Prospect's submitted references are read-only; the only box staff can type in is the call notes. */
export function SubmittedReferences({ candidateId, data, onField }: {
  candidateId: string;
  data: Record<string, unknown>;
  onField: (key: string, value: string) => void;
}) {
  const query = useQuery({
    queryKey: ["staff-submitted-references", candidateId], staleTime: 0,
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("candidate_portal_signatures")
        .select("form_key,answers_snapshot,signed_at").eq("candidate_id", candidateId)
        .in("form_key", ["references", "rfc"]).order("signed_at", { ascending: false });
      if (error) throw error;
      const source = rows.find((row) => row.form_key === "references") ?? rows.find((row) => Array.isArray((row.answers_snapshot as Answers).references));
      return source ? { source: source.form_key, refs: ((source.answers_snapshot as Answers).references as Answers[] | undefined) ?? [] } : null;
    },
  });
  const refs = query.data?.refs ?? [];
  const count = Math.max(3, refs.length);
  return (
    <div className="space-y-3">
      {query.isPending && <p className="text-sm text-muted-foreground">Loading submitted references…</p>}
      {query.isError && <Button variant="outline" size="sm" onClick={() => query.refetch()}>Retry submitted references</Button>}
      {query.isSuccess && !query.data && <p className="text-sm text-muted-foreground">The prospect has not submitted references yet. Their details will show here once they submit the References form.</p>}
      {query.data?.source === "rfc" && <p className="text-xs text-muted-foreground">These references come from the prospect's earlier Request for Consideration.</p>}
      {Array.from({ length: count }, (_, i) => {
        const n = i + 1;
        const reference = refs[i];
        const notes = (data[`reference_${n}_notes`] as string | undefined) ?? (data[`reference_${n}`] as string | undefined) ?? "";
        return (
          <div key={n} className="rounded-md border bg-background p-3" data-testid={`reference-${n}`}>
            <div className="text-xs font-bold mb-2" style={{ color: "#07142f" }}>Reference #{n}</div>
            {reference ? (
              <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
                {DETAILS.map(([key, label]) => (
                  <div key={key}>
                    <dt className="text-[11px] text-muted-foreground">{label}</dt>
                    <dd className="break-words whitespace-pre-wrap">{String(reference[key] ?? "").trim() || "—"}</dd>
                  </div>
                ))}
              </dl>
            ) : query.isSuccess ? (
              <p className="text-sm text-muted-foreground">Not submitted yet.</p>
            ) : null}
            <div className="mt-3">
              <Label htmlFor={`reference-${n}-notes`} className="text-[11px]" style={{ color: "#526078" }}>Call notes (~20 min call)</Label>
              <Textarea id={`reference-${n}-notes`} value={notes} onChange={(e) => onField(`reference_${n}_notes`, e.target.value)} rows={3} className="mt-1 text-sm" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
