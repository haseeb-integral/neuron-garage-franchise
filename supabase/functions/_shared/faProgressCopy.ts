// The in-progress signed copy: the exact agreement that was sent, with the signatures saved so far printed in
// place, marked "NOT FINAL" on every page. It is built fresh each time and never stored, so it can never
// replace or be mistaken for the final file that fa-countersign saves.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { franchiseeComponents, linkSignerDone, setupFromPacket, type OtherRole } from './faSigning.ts'
import { FA_FINAL_LAYOUTS, candidateMailingAddress, finalDataFrom, longDenverDay, notFinalNote, signatureRecord, type SignatureRow, type SignerRow } from './faFinalLayout.ts'
import { buildFinalPdf } from './faFinalPdf.ts'

const BUCKET = 'franchise-agreements'
const SIG_COLUMNS = 'signer_id, component, signer_name, signer_title, signed_text, fields, signed_at, email, ip, user_agent, esign_consent_version, esign_consent_at, document_sha256'
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
type Signer = SignerRow & { partnered: boolean | null }

/** Who still has to sign. Neuron Garage always signs last, so it is always on the list. */
export function progressWaitingOn(signers: Signer[], signedBy: (id: string) => string[], franchiseeNeeds: string[]): string[] {
  const out: string[] = []
  for (const s of signers) {
    if (s.role === 'franchisee' && !franchiseeNeeds.every((c) => signedBy(s.id).includes(c))) out.push(`${s.name} (Franchisee)`)
    if ((s.role === 'spouse' || s.role === 'owner') && !linkSignerDone(s.role as OtherRole, s.partnered, signedBy(s.id)))
      out.push(`${s.name} (${s.role === 'spouse' ? 'Spouse or domestic partner' : 'Owner of Franchisee'})`)
  }
  return [...out, 'Neuron Garage Franchise Support, LLC (countersignature, signs last)']
}

export interface ProgressPacket {
  id: string; candidate_id: string; template_id: string; status: string; delivery_id: string | null
  entity: unknown; exhibit_c: unknown; geographic_area: string
}
export type ProgressCopy =
  | { ok: true; pdf: Uint8Array; signers: Signer[]; signatures: SignatureRow[]; documentSha256: string; waitingOn: string[] }
  | { ok: false; reason: 'not_open' | 'not_ready' }

export async function buildProgressCopy(admin: SupabaseClient, packet: ProgressPacket): Promise<ProgressCopy> {
  if (!['sent', 'awaiting_others', 'awaiting_countersign'].includes(packet.status)) return { ok: false, reason: 'not_open' }
  const setup = setupFromPacket(packet.entity, packet.exhibit_c)
  if (!setup || !packet.delivery_id) return { ok: false, reason: 'not_ready' }
  const [{ data: copy }, { data: tpl }, { data: signerRows }, { data: sigRows }, { data: candidate }] = await Promise.all([
    admin.from('fa_deliveries').select('id, bucket_path, file_sha256, template_sha256, page_count, sent_at, status').eq('id', packet.delivery_id).maybeSingle(),
    admin.from('fa_templates').select('version_label').eq('id', packet.template_id).maybeSingle(),
    admin.from('fa_signers').select('id, role, name, email, spouse_of, partnered').eq('packet_id', packet.id).order('created_at'),
    admin.from('fa_signatures').select(SIG_COLUMNS).eq('packet_id', packet.id),
    admin.from('candidates').select('mailing_street, mailing_city, mailing_state, mailing_zip').eq('id', packet.candidate_id).maybeSingle(),
  ])
  if (!copy || copy.status !== 'sent' || !FA_FINAL_LAYOUTS[copy.template_sha256]) return { ok: false, reason: 'not_ready' }
  // Neuron Garage's signature only ever appears on the final file.
  const signers = ((signerRows ?? []) as Signer[]).filter((s) => s.role !== 'franchisor')
  const ids = new Set(signers.map((s) => s.id))
  const signatures = ((sigRows ?? []) as SignatureRow[]).filter((s) => ids.has(s.signer_id))
  if (!signatures.length) return { ok: false, reason: 'not_ready' }
  if (signatures.some((s) => s.document_sha256 !== copy.file_sha256)) throw new Error('a signature does not match the sent copy')

  const { data: file, error } = await admin.storage.from(BUCKET).download(copy.bucket_path)
  if (error || !file) throw new Error('finished copy download failed')
  const source = await file.arrayBuffer()
  if (hex(await crypto.subtle.digest('SHA-256', source)) !== copy.file_sha256) throw new Error('finished copy fingerprint mismatch')

  const data = finalDataFrom(setup, signers, signatures, true, candidateMailingAddress(candidate))
  if (!data) return { ok: false, reason: 'not_ready' }
  const signedBy = (id: string) => signatures.filter((s) => s.signer_id === id).map((s) => s.component)
  const waitingOn = progressWaitingOn(signers, signedBy, franchiseeComponents(setup))
  const madeAt = new Date().toISOString()
  const record = signatureRecord({
    versionLabel: tpl?.version_label ?? 'Franchise Agreement', documentSha256: copy.file_sha256, pageCount: copy.page_count,
    geographicArea: packet.geographic_area, agreementSentAt: copy.sent_at, agreementDate: '', signers, signatures,
    notice: { name: setup.signing_as === 'llc' ? setup.llc_name : data.franchiseeName, address: data.noticeAddress },
    inProgress: { madeAt, waitingOn },
  })
  const pdf = await buildFinalPdf(source, copy.template_sha256, data, record, notFinalNote(longDenverDay(madeAt)))
  if (!pdf) return { ok: false, reason: 'not_ready' }
  return { ok: true, pdf, signers, signatures, documentSha256: copy.file_sha256, waitingOn }
}
