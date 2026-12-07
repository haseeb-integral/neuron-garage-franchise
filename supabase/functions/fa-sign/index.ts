import { agreementWaitGate, waitOverrideRecord } from '../_shared/faSigning.ts'
// The prospect's side of franchise agreement signing. Prospect portal session only.
// Every step writes an append-only audit event; signatures are insert-only.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import {
  FA_COMPONENT_ORDER, FA_SIGN_PAGES, fddEarliestSigningDay, fddWaitOver, franchiseeComponents, otherSigners,
  setupProblems, signedText, typedNameMatches, type FaSetup,
} from '../_shared/faSigning.ts'
import { inviteOtherSigners, notifyReadyToCountersign } from '../_shared/faInvites.ts'

const BUCKET = 'franchise-agreements'
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const str = (max: number) => z.string().trim().max(max)
const Person = z.object({ name: str(120), address: str(300), title: str(120) }).strict()
const Owner = Person.extend({ percent: z.number().min(0).max(100), email: str(200) }).strict()
const Setup = z.object({
  signing_as: z.enum(['llc', 'individual']),
  llc_name: str(200), llc_state: str(2), title: str(120),
  partnered: z.boolean(), spouse_name: str(120), spouse_email: str(200),
  owners: z.array(Owner).max(10), officers: z.array(Person).max(10),
  records_address: str(300), principals: z.array(Person).max(10),
}).strict()
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status') }).strict(),
  z.object({ action: z.literal('save_setup'), setup: Setup }).strict(),
  z.object({ action: z.literal('consent'), consent_text: z.string().min(50).max(5000), consent_version: z.string().min(1).max(20) }).strict(),
  z.object({
    action: z.literal('sign'), component: z.enum(['signature_page', 'exhibit_a', 'exhibit_b', 'exhibit_c', 'exhibit_d']),
    typed_name: str(160).min(2), printed_name: str(160).min(2),
  }).strict(),
])

const longDay = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' })
const denverToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    const URL_ = Deno.env.get('SUPABASE_URL')
    const ANON = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY')
    const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!URL_ || !ANON || !SERVICE) return json({ error: 'Server configuration error' }, 500)
    const auth = req.headers.get('Authorization')
    if (!auth?.startsWith('Bearer ')) return json({ error: 'Missing authorization' }, 401)
    const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: auth } } })
    const { data: claims, error: cErr } = await userClient.auth.getClaims(auth.slice(7))
    const uid = claims?.claims?.sub as string | undefined
    if (cErr || !uid) return json({ error: 'Not signed in' }, 401)
    const userEmail = (claims?.claims?.email as string | undefined) ?? null

    const admin = createClient(URL_, SERVICE)
    const { data: candId } = await admin.rpc('portal_candidate_id', { _user_id: uid })
    if (!candId) return json({ error: 'Prospects only' }, 403)

    const parsed = Body.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Please check the details and try again.', fields: parsed.error.flatten().fieldErrors }, 400)
    const body = parsed.data

    const actor = {
      actor_id: uid, actor_email: userEmail,
      ip: (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || null,
      user_agent: req.headers.get('user-agent')?.slice(0, 500) ?? null,
    }

    const ctx = await load(admin, candId as string)
    if (!ctx) return json({ state: 'none' })
    const { packet, signer } = ctx
    const log = async (event: string, meta: Record<string, unknown> = {}) => {
      const { error } = await admin.from('fa_events').insert({
        event, packet_id: packet.id, candidate_id: packet.candidate_id, template_id: packet.template_id, signer_id: signer.id, ...actor, meta,
      })
      if (error) throw new Error(`audit event failed: ${error.code}`)
    }

    if (body.action === 'status') {
      if (!signer.first_viewed_at && packet.status === 'sent') {
        const { data: first } = await admin.from('fa_signers').update({ status: 'viewed', first_viewed_at: new Date().toISOString() })
          .eq('id', signer.id).is('first_viewed_at', null).select('id').maybeSingle()
        if (first) await log('viewed')
      }
      return json(await view(admin, candId as string, true))
    }

    if (packet.status !== 'sent') return json({ error: 'You have already finished signing. Nothing was changed.' }, 409)

    if (body.action === 'save_setup') {
      if (ctx.signatures.length) return json({ error: 'You have already signed an item, so these answers are locked. Please contact us if something needs to change.' }, 409)
      const setup = body.setup as FaSetup
      const clean: FaSetup = setup.signing_as === 'llc' ? setup
        : { ...setup, llc_name: '', llc_state: '', title: '', owners: [], officers: [], records_address: '', principals: [] }
      if (!clean.partnered) { clean.spouse_name = ''; clean.spouse_email = '' }
      const problems = setupProblems(clean, signer.email)
      if (problems.length) return json({ error: problems[0], problems }, 400)
      const { owners, officers, records_address, principals, ...entity } = clean
      const { data: saved, error } = await admin.from('fa_packets')
        .update({ entity: { ...entity, setup_done_at: new Date().toISOString() }, exhibit_c: { owners, officers, records_address, principals } })
        .eq('id', packet.id).eq('status', 'sent').select('id').maybeSingle()
      if (error) throw new Error(`setup save failed: ${error.code}`)
      if (!saved) return json({ error: 'This agreement changed. Please refresh and try again.' }, 409)
      await log('setup_saved', { setup: clean })
      return json(await view(admin, candId as string, false))
    }

    if (body.action === 'consent') {
      if (!ctx.consent) await log('esign_consented', { consent_text: body.consent_text, consent_version: body.consent_version })
      return json(await view(admin, candId as string, false))
    }

    // sign
    const setup = ctx.setup
    if (!setup) return json({ error: 'Please answer the setup questions first.' }, 400)
    if (!ctx.consent) return json({ error: 'Please agree to electronic records and signatures first.' }, 400)
    const required = franchiseeComponents(setup)
    if (!required.includes(body.component)) return json({ error: 'This item is not yours to sign.' }, 400)
    if (ctx.signatures.some((s) => s.component === body.component)) return json({ error: 'You already signed this item.' }, 409)
    if (!ctx.copy || !FA_SIGN_PAGES[ctx.copy.template_sha256]) return json({ error: 'Your agreement is not ready to sign yet. Please contact us.' }, 409)
    if (!ctx.gates.fdd.ok) return json({ error: ctx.gates.fdd.earliest
      ? `You cannot sign yet. The law requires a waiting period after you receive the FDD. You can sign on or after ${longDay(ctx.gates.fdd.earliest)}.`
      : 'You cannot sign yet. We do not have a record of when you received the FDD. Please contact us.' }, 409)
    if (!ctx.gates.agreement.ok) return json({ error: `You cannot sign yet. You need to have your finished agreement for 7 days. You can sign on or after ${longDay(ctx.gates.agreement.earliest)}.` }, 409)
    if (!typedNameMatches(body.typed_name, signer.name)) return json({ error: `Please type your full legal name, ${signer.name}, to sign.` }, 400)
    if (!typedNameMatches(body.printed_name, signer.name)) return json({ error: `Your printed name should be ${signer.name}.` }, 400)

    const now = new Date()
    const text = signedText(body.component, {
      setup, typedName: body.typed_name, printedName: body.printed_name, date: longDay(denverToday()), geographicArea: packet.geographic_area,
    })
    const llc = setup.signing_as === 'llc'
    const { error: sErr } = await admin.from('fa_signatures').insert({
      packet_id: packet.id, signer_id: signer.id, component: body.component,
      signer_name: body.printed_name, signer_title: llc && body.component !== 'exhibit_d' && body.component !== 'exhibit_b' ? setup.title : null,
      signed_text: text, fields: { typed_name: body.typed_name, setup, geographic_area: packet.geographic_area, delivery_id: ctx.copy.id },
      esign_consent_text: ctx.consent.text, esign_consent_version: ctx.consent.version, esign_consent_at: ctx.consent.at,
      document_sha256: ctx.copy.file_sha256, signed_at: now.toISOString(), user_id: uid, email: signer.email, ip: actor.ip, user_agent: actor.user_agent,
    })
    if (sErr) {
      if (sErr.code === '23505') return json({ error: 'You already signed this item.' }, 409)
      if (sErr.code === 'P0001') return json({ error: 'You cannot sign yet. The waiting period is not over.' }, 409)
      throw new Error(`signature insert failed: ${sErr.code}`)
    }
    await log('signed', { component: body.component, document_sha256: ctx.copy.file_sha256, signer_name: body.printed_name, typed_name: body.typed_name, ...(ctx.waitOverride ? { wait_override: ctx.waitOverride } : {}) })

    const done = new Set([...ctx.signatures.map((s) => s.component), body.component])
    if (required.every((c) => done.has(c))) {
      const others = otherSigners(setup)
      const next = others.length ? 'awaiting_others' : 'awaiting_countersign'
      await admin.from('fa_signers').update({ status: 'signed', signed_at: now.toISOString() }).eq('id', signer.id)
      const { data: moved, error: mErr } = await admin.from('fa_packets').update({ status: next }).eq('id', packet.id).eq('status', 'sent').select('id').maybeSingle()
      if (mErr) throw new Error(`packet advance failed: ${mErr.code}`)
      if (moved) {
        await log('franchisee_completed', { next_status: next, other_signers: others })
        // Each spouse, partner and extra owner now gets their own private link by email.
        if (others.length) await inviteOtherSigners(admin, packet.id, setup, actor)
        else await notifyReadyToCountersign(admin, packet)
      }
    }
    return json(await view(admin, candId as string, false))
  } catch (e) {
    console.error('fa-sign failed', e instanceof Error ? e.message : e)
    return json({ error: 'Something went wrong. Nothing was changed. Please try again.' }, 500)
  }
})

/** Everything about this prospect's open signing, or null when nothing was sent for signing. */
async function load(admin: SupabaseClient, candidateId: string) {
  const { data: packet } = await admin.from('fa_packets').select('*').eq('candidate_id', candidateId)
    .not('status', 'in', '(draft,cancelled)').maybeSingle()
  if (!packet) return null
  const { data: signer } = await admin.from('fa_signers').select('*').eq('packet_id', packet.id).eq('role', 'franchisee').maybeSingle()
  if (!signer) return null
  const [{ data: sigs }, { data: consentRow }, { data: copy }, { data: comp }, { data: cand }, { data: rfc }] = await Promise.all([
    admin.from('fa_signatures').select('component, signed_at, signer_name').eq('signer_id', signer.id).order('signed_at'),
    admin.from('fa_events').select('at, meta').eq('signer_id', signer.id).eq('event', 'esign_consented').order('at').limit(1).maybeSingle(),
    packet.delivery_id
      ? admin.from('fa_deliveries').select('id, bucket_path, file_name, file_sha256, template_sha256, page_count, sent_at, status').eq('id', packet.delivery_id).maybeSingle()
      : Promise.resolve({ data: null }),
    admin.from('candidate_compliance').select('fdd_sent_at, fdd_received_at, compliance_override, override_reason, override_by, override_at').eq('candidate_id', candidateId).maybeSingle(),
    admin.from('candidates').select('first_name, last_name, mailing_street, mailing_city, mailing_state, mailing_zip, spouse_name, spouse_email').eq('id', candidateId).maybeSingle(),
    admin.from('candidate_portal_forms').select('answers').eq('candidate_id', candidateId).eq('form_key', 'rfc').eq('status', 'submitted').maybeSingle(),
  ])
  const entity = (packet.entity ?? {}) as Record<string, unknown>
  const exC = (packet.exhibit_c ?? {}) as Record<string, unknown>
  const setup: FaSetup | null = entity.setup_done_at ? {
    signing_as: entity.signing_as as FaSetup['signing_as'], llc_name: String(entity.llc_name ?? ''), llc_state: String(entity.llc_state ?? ''),
    title: String(entity.title ?? ''), partnered: entity.partnered === true, spouse_name: String(entity.spouse_name ?? ''), spouse_email: String(entity.spouse_email ?? ''),
    owners: (exC.owners ?? []) as FaSetup['owners'], officers: (exC.officers ?? []) as FaSetup['officers'],
    records_address: String(exC.records_address ?? ''), principals: (exC.principals ?? []) as FaSetup['principals'],
  } : null

  const sentCopy = copy && copy.status === 'sent' && copy.sent_at ? copy : null
  let agreementEarliest = ''
  if (sentCopy) {
    const { data: e } = await admin.rpc('fa_earliest_signing_date', { _sent: sentCopy.sent_at })
    agreementEarliest = (e as string | null) ?? ''
  }
  const fddEarliest = fddEarliestSigningDay(comp?.fdd_sent_at, comp?.fdd_received_at)
  const gates = {
    fdd: { ok: comp?.compliance_override === true || fddWaitOver(fddEarliest), earliest: fddEarliest },
    // The admin compliance override skips both waits for this one prospect.
    agreement: agreementWaitGate(agreementEarliest, denverToday(), comp?.compliance_override === true),
  }
  const waitOverride = gates.agreement.overridden ? waitOverrideRecord(comp, agreementEarliest) : null

  // "Is this still right?": what we already know about a spouse or partner. Staff-typed wins over the form.
  const a = (rfc?.answers ?? {}) as Record<string, unknown>
  const formPartnered = a.marital === 'Married' || a.marital === 'Domestic partnership'
  const staffEmail = String(cand?.spouse_email ?? '').trim(), staffName = String(cand?.spouse_name ?? '').trim()
  const address = [cand?.mailing_street, [cand?.mailing_city, cand?.mailing_state].filter(Boolean).join(', '), cand?.mailing_zip].filter(Boolean).join(', ').replace(/, (\d{5})/, ' $1')
  const prefill = {
    address,
    partnered: formPartnered || !!staffEmail || !!staffName ? true : a.marital === 'Neither' ? false : null,
    spouse_name: staffName || (formPartnered ? String(a.partner_name ?? '').trim() : ''),
    spouse_email: staffEmail || (formPartnered ? String(a.partner_email ?? '').trim() : ''),
  }
  const meta = (consentRow?.meta ?? {}) as Record<string, unknown>
  const consent = consentRow ? { at: consentRow.at as string, text: String(meta.consent_text ?? ''), version: String(meta.consent_version ?? '') } : null
  return { packet, signer, signatures: sigs ?? [], consent, copy: sentCopy, setup, gates, prefill, waitOverride }
}

/** What the signing screen needs. Never includes staff notes or other candidates' data. */
async function view(admin: SupabaseClient, candidateId: string, withDocument: boolean) {
  const ctx = await load(admin, candidateId)
  if (!ctx) return { state: 'none' }
  const { packet, signer, signatures, consent, copy, setup, gates, prefill } = ctx
  let document: Record<string, unknown> | null = null
  if (copy) {
    document = { file_name: copy.file_name, sha256: copy.file_sha256, page_count: copy.page_count, pages: FA_SIGN_PAGES[copy.template_sha256] ?? null }
    if (withDocument) {
      const { data: signed } = await admin.storage.from(BUCKET).createSignedUrl(copy.bucket_path, 300)
      document.url = signed?.signedUrl ?? null
    }
  }
  const required = setup ? FA_COMPONENT_ORDER.filter((c) => franchiseeComponents(setup).includes(c)) : []
  return {
    state: 'open',
    packet_status: packet.status,
    countersigned_at: packet.status === 'completed' ? packet.countersigned_at : null,
    geographic_area: packet.geographic_area,
    signer: { name: signer.name, email: signer.email },
    setup, setup_locked: signatures.length > 0 || packet.status !== 'sent',
    prefill, consented_at: consent?.at ?? null,
    required, signed: signatures,
    others: setup ? otherSigners(setup) : [],
    gates, document,
  }
}
