/** Shared rules and labels for franchise agreement e-signing (staff side). */
export type FaPacketStatus = "draft" | "sent" | "awaiting_others" | "awaiting_countersign" | "completed" | "cancelled";

export const FA_STATUS_LABEL: Record<FaPacketStatus, string> = {
  draft: "Draft — not sent",
  sent: "Sent — waiting on prospect",
  awaiting_others: "Waiting on other signers",
  awaiting_countersign: "Ready to countersign",
  completed: "Fully signed",
  cancelled: "Cancelled",
};

export const FA_SIGNER_ROLE_LABEL: Record<string, string> = {
  franchisee: "Prospect", owner: "Owner", spouse: "Spouse or partner", franchisor: "Neuron Garage",
};
export const FA_SIGNER_STATUS_LABEL: Record<string, string> = { pending: "Not started", viewed: "Viewed", signed: "Signed" };

/** Reasons the agreement cannot be sent yet. Empty list means it can be sent. */
export function sendBlockers(input: { hasActiveVersion: boolean; geographicArea: string; candidateEmail?: string | null }): string[] {
  const out: string[] = [];
  if (!input.hasActiveVersion) out.push("Upload a franchise agreement version first.");
  if (!input.geographicArea.trim()) out.push("Type the Geographic Area for Exhibit A.");
  if (!input.candidateEmail?.trim()) out.push("The candidate needs an email address.");
  return out;
}

/** Only drafts can be edited; anything sent must be cancelled and started again. */
export const isEditable = (status: FaPacketStatus | null | undefined) => !status || status === "draft";
export const canCancel = (status: FaPacketStatus | null | undefined) => !!status && status !== "cancelled" && status !== "completed";

export const shortFingerprint = (sha?: string | null) => (sha ? `${sha.slice(0, 12)}…` : "");
