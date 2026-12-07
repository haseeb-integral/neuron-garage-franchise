// Pure rules for signing the franchise agreement. No imports, so the browser, the tests and the
// server functions all use the same rules.

export type FaComponent = 'signature_page' | 'exhibit_a' | 'exhibit_b' | 'exhibit_c' | 'exhibit_d'
export const FA_COMPONENT_ORDER: FaComponent[] = ['signature_page', 'exhibit_a', 'exhibit_b', 'exhibit_c', 'exhibit_d']

/** PDF page (1-based) where each item is signed, locked to one agreement version by its fingerprint. */
export const FA_SIGN_PAGES: Record<string, Record<FaComponent, number>> = {
  // "2026 Franchise Agreement" (49 pages). The signature page is printed page 40.
  '0374af33e861410839353e163077e1055039183f30767bc8034014c9f703dd0d': {
    signature_page: 44, exhibit_a: 45, exhibit_b: 46, exhibit_c: 47, exhibit_d: 49,
  },
}

export interface FaPerson { name: string; address: string; title: string }
export interface FaOwner extends FaPerson { percent: number; email: string }
export interface FaSetup {
  signing_as: 'llc' | 'individual'
  llc_name: string
  /** Two-letter state where the LLC was formed. Printed on Exhibit D. */
  llc_state: string
  /** The prospect's title in the LLC, e.g. "Sole Member". */
  title: string
  partnered: boolean
  spouse_name: string
  spouse_email: string
  /** Exhibit C (1): every owner. The first row is the prospect. */
  owners: FaOwner[]
  /** Exhibit C (2): officers, directors or managers. */
  officers: FaPerson[]
  /** Exhibit C (3). */
  records_address: string
  /** Exhibit C (4): people working full time on the camp. */
  principals: FaPerson[]
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const t = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const lower = (v: unknown) => t(v).toLowerCase()

/** The items the prospect signs themselves. A spouse or partner signs Exhibit B through their own link. */
export function franchiseeComponents(setup: Pick<FaSetup, 'signing_as' | 'partnered'>): FaComponent[] {
  const out: FaComponent[] = ['signature_page', 'exhibit_a']
  // Not married and no partner: the prospect signs the "not married" line on Exhibit B.
  if (!setup.partnered) out.push('exhibit_b')
  if (setup.signing_as === 'llc') out.push('exhibit_c', 'exhibit_d')
  return out
}

/** Who else must sign before Neuron Garage countersigns. */
export function otherSigners(setup: FaSetup): { role: 'spouse' | 'owner'; name: string; email: string }[] {
  const out: { role: 'spouse' | 'owner'; name: string; email: string }[] = []
  if (setup.partnered) out.push({ role: 'spouse', name: t(setup.spouse_name), email: lower(setup.spouse_email) })
  if (setup.signing_as === 'llc') for (const o of setup.owners.slice(1)) out.push({ role: 'owner', name: t(o.name), email: lower(o.email) })
  return out
}

const personProblems = (rows: FaPerson[], what: string): string[] =>
  rows.some((r) => !t(r.name) || !t(r.address) || !t(r.title)) ? [`Fill in the name, address and title for each ${what}.`] : []

/** What is still missing from the setup questions. Empty list means the setup is complete. */
export function setupProblems(setup: FaSetup, franchiseeEmail: string): string[] {
  const out: string[] = []
  const me = lower(franchiseeEmail)
  if (setup.signing_as !== 'llc' && setup.signing_as !== 'individual') out.push('Choose LLC or your own name.')
  if (setup.partnered) {
    if (!t(setup.spouse_name)) out.push("Type your spouse or partner's name.")
    if (!EMAIL_RE.test(t(setup.spouse_email))) out.push("Type a valid email for your spouse or partner.")
    else if (lower(setup.spouse_email) === me) out.push("Your spouse or partner's email must be different from your own.")
  }
  if (setup.signing_as === 'llc') {
    if (!t(setup.llc_name)) out.push("Type the LLC's legal name.")
    if (!/^[A-Z]{2}$/.test(t(setup.llc_state))) out.push('Choose the state where the LLC was formed.')
    if (!t(setup.title)) out.push('Type your title in the LLC.')
    if (!setup.owners.length) out.push('List every owner of the LLC.')
    out.push(...personProblems(setup.owners, 'owner'))
    if (setup.owners.some((o) => !(Number(o.percent) > 0 && Number(o.percent) <= 100))) out.push('Type the percent each owner owns.')
    else if (setup.owners.length && Math.abs(setup.owners.reduce((s, o) => s + Number(o.percent), 0) - 100) > 0.01) out.push('The owner percents must add up to 100.')
    const others = setup.owners.slice(1)
    if (others.some((o) => !EMAIL_RE.test(t(o.email)))) out.push('Type a valid email for each other owner.')
    else {
      const emails = [me, ...others.map((o) => lower(o.email)), ...(setup.partnered ? [lower(setup.spouse_email)] : [])]
      if (new Set(emails).size !== emails.length) out.push('Each signer needs their own email address.')
    }
    if (!setup.officers.length) out.push('List at least one officer, director or manager.')
    out.push(...personProblems(setup.officers, 'officer, director or manager'))
    if (!t(setup.records_address)) out.push('Type the address where the LLC keeps its records.')
    if (!setup.principals.length) out.push('List at least one person who will work full time on the camp.')
    out.push(...personProblems(setup.principals, 'full-time person'))
  }
  return out
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** The typed signature must start with the signer's first name and end with their last name. */
export function typedNameMatches(typed: string, fullName: string): boolean {
  const parts = norm(fullName).split(' ').filter(Boolean)
  const typedNorm = norm(typed)
  if (parts.length < 2 || !typedNorm) return false
  const first = parts[0], last = parts[parts.length - 1]
  return typedNorm.startsWith(first) && typedNorm.endsWith(last) && typedNorm.length >= first.length + last.length
}

/** Earliest day (YYYY-MM-DD) the FDD wait allows signing. Mirrors enforce_fdd_16_day_rule: later of sent/received + 16. */
export function fddEarliestSigningDay(sentAt: string | null | undefined, receivedAt: string | null | undefined): string | null {
  const days = [sentAt, receivedAt].map((v) => (v ? new Date(v) : null)).filter((d): d is Date => !!d && !Number.isNaN(d.getTime()))
    .map((d) => d.toISOString().slice(0, 10))
  if (!days.length) return null
  const base = new Date(`${days.sort()[days.length - 1]}T12:00:00Z`)
  base.setUTCDate(base.getUTCDate() + 16)
  return base.toISOString().slice(0, 10)
}
export const fddWaitOver = (earliest: string | null, now: Date = new Date()) => !!earliest && now.toISOString().slice(0, 10) >= earliest

/**
 * The 7-day finished-agreement wait, with the admin compliance override.
 * The override only skips the day count. It never stands in for a missing sent copy (no earliest day).
 * Mirrors the database guard enforce_fa_seven_day_wait().
 */
export function agreementWaitGate(earliest: string | null | undefined, today: string, override: boolean) {
  const day = earliest ?? ''
  const waitOver = !!day && today >= day
  return { ok: !!day && (waitOver || override), earliest: day, overridden: !!day && !waitOver && override }
}

export interface ComplianceOverrideRow {
  compliance_override?: boolean | null; override_reason?: string | null; override_by?: string | null; override_at?: string | null
}
/** What gets saved with a send or signature that used the override: who, when, why, and the day skipped. */
export function waitOverrideRecord(comp: ComplianceOverrideRow | null | undefined, earliest: string) {
  if (comp?.compliance_override !== true) return null
  return { reason: comp.override_reason ?? null, set_by: comp.override_by ?? null, set_at: comp.override_at ?? null, earliest_signing_date: earliest }
}

const people = (rows: FaPerson[], withPercent = false) =>
  rows.map((r) => `  - ${t(r.name)} | ${t(r.address)} | ${t(r.title)}${withPercent ? ` | ${Number((r as FaOwner).percent)}%` : ''}`).join('\n')

/** The exact words saved with each signature: what the signer put on that page of the agreement. */
export function signedText(component: FaComponent, input: {
  setup: FaSetup; typedName: string; printedName: string; date: string; geographicArea: string
}): string {
  const { setup, typedName, printedName, date, geographicArea } = input
  const llc = setup.signing_as === 'llc'
  const party = llc ? t(setup.llc_name) : printedName
  const nameAndTitle = llc ? `${printedName}, ${t(setup.title)}` : printedName
  switch (component) {
    case 'signature_page':
      return ['FRANCHISE AGREEMENT - SIGNATURE PAGE', `Franchisee: ${party}`, `(Signature): ${typedName}`,
        `(Print Name and Title, if applicable): ${nameAndTitle}`, `Date: ${date}`].join('\n')
    case 'exhibit_a':
      return ['EXHIBIT A - GEOGRAPHIC AREA', `Description: ${geographicArea}`, `Franchisee: ${party}`, `By: ${typedName}`,
        `Name & Title: ${nameAndTitle}`, `Date: ${date}`].join('\n')
    case 'exhibit_b':
      return ['EXHIBIT B - SPOUSE OR DOMESTIC PARTNER CONSENT',
        'By his or her signature below, Franchisee hereby states that he or she is not married and does not have a legal spouse or domestic partner.',
        `Dated: ${date}`, `Signature: ${typedName}`, `Print Name: ${printedName}`].join('\n')
    case 'exhibit_c':
      return ['EXHIBIT C - INFORMATION REGARDING NON-INDIVIDUAL FRANCHISEES', `Franchisee: ${party}`,
        '(1) Owners (name | address | title | percentage ownership):', people(setup.owners, true),
        '(2) Officers and directors or managers (name | address | title):', people(setup.officers),
        `(3) The address where your records are maintained is: ${t(setup.records_address)}`,
        '(4) Principal officers or partners devoting their full-time efforts to the Franchised Camp (name | address | title):', people(setup.principals),
        `DATE: ${date}`, `Name and Title of Person Completing Exhibit: ${nameAndTitle}`, `Signature: ${typedName}`].join('\n')
    case 'exhibit_d':
      return ["EXHIBIT D - GUARANTY AND ASSUMPTION OF FRANCHISEE'S OBLIGATIONS",
        `Franchisee: ${t(setup.llc_name)}, a(n) ${t(setup.llc_state)} limited liability company`,
        'GUARANTOR', `By: ${typedName}`, `Date: ${date}`, `Print Name: ${printedName}`].join('\n')
  }
}

// ---------------------------------------------------------------------------
// Other signers: a spouse or partner, and each extra LLC owner. They sign through a private link.
// ---------------------------------------------------------------------------
export type OtherRole = 'spouse' | 'owner'
export const FA_LINK_DAYS = 14

/**
 * What a link signer signs. A spouse or partner signs the consent on Exhibit B. An extra owner signs the
 * guaranty on Exhibit D, and the "not married" line on Exhibit B when they have no spouse or partner.
 * null means the owner has not yet said whether they have a spouse or partner.
 */
export function linkSignerComponents(role: OtherRole, partnered: boolean | null | undefined): FaComponent[] | null {
  if (role === 'spouse') return ['exhibit_b']
  if (partnered === null || partnered === undefined) return null
  return partnered ? ['exhibit_d'] : ['exhibit_b', 'exhibit_d']
}

/** True when this link signer has nothing left to sign. */
export function linkSignerDone(role: OtherRole, partnered: boolean | null | undefined, signedComponents: string[]): boolean {
  const need = linkSignerComponents(role, partnered)
  return !!need && need.every((c) => signedComponents.includes(c))
}

export const linkExpired = (expiresAt: string | null | undefined, now: Date = new Date()) =>
  !expiresAt || new Date(expiresAt).getTime() <= now.getTime()

/** A link signer may download the in-progress copy once their own items are signed, while the packet still waits on someone and their link still works. */
export const linkProgressCopyOpen = (done: boolean, packetStatus: string, expiresAt: string | null | undefined, now: Date = new Date()) =>
  done && ['awaiting_others', 'awaiting_countersign'].includes(packetStatus) && !linkExpired(expiresAt, now)

/** The exact words saved with a link signer's signature. */
export function linkSignedText(component: 'exhibit_b' | 'exhibit_d', input: {
  role: OtherRole; typedName: string; printedName: string; date: string
  /** The franchisee as printed on the agreement: the LLC name, or the person's name. */
  franchisee: string; llcName: string; llcState: string
  /** For a spouse or partner: the person they are the spouse or partner of. */
  spouseOfName: string
}): string {
  const { role, typedName, printedName, date } = input
  if (component === 'exhibit_d') {
    return ["EXHIBIT D - GUARANTY AND ASSUMPTION OF FRANCHISEE'S OBLIGATIONS",
      `Franchisee: ${input.llcName}, a(n) ${input.llcState} limited liability company`,
      'GUARANTOR', `By: ${typedName}`, `Date: ${date}`, `Print Name: ${printedName}`].join('\n')
  }
  if (role === 'spouse') {
    return ['EXHIBIT B - SPOUSE OR DOMESTIC PARTNER CONSENT',
      `The undersigned, being the legal spouse or domestic partner of ${input.spouseOfName} (Franchisee, or an owner of Franchisee: ${input.franchisee}), hereby states:`,
      '1) That he or she has read and understands the Neuron Garage Franchise Agreement and the Franchise Disclosure Document; and',
      '2) That he or she consents to the terms and conditions of the Franchise Agreement, including but not limited to those concerning transfer; and',
      '3) That he or she consents to execution of the Franchise Agreement by Franchisee; and',
      "4) That he or she consents to execution of the Guaranty and Assumption of Franchisee's Obligations.",
      `Dated: ${date}`, `Signature: ${typedName}`, `Print Name: ${printedName}`].join('\n')
  }
  return ['EXHIBIT B - SPOUSE OR DOMESTIC PARTNER CONSENT',
    `By his or her signature below, the undersigned, an owner of Franchisee (${input.franchisee}), hereby states that he or she is not married and does not have a legal spouse or domestic partner.`,
    `Dated: ${date}`, `Signature: ${typedName}`, `Print Name: ${printedName}`].join('\n')
}

// ---------------------------------------------------------------------------
// Countersigning by Neuron Garage. Only the people listed here may countersign, each in their own name.
// ---------------------------------------------------------------------------
export const FA_FRANCHISOR = 'NEURON GARAGE FRANCHISE SUPPORT, LLC'
export const FA_COUNTERSIGN_TITLE = 'Member'
/** Staff sign-in email -> the name they countersign under. */
export const FA_COUNTERSIGNERS: Record<string, string> = {
  'sam.reed@neurongarage.com': 'Sam Reed',
  'kaylie.reed@neurongarage.com': 'Kaylie Reed',
  'kaylie@neurongarage.com': 'Kaylie Reed',
}
export const countersignerFor = (email: string | null | undefined): string | null => FA_COUNTERSIGNERS[lower(email)] ?? null

export const FA_COUNTERSIGN_VERSION = 'fa-countersign-v1'
/** What the countersigner agrees to. Saved with their signature. */
export const FA_COUNTERSIGN_STATEMENT =
  'I am signing this Franchise Agreement for Neuron Garage Franchise Support, LLC. I have read the agreement and checked every signature on it. ' +
  'I agree that typing my name is my electronic signature and has the same legal effect as signing on paper. ' +
  'I understand that today becomes the date of the agreement, and that a signed copy will be emailed to every signer.'

/** The exact words saved with each countersignature. */
export function countersignedText(component: 'signature_page' | 'exhibit_a', input: { typedName: string; name: string; date: string; geographicArea: string }): string {
  if (component === 'signature_page') {
    return ['FRANCHISE AGREEMENT - SIGNATURE PAGE', `Franchisor: ${FA_FRANCHISOR}, a Delaware limited liability company`,
      `By: ${input.typedName}`, `Title: ${FA_COUNTERSIGN_TITLE}`, `Date: ${input.date}`, `Date of the Agreement (first page): ${input.date}`].join('\n')
  }
  return ['EXHIBIT A - GEOGRAPHIC AREA', `Description: ${input.geographicArea}`, `Franchisor: ${FA_FRANCHISOR}`, `By: ${input.typedName}`,
    `Name & Title: ${input.name}, ${FA_COUNTERSIGN_TITLE}`, `Date: ${input.date}`].join('\n')
}

/** Rebuild the setup answers from what is saved on the signing. null until the prospect has answered them. */
export function setupFromPacket(entityRaw: unknown, exhibitCRaw: unknown): FaSetup | null {
  const entity = (entityRaw ?? {}) as Record<string, unknown>
  const exC = (exhibitCRaw ?? {}) as Record<string, unknown>
  if (!entity.setup_done_at) return null
  return {
    signing_as: entity.signing_as === 'llc' ? 'llc' : 'individual', llc_name: t(entity.llc_name), llc_state: t(entity.llc_state), title: t(entity.title),
    partnered: entity.partnered === true, spouse_name: t(entity.spouse_name), spouse_email: t(entity.spouse_email),
    owners: (exC.owners ?? []) as FaOwner[], officers: (exC.officers ?? []) as FaPerson[],
    records_address: t(exC.records_address), principals: (exC.principals ?? []) as FaPerson[],
  }
}

/** How long a signer's private download link for the signed agreement works. */
export const FA_COPY_LINK_DAYS = 30
const fileSafe = (name: string) => name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const signedFileName = (franchiseeName: string) => {
  const safe = fileSafe(franchiseeName)
  return `Neuron-Garage-Franchise-Agreement-Signed${safe ? `-${safe}` : ''}.pdf`
}
/** The in-progress copy says "NOT-FINAL" in its name, so it is never confused with the signed agreement. */
export const progressFileName = (franchiseeName: string) => {
  const safe = fileSafe(franchiseeName)
  return `Neuron-Garage-Franchise-Agreement-NOT-FINAL${safe ? `-${safe}` : ''}.pdf`
}
