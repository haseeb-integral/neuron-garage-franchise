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

export interface SpouseContact {
  /** partnered = married or domestic partner; none = said neither; unknown = we have not been told. */
  status: "partnered" | "none" | "unknown";
  name: string;
  email: string;
  /** Where the email came from: typed by staff, or the prospect's Request for Consideration. */
  emailSource: "staff" | "form" | null;
  /** True when Exhibit B needs a spouse or partner signature and we have no usable email for them. */
  missingEmail: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Who signs Exhibit B as spouse or partner. A staff-typed value always wins over the prospect's form answer. */
export function spouseContact(input: { rfcAnswers?: Record<string, unknown> | null; staffName?: string | null; staffEmail?: string | null }): SpouseContact {
  const a = input.rfcAnswers ?? {};
  const marital = text(a.marital);
  const formPartnered = marital === "Married" || marital === "Domestic partnership";
  const staffEmail = text(input.staffEmail), staffName = text(input.staffName);
  const formEmail = formPartnered ? text(a.partner_email) : "";
  const formName = formPartnered ? text(a.partner_name) : "";
  const status: SpouseContact["status"] = formPartnered || staffEmail || staffName ? "partnered" : marital === "Neither" ? "none" : "unknown";
  const email = EMAIL_RE.test(staffEmail) ? staffEmail : EMAIL_RE.test(formEmail) ? formEmail : "";
  return {
    status, name: staffName || formName, email,
    emailSource: !email ? null : email === staffEmail ? "staff" : "form",
    missingEmail: status === "partnered" && !email,
  };
}
