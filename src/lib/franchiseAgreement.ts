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

// ---------------------------------------------------------------------------
// 7-day agreement wait. Mirrors the database rule fa_earliest_signing_date().
// The prospect must hold the finished agreement (Exhibit A filled in) for 7 full
// calendar days. The count starts the day after it was sent, so signing opens on
// day 8. Days are counted in Denver time.
// ---------------------------------------------------------------------------
export const FA_WAIT_DAYS = 7;

const denverDay = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** The Denver calendar day (YYYY-MM-DD) the finished agreement was sent. */
export const agreementSentDay = (sentAt: string) => denverDay(new Date(sentAt));

/** Earliest day (YYYY-MM-DD, Denver) the agreement may be signed, or null with no send time. */
export function agreementEarliestSigningDay(sentAt: string | null | undefined): string | null {
  if (!sentAt) return null;
  const sent = new Date(sentAt);
  if (Number.isNaN(sent.getTime())) return null;
  const day = new Date(`${denverDay(sent)}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + FA_WAIT_DAYS + 1);
  return day.toISOString().slice(0, 10);
}

export function agreementWaitOver(sentAt: string | null | undefined, now: Date = new Date()): boolean {
  const earliest = agreementEarliestSigningDay(sentAt);
  return !!earliest && denverDay(now) >= earliest;
}

/** "2026-12-14" -> "December 14, 2026" */
export const formatAgreementDay = (ymd?: string | null) =>
  ymd ? new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" }) : "";

/** The newest finished agreement confirmed sent to the prospect (from fa_finished_copy_status). */
export interface FinishedCopy {
  geographic_area: string;
  template_sha256: string;
  sent_at: string;
  earliest_signing_date: string;
  wait_over: boolean;
}

const looseArea = (s: string) =>
  s.replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201C\u201D\u2033]/g, '"').replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2026/g, "...").replace(/\s+/g, " ").trim();

/** Why signing cannot open yet because of the finished agreement copy. null means it can. */
export function finishedCopyBlocker(
  copy: FinishedCopy | null | undefined,
  draft: { geographicArea: string; templateSha256?: string | null },
  /** The admin compliance override is on for this prospect: skip only the 7-day count. */
  waitOverridden = false,
): string | null {
  if (!copy) return "Email the finished agreement (with Exhibit A filled in) from Step 2 first. The prospect must have it for 7 days before signing.";
  if (draft.templateSha256 && copy.template_sha256 !== draft.templateSha256)
    return "The agreement version changed after the finished agreement was emailed. Email a new finished agreement from Step 2. The 7 days start again.";
  if (looseArea(copy.geographic_area) !== looseArea(draft.geographicArea))
    return "The Geographic Area is different from the finished agreement that was emailed. Email a new finished agreement from Step 2. The 7 days start again.";
  if (!copy.wait_over && !waitOverridden) return `The prospect must have the finished agreement for 7 days. Signing can open on ${formatAgreementDay(copy.earliest_signing_date)}.`;
  return null;
}

/** Spouses, partners and extra owners sign through a private emailed link. */
export const usesLink = (role: string) => role === "spouse" || role === "owner";

/** One short line for staff about a signer's link email. */
export function inviteNote(s: { invite_status?: string | null; invite_sent_at?: string | null; token_expires_at?: string | null }, now: Date = new Date()): string {
  if (!s.invite_sent_at) return "Link not sent yet";
  if (s.invite_status === "blocked") return "Email blocked (they unsubscribed). Send a new link and copy it to them.";
  if (s.invite_status === "failed") return "Email could not be sent. Send a new link.";
  if (!s.token_expires_at || new Date(s.token_expires_at).getTime() <= now.getTime()) return "Link expired. Send a new link.";
  return `Link emailed ${new Date(s.invite_sent_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

/** One short line for staff about a signer's emailed copy of the fully signed agreement. */
export function copyNote(s: { copy_status?: string | null; copy_sent_at?: string | null }): string {
  if (!s.copy_sent_at) return "signed copy not emailed yet. Use \u201cEmail the signed copy again\u201d.";
  if (s.copy_status === "blocked") return "email blocked (they unsubscribed). Download the signed copy and send it another way.";
  if (s.copy_status !== "sent") return "email could not be sent. Try \u201cEmail the signed copy again\u201d.";
  return `signed copy emailed ${new Date(s.copy_sent_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
}

export interface SigningGates { fdd: { ok: boolean; earliest: string | null }; agreement: { ok: boolean; earliest: string | null } }
/**
 * The one calm message a prospect sees while signing is closed. Display only: the server decides.
 * Shows the later of the two waiting days, so a prospect never sees a day that the other wait still blocks.
 */
export function signingClosedNote(gates: SigningGates): string | null {
  if (gates.fdd.ok && gates.agreement.ok) return null;
  if (!gates.fdd.ok && !gates.fdd.earliest) return "Signing is not open yet. We do not have a record of when you received the FDD. Please contact us so we can fix this.";
  if (!gates.agreement.ok && !gates.agreement.earliest) return "Signing is not open yet. Your finished agreement has not been emailed to you yet. Please contact us.";
  const day = [gates.fdd.earliest, gates.agreement.earliest].filter((d): d is string => !!d).sort().pop();
  return `Signing is not open yet, and that is okay. The law gives you time to read everything first. You can sign on or after ${formatAgreementDay(day)}. Until then, you can read and download your agreement on this page.`;
}
