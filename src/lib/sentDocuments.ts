/** The exact files a prospect was sent, for the staff download links. Read-only: nothing here changes a record. */

export interface FddSendRow { fdd_file_id: string; file_name: string; issuance_date: string | null; file_sha256: string | null; sent_at: string | null; recipient_email?: string | null }
export interface FddFileRow { id: string; file_name: string; fdd_issuance_date: string | null; file_sha256: string | null; bucket_path: string }
export interface AgreementCopyRow { id: string; status: string; file_name: string; file_sha256: string; bucket_path: string; geographic_area: string; sent_at: string | null; recipient_email?: string | null }

export interface SentFdd {
  fileId: string; fileName: string; issuanceDate: string | null; sha256: string | null;
  /** emailed = saved with a confirmed app email; recorded = the version staff picked for a send made outside the app. */
  source: "emailed" | "recorded"; sentAt: string | null; recipient: string | null;
}

/**
 * Which FDD version was sent. A confirmed app email wins (newest first) because it saved the exact version with the send.
 * With no app email, use the version staff recorded. Never falls back to "the newest FDD".
 */
export function pickFddSent(sends: FddSendRow[], recorded: FddFileRow | null, recordedSentAt: string | null = null): SentFdd | null {
  const latest = [...sends].filter((s) => s.sent_at).sort((a, b) => (a.sent_at! < b.sent_at! ? 1 : -1))[0];
  if (latest) return { fileId: latest.fdd_file_id, fileName: latest.file_name, issuanceDate: latest.issuance_date, sha256: latest.file_sha256, source: "emailed", sentAt: latest.sent_at, recipient: latest.recipient_email ?? null };
  if (recorded) return { fileId: recorded.id, fileName: recorded.file_name, issuanceDate: recorded.fdd_issuance_date, sha256: recorded.file_sha256, source: "recorded", sentAt: recordedSentAt, recipient: null };
  return null;
}

/** The newest finished agreement that was confirmed sent. Prepared, queued and failed copies never count as sent. */
export function pickAgreementSent(copies: AgreementCopyRow[]): AgreementCopyRow | null {
  return [...copies].filter((c) => c.status === "sent" && c.sent_at).sort((a, b) => (a.sent_at! < b.sent_at! ? 1 : -1))[0] ?? null;
}

export async function sha256Hex(data: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await data.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
