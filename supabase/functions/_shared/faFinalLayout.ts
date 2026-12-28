// Where each signature is printed on the fully signed franchise agreement, and what goes on the
// Electronic Signature Record at the back. Pure rules: no PDF library here, so the tests and the
// server share them. Placement is locked to one agreement version by its fingerprint.
import { FA_COUNTERSIGN_TITLE, type FaComponent, type FaPerson, type FaOwner, type FaSetup } from './faSigning.ts'

export interface Stamp { page: number; x: number; y: number; text: string; size: number; italic?: boolean }
export type Measure = (text: string, size: number, italic?: boolean) => number
export interface SigLine { typed: string; printed: string; date: string }

export interface FinalData {
  /** The date printed on the first page: the day Neuron Garage countersigned. Empty on an in-progress copy. */
  agreementDate: string
  setup: FaSetup
  /** The prospect's own name. */
  franchiseeName: string
  /** Postal address for the franchisee in Section 15.H (Notices). */
  noticeAddress: string
  franchisee: Partial<Record<FaComponent, SigLine>>
  /** null only on an in-progress copy, before Neuron Garage has signed. */
  countersign: SigLine | null
  /** Spouses and partners who signed the consent on Exhibit B. */
  spouses: (SigLine & { of: string })[]
  /** Extra owners who signed the "not married" line on Exhibit B. */
  unmarriedOwners: SigLine[]
  /** Everyone who signed the guaranty on Exhibit D: the prospect first, then each extra owner. */
  guarantors: SigLine[]
}

export const SEE_RECORD = 'See the Electronic Signature Record at the end of this agreement.'
/** Printed where Neuron Garage signs, on an in-progress copy only. */
export const NOT_SIGNED_YET = 'Not signed yet by Neuron Garage'
/** Printed at the top of every page of an in-progress copy. */
export const notFinalNote = (madeOn: string) => `NOT FINAL. In-progress copy made ${madeOn}. Waiting for other signers and Neuron Garage. This is not the signed agreement.`
const SIZES = [10, 9, 8, 7, 6]

/** Swap characters the PDF font cannot print, so a name never breaks the file. */
export function pdfSafe(input: string): string {
  return String(input ?? '')
    .replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-').replace(/\u2026/g, '...').replace(/[\t\u00A0]/g, ' ')
    .replace(/[^\n\x20-\x7E\xA1-\xFF]/g, '?')
}

export const longDenverDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Denver', year: 'numeric', month: 'long', day: 'numeric' })

export interface CandidateMailingRow {
  mailing_street?: unknown; mailing_city?: unknown; mailing_state?: unknown; mailing_zip?: unknown
}
/** Format the candidate card's mailing address for the notices block. */
export function candidateMailingAddress(row: CandidateMailingRow | null | undefined): string {
  const t = (v: unknown) => typeof v === 'string' ? v.trim() : ''
  const cityState = [t(row?.mailing_city), t(row?.mailing_state)].filter(Boolean).join(', ')
  return [t(row?.mailing_street), cityState, t(row?.mailing_zip)].filter(Boolean).join(', ')
    .replace(/, (\d{5}(?:-\d{4})?)$/, ' $1')
}

/** Break text into rows no wider than the space. A single word that is too wide is cut by characters. */
export function wrapText(text: string, width: number, size: number, measure: Measure): string[] {
  const rows: string[] = []
  for (const paragraph of pdfSafe(text).split('\n')) {
    let words = paragraph.split(' ').filter(Boolean)
    let current = ''
    if (!words.length) { rows.push(''); continue }
    while (words.length) {
      const next = current ? `${current} ${words[0]}` : words[0]
      if (measure(next, size) <= width) { current = next; words.shift(); continue }
      if (current) { rows.push(current); current = ''; continue }
      let cut = words[0].length - 1
      while (cut > 1 && measure(words[0].slice(0, cut), size) > width) cut--
      rows.push(words[0].slice(0, cut)); words = [words[0].slice(cut), ...words.slice(1)]
    }
    if (current) rows.push(current)
  }
  return rows
}

type Slot = { page: number; x: number; y: number; width: number }
const sig = (typed: string) => `/s/ ${typed}`

/** One line of text in a blank. Shrinks to fit; if it still cannot fit, points to the Signature Record. */
function fit(out: Stamp[], slot: Slot, raw: string, measure: Measure, italic = false) {
  const text = pdfSafe(raw).replace(/\n/g, ' ').trim()
  if (!text) return
  for (const size of SIZES) {
    if (measure(text, size, italic) <= slot.width) { out.push({ page: slot.page, x: slot.x, y: slot.y, text, size, italic }); return }
  }
  out.push({ page: slot.page, x: slot.x, y: slot.y, text: 'See Signature Record', size: 6 })
}

/** A small table: each row is up to two lines per cell. If it does not fit, one note points to the Signature Record. */
function table(out: Stamp[], page: number, cols: { x: number; width: number }[], startY: number, rows: string[][], measure: Measure) {
  const SIZE = 7, PITCH = 20.3, CAPACITY = 3
  const cells = rows.map((r) => r.map((c, i) => wrapText(c, cols[i].width, SIZE, measure)))
  if (rows.length > CAPACITY || cells.some((r) => r.some((c) => c.length > 2))) {
    out.push({ page, x: cols[0].x, y: startY, text: SEE_RECORD, size: 8 })
    return
  }
  cells.forEach((r, ri) => r.forEach((lines, ci) => lines.forEach((text, li) => {
    if (text) out.push({ page, x: cols[ci].x, y: startY - ri * PITCH - li * 7.5, text, size: SIZE })
  })))
}

const person = (p: FaPerson) => [p.name, p.address, p.title]

/** "2026 Franchise Agreement" (49 pages). Pages are zero-based; x and y are PDF points for the text baseline. */
function layout2026(d: FinalData, measure: Measure): Stamp[] {
  const out: Stamp[] = []
  const llc = d.setup.signing_as === 'llc'
  const party = llc ? d.setup.llc_name : d.franchiseeName
  const nameAndTitle = (s: SigLine) => (llc ? `${s.printed}, ${d.setup.title}` : s.printed)
  const put = (page: number, x: number, y: number, width: number, text: string, italic = false) => fit(out, { page, x, y, width }, text, measure, italic)

  // First page of the agreement text (page 5): the date, who the franchisee is, and the kind of franchisee.
  put(4, 410, 656.5, 84, d.agreementDate)
  put(4, 109, 551.4, 155, party)
  out.push({ page: 4, x: 114.5, y: llc ? 474.1 : 525.7, text: 'X', size: 10 })
  if (llc) put(4, 353, 474.1, 105, d.setup.llc_state)

  // Section 15.H, Notices: the franchisee's name and postal address in the three blank rows.
  const noticeText = [party, d.noticeAddress].filter(Boolean).join('\n')
  const noticeY = [398.6, 384.7, 370.9]
  const notice = [10, 9, 8, 7, 6].map((size) => ({ size, rows: wrapText(noticeText, 200, size, measure) }))
    .find((r) => r.rows.length <= 3)
  if (notice) notice.rows.forEach((text, i) => { if (text) out.push({ page: 34, x: 198, y: noticeY[i], text, size: notice.size }) })
  else put(34, 198, noticeY[0], 200, SEE_RECORD)

  // The transfer paragraph's agreement date (printed page 36). It stays empty until countersigning.
  put(39, 292, 653.5, 82, d.agreementDate)

  // Signature page (printed page 40).
  if (d.countersign) {
    put(43, 313, 601.3, 203, sig(d.countersign.typed), true)
    put(43, 323, 573.7, 195, FA_COUNTERSIGN_TITLE)
    put(43, 323, 546.1, 195, d.countersign.date)
  } else put(43, 313, 601.3, 203, NOT_SIGNED_YET)
  const sp = d.franchisee.signature_page
  if (sp) {
    put(43, 294, 490.9, 225, party)
    put(43, 294, 463.3, 225, sig(sp.typed), true)
    put(43, 294, 421.8, 225, nameAndTitle(sp))
    put(43, 323, 380.5, 195, sp.date)
  }

  // Exhibit A.
  if (d.countersign) {
    put(44, 103, 410.5, 195, sig(d.countersign.typed), true)
    put(44, 160, 384.6, 145, `${d.countersign.printed}, ${FA_COUNTERSIGN_TITLE}`)
    put(44, 115, 358.9, 180, d.countersign.date)
  } else put(44, 103, 410.5, 195, NOT_SIGNED_YET)
  const ea = d.franchisee.exhibit_a
  if (ea) {
    put(44, 314.6, 438.1, 225, party)
    put(44, 335, 412.2, 200, sig(ea.typed), true)
    put(44, 391, 386.5, 148, nameAndTitle(ea))
    put(44, 347, 360.6, 190, ea.date)
  }

  // Exhibit B. The form has one consent block and one "not married" block. More signers go underneath.
  const blockB = (y: number, s: SigLine) => {
    put(45, 108, y, 138, s.date)
    put(45, 347, y, 161, sig(s.typed), true)
    put(45, 355, y - 25.9, 155, s.printed)
  }
  const [firstSpouse, ...moreSpouses] = d.spouses
  if (firstSpouse) blockB(446.5, firstSpouse)
  const unmarried = [...(d.franchisee.exhibit_b ? [{ ...d.franchisee.exhibit_b, owner: false }] : []), ...d.unmarriedOwners.map((s) => ({ ...s, owner: true }))]
  const [firstUnmarried, ...moreUnmarried] = unmarried
  if (firstUnmarried) blockB(355.3, firstUnmarried)
  const extras = [
    ...moreSpouses.map((s) => ({ s, label: `Spouse or domestic partner of ${s.of}. States and consents to items 1) to 4) above.` })),
    ...moreUnmarried.map((s) => ({ s, label: 'Owner of Franchisee. States that he or she is not married and does not have a legal spouse or domestic partner.' })),
  ]
  // The first spouse block on the form does not say whose spouse it is; add it when there is more than one.
  if (firstSpouse && moreSpouses.length) out.push({ page: 45, x: 288, y: 408, text: pdfSafe(`(Spouse or domestic partner of ${firstSpouse.of})`), size: 7 })
  if (firstUnmarried?.owner) out.push({ page: 45, x: 288, y: 316, text: '(Signed by an owner of Franchisee)', size: 7 })
  if (extras.length) {
    put(45, 72, 298, 468, 'More signers on this exhibit (signed electronically):')
    extras.slice(0, 8).forEach(({ s, label }, i) => {
      const y = 284 - i * 26
      put(45, 72, y, 468, label)
      put(45, 72, y - 10, 468, `Dated: ${s.date}     Signature: ${sig(s.typed)}     Print Name: ${s.printed}`)
    })
    if (extras.length > 8) put(45, 72, 284 - 8 * 26, 468, SEE_RECORD)
  }

  if (llc) {
    // Exhibit C.
    table(out, 46, [{ x: 77, width: 112 }, { x: 193, width: 113 }, { x: 311, width: 112 }, { x: 427, width: 80 }], 578,
      d.setup.owners.map((o: FaOwner) => [...person(o), `${Number(o.percent)}%`]), measure)
    table(out, 46, [{ x: 123, width: 155 }, { x: 285, width: 178 }, { x: 469, width: 72 }], 449, d.setup.officers.map(person), measure)
    const recordsY = [348.1, 334.4, 320.5]
    const records = [10, 8].map((size) => ({ size, rows: wrapText(d.setup.records_address, 280, size, measure) })).find((r) => r.rows.length <= 3)
    if (records) records.rows.forEach((text, i) => { if (text) out.push({ page: 46, x: 180, y: recordsY[i], text, size: records.size }) })
    else out.push({ page: 46, x: 180, y: recordsY[0], text: 'See Signature Record', size: 8 })
    table(out, 46, [{ x: 123, width: 155 }, { x: 285, width: 178 }, { x: 469, width: 72 }], 228, d.setup.principals.map(person), measure)
    const ec = d.franchisee.exhibit_c
    if (ec) {
      put(46, 111, 152.7, 138, ec.date)
      put(46, 324, 152.7, 206, nameAndTitle(ec))
      put(46, 324, 105.7, 206, sig(ec.typed), true)
    }

    // Exhibit D: who the franchisee is (page D-1), then each guarantor (page D-3).
    put(47, 162, 561.7, 102, d.setup.llc_name)
    put(47, 295, 561.7, 132, `${d.setup.llc_state} limited liability company`)
    d.guarantors.forEach((g, i) => {
      if (i < 2) {
        const y = 525.9 - i * 51.6
        put(48, 91, y, 250, sig(g.typed), true)
        put(48, 391, y, 143, g.date)
        put(48, 179, y - 14.1, 160, g.printed)
      } else {
        // The form prints two guarantor blocks. More guarantors are added below in the same shape.
        const y = 474.3 - (i - 1) * 46
        put(48, 72, y, 270, `By: ${sig(g.typed)}`, true)
        put(48, 360, y, 175, `Date: ${g.date}`)
        put(48, 90, y - 14.1, 250, `Print Name: ${g.printed}`)
      }
    })
  }
  return out
}

export const FA_FINAL_LAYOUTS: Record<string, (d: FinalData, measure: Measure) => Stamp[]> = {
  '0374af33e861410839353e163077e1055039183f30767bc8034014c9f703dd0d': layout2026,
}

// ---------------------------------------------------------------------------
// Turning saved signatures into what gets printed.
// ---------------------------------------------------------------------------
export interface SignerRow { id: string; role: string; name: string; email: string; spouse_of?: string | null }
export interface SignatureRow {
  signer_id: string; component: string; signer_name: string; signer_title?: string | null; signed_text: string
  fields?: Record<string, unknown> | null; signed_at: string; email: string; ip?: string | null; user_agent?: string | null
  esign_consent_version: string; esign_consent_at: string; document_sha256: string
}

const line = (s: SignatureRow): SigLine => ({ typed: String(s.fields?.typed_name ?? s.signer_name), printed: s.signer_name, date: longDenverDay(s.signed_at) })

/**
 * null when the countersignature or the prospect is missing, so nothing half-signed can be printed as final.
 * inProgress is only for the marked "not final" copy: it allows a missing countersignature and leaves the agreement date blank.
 */
export function finalDataFrom(setup: FaSetup, signers: SignerRow[], signatures: SignatureRow[], inProgress = false, mailingAddress = ''): FinalData | null {
  const byId = new Map(signers.map((s) => [s.id, s]))
  const franchiseeSigner = signers.find((s) => s.role === 'franchisee')
  const ordered = [...signatures].sort((a, b) => a.signed_at.localeCompare(b.signed_at))
  const counter = ordered.find((s) => byId.get(s.signer_id)?.role === 'franchisor' && s.component === 'signature_page')
  if (!franchiseeSigner || (!counter && !inProgress)) return null
  const franchisee: FinalData['franchisee'] = {}
  const spouses: FinalData['spouses'] = [], unmarriedOwners: SigLine[] = [], ownerGuarantors: SigLine[] = []
  for (const s of ordered) {
    const signer = byId.get(s.signer_id)
    if (!signer) continue
    if (signer.role === 'franchisee') franchisee[s.component as FaComponent] = line(s)
    else if (signer.role === 'spouse' && s.component === 'exhibit_b')
      spouses.push({ ...line(s), of: (signer.spouse_of ? byId.get(signer.spouse_of)?.name : null) ?? franchiseeSigner.name })
    else if (signer.role === 'owner' && s.component === 'exhibit_b') unmarriedOwners.push(line(s))
    else if (signer.role === 'owner' && s.component === 'exhibit_d') ownerGuarantors.push(line(s))
  }
  return {
    agreementDate: counter ? longDenverDay(counter.signed_at) : '', setup, franchiseeName: franchiseeSigner.name,
    noticeAddress: setup.signing_as === 'llc' ? setup.records_address : mailingAddress,
    franchisee, countersign: counter ? line(counter) : null,
    spouses, unmarriedOwners, guarantors: [...(franchisee.exhibit_d ? [franchisee.exhibit_d] : []), ...ownerGuarantors],
  }
}

// ---------------------------------------------------------------------------
// The Electronic Signature Record: pages added after the agreement that list every signature in full.
// ---------------------------------------------------------------------------
export interface RecordLine { text: string; style: 'title' | 'heading' | 'body' | 'quote' | 'gap' }
const ROLE: Record<string, string> = { franchisee: 'Franchisee', owner: 'Owner of Franchisee', spouse: 'Spouse or domestic partner', franchisor: 'Franchisor (Neuron Garage Franchise Support, LLC)' }
const ITEM: Record<string, string> = {
  signature_page: 'Signature page', exhibit_a: 'Exhibit A: Geographic Area', exhibit_b: 'Exhibit B: Spouse or Domestic Partner Consent',
  exhibit_c: 'Exhibit C: Information Regarding Non-Individual Franchisees', exhibit_d: "Exhibit D: Guaranty and Assumption of Franchisee's Obligations",
}
const stamp = (iso: string) =>
  `${new Date(iso).toLocaleString('en-US', { timeZone: 'America/Denver', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' })} (${new Date(iso).toISOString()})`

export function signatureRecord(input: {
  versionLabel: string; documentSha256: string; pageCount: number; geographicArea: string; agreementSentAt: string | null
  agreementDate: string; signers: SignerRow[]; signatures: SignatureRow[]
  /** Section 15.H details, also kept here when the printed block needs the long-text fallback. */
  notice?: { name: string; address: string }
  /** Only for the marked in-progress copy: when it was made and who still has to sign. */
  inProgress?: { madeAt: string; waitingOn: string[] }
}): RecordLine[] {
  const byId = new Map(input.signers.map((s) => [s.id, s]))
  const out: RecordLine[] = [
    { text: input.inProgress ? 'Electronic Signature Record - NOT FINAL' : 'Electronic Signature Record', style: 'title' },
    { text: 'Neuron Garage Franchise Agreement', style: 'heading' },
    ...(input.inProgress ? [
      { text: `This is an in-progress copy made on ${stamp(input.inProgress.madeAt)}. It is not the signed agreement. The agreement is final only after every person below has signed and Neuron Garage has countersigned.`, style: 'body' as const },
      { text: `Still waiting for: ${input.inProgress.waitingOn.join('; ') || 'Neuron Garage Franchise Support, LLC (countersignature)'}`, style: 'body' as const },
      { text: '', style: 'gap' as const },
    ] : []),
    { text: `Agreement version: ${input.versionLabel}`, style: 'body' },
    { text: `Date of the Agreement: ${input.agreementDate || 'Not set yet. It will be the day Neuron Garage countersigns.'}`, style: 'body' },
    { text: `Geographic Area (Exhibit A): ${input.geographicArea}`, style: 'body' },
    ...(input.notice?.address ? [
      { text: `Notice recipient (Section 15.H): ${input.notice.name}`, style: 'body' as const },
      { text: `Notice address: ${input.notice.address}`, style: 'body' as const },
    ] : []),
    { text: `Document every signer was shown: ${input.pageCount} pages, SHA-256 fingerprint ${input.documentSha256}`, style: 'body' },
    ...(input.agreementSentAt ? [{ text: `That document was emailed to the franchisee on ${stamp(input.agreementSentAt)}`, style: 'body' as const }] : []),
    { text: 'The pages before this record are that same document. The names, dates and details printed on them in blue come from the electronic signatures listed below. Each person signed by typing their full legal name after agreeing to use electronic records and signatures.', style: 'body' },
    { text: '', style: 'gap' },
  ]
  const ordered = [...input.signatures].sort((a, b) => a.signed_at.localeCompare(b.signed_at))
  ordered.forEach((s, i) => {
    const signer = byId.get(s.signer_id)
    out.push(
      { text: `${i + 1}. ${ITEM[s.component] ?? s.component}`, style: 'heading' },
      { text: `Signed by: ${s.signer_name}${s.signer_title ? `, ${s.signer_title}` : ''} (${ROLE[signer?.role ?? ''] ?? 'Signer'})`, style: 'body' },
      { text: `Typed signature: ${String(s.fields?.typed_name ?? s.signer_name)}`, style: 'body' },
      { text: `Email: ${s.email}`, style: 'body' },
      { text: `Signed at: ${stamp(s.signed_at)}`, style: 'body' },
      { text: `Internet address: ${s.ip || 'not recorded'}`, style: 'body' },
      { text: `Device: ${(s.user_agent || 'not recorded').slice(0, 200)}`, style: 'body' },
      { text: `Agreed to electronic signing: ${stamp(s.esign_consent_at)} (notice ${s.esign_consent_version})`, style: 'body' },
      { text: `Fingerprint of the document signed: ${s.document_sha256}`, style: 'body' },
      { text: 'What was signed:', style: 'body' },
      ...s.signed_text.split('\n').map((text) => ({ text, style: 'quote' as const })),
      { text: '', style: 'gap' },
    )
  })
  return out
}
