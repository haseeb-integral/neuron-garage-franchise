// Signing by private emailed link, for a spouse, partner or extra owner. No account is needed:
// the caller proves who they are with the secret in their link. Only that signer's own data is returned.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { FA_SIGN_PAGES, linkExpired, linkProgressCopyOpen, linkSignedText, linkSignerComponents, progressFileName, signedFileName, typedNameMatches, type OtherRole } from '../_shared/faSigning.ts'
import { buildProgressCopy } from '../_shared/faProgressCopy.ts'
import { addSigner, advanceIfAllSigned, sha256Hex, type Actor } from '../_shared/faInvites.ts'

const BUCKET = 'franchise-agreements'
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const Token = z.string().regex(/^[0-9a-f]{64}$/)
const str = (max: number) => z.string().trim().max(max)
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status'), token: Token }).strict(),
  z.object({ action: z.literal('signed_copy'), token: Token, download: z.boolean().optional() }).strict(),
  z.object({ action: z.literal('in_progress_copy'), token: Token }).strict(),
  z.object({ action: z.literal('answer_partner'), token: Token, partnered: z.boolean(), spouse_name: str(120).optional(), spouse_email: str(200).optional() }).strict(),
  z.object({ action: z.literal('consent'), token: Token, consent_text: z.string().min(50).max(5000), consent_version: z.string().min(1).max(20) }).strict(),
  z.object({ action: z.literal('sign'), token: Token, component: z.enum(['exhibit_b', 'exhibit_d']), typed_name: str(160).min(2), printed_name: str(160).min(2) }).strict(),
])
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const today = () => new Date().toLocaleDateString('en-US', { timeZone: 'America/Denver', year: 'numeric', month: 'long', day: 'numeric' })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    const URL_ = Deno.env.get('SUPABASE_URL')
    const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!URL_ || !SERVICE) return json({ error: 'Server configuration error' }, 500)
    const parsed = Body.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ state: 'invalid' })
    const body = parsed.data
    const admin = createClient(URL_, SERVICE)

    // The fully signed agreement: a separate private link, sent to every signer after Neuron Garage countersigns.
    if (body.action === 'signed_copy') {
      const hash = await sha256Hex(body.token)
      const { data: who } = await admin.from('fa_signers').select('id, packet_id, role, name, email, copy_token_expires_at').eq('copy_token_hash', hash).maybeSingle()
      if (!who || who.role === 'franchisor') return json({ state: 'invalid' })
      if (linkExpired(who.copy_token_expires_at)) return json({ state: 'expired', signer: { name: who.name } })
      const { data: p } = await admin.from('fa_packets').select('id, candidate_id, template_id, status, countersigned_at, final_pdf_path, final_pdf_sha256').eq('id', who.packet_id).maybeSingle()
      if (!p || p.status !== 'completed' || !p.final_pdf_path) return json({ state: 'invalid' })
      const { data: f } = await admin.from('fa_signers').select('name').eq('packet_id', p.id).eq('role', 'franchisee').maybeSingle()
      const fileName = signedFileName(f?.name ?? '')
      if (!body.download) return json({ state: 'ready', signer: { name: who.name }, agreement_date: p.countersigned_at, file_name: fileName, expires_at: who.copy_token_expires_at })
      const { error: logErr } = await admin.from('fa_events').insert({
        event: 'signed_copy_downloaded', packet_id: p.id, candidate_id: p.candidate_id, template_id: p.template_id, signer_id: who.id,
        actor_id: null, actor_email: who.email,
        ip: (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || null,
        user_agent: req.headers.get('user-agent')?.slice(0, 500) ?? null,
        meta: { method: 'link', final_pdf_sha256: p.final_pdf_sha256, file_name: fileName },
      })
      if (logErr) throw new Error(`audit event failed: ${logErr.code}`)
      const { data: signed, error: uErr } = await admin.storage.from(BUCKET).createSignedUrl(p.final_pdf_path, 120, { download: fileName })
      if (uErr || !signed) throw new Error('signed copy link failed')
      return json({ state: 'ready', url: signed.signedUrl, file_name: fileName })
    }

    const ctx = await load(admin, body.token)
    if (!ctx) return json({ state: 'invalid' })
    const { signer, packet } = ctx
    if (packet.status === 'cancelled') return json({ state: 'cancelled' })
    const actor: Actor = {
      actor_id: null, actor_email: signer.email,
      ip: (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || null,
      user_agent: req.headers.get('user-agent')?.slice(0, 500) ?? null,
    }
    const log = async (event: string, meta: Record<string, unknown> = {}) => {
      const { error } = await admin.from('fa_events').insert({
        event, packet_id: packet.id, candidate_id: packet.candidate_id, template_id: packet.template_id, signer_id: signer.id, ...actor, meta,
      })
      if (error) throw new Error(`audit event failed: ${error.code}`)
    }
    // After this signer finishes, the link shows "you have signed" and, while the packet is still open, offers the in-progress copy.
    const progressFile = progressFileName(ctx.franchiseeName)
    const finished = (signed: unknown, done: boolean = ctx.done) => json({
      state: 'signed', signer: { name: signer.name }, signed,
      in_progress_copy: linkProgressCopyOpen(done, packet.status, signer.token_expires_at) ? { file_name: progressFile } : null,
    })

    // The in-progress copy: only for a signer who has signed all of their own items. Built fresh, never stored, logged each time.
    if (body.action === 'in_progress_copy') {
      const notNow = () => json({ error: 'Your signed copy is not available here right now. Please contact us.' }, 409)
      if (!linkProgressCopyOpen(ctx.done, packet.status, signer.token_expires_at)) return notNow()
      const built = await buildProgressCopy(admin, packet)
      if (!built.ok) return notNow()
      await log('in_progress_copy_downloaded', {
        method: 'link', file_name: progressFile, document_sha256: built.documentSha256, signatures: built.signatures.length,
        waiting_on: built.waitingOn, size_bytes: built.pdf.byteLength,
      })
      return new Response(built.pdf, { headers: { ...corsHeaders, 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } })
    }

    if (ctx.done || packet.status !== 'awaiting_others') return finished(ctx.signatures)
    if (linkExpired(signer.token_expires_at)) return json({ state: 'expired', signer: { name: signer.name } })

    if (body.action === 'status') {
      if (!signer.first_viewed_at) {
        const { data: first } = await admin.from('fa_signers').update({ status: 'viewed', first_viewed_at: new Date().toISOString() })
          .eq('id', signer.id).is('first_viewed_at', null).select('id').maybeSingle()
        if (first) await log('viewed', { via: 'link' })
      }
      return json(await view(admin, body.token, true))
    }

    if (body.action === 'answer_partner') {
      if (signer.role !== 'owner') return json({ error: 'This question is not for you.' }, 400)
      if (signer.partnered !== null) return json({ error: 'You already answered this. Please contact us if it needs to change.' }, 409)
      if (body.partnered) {
        const name = body.spouse_name ?? '', email = (body.spouse_email ?? '').toLowerCase()
        if (!name) return json({ error: "Type your spouse or partner's name." }, 400)
        if (!EMAIL_RE.test(email)) return json({ error: 'Type a valid email for your spouse or partner.' }, 400)
        const { data: all } = await admin.from('fa_signers').select('email').eq('packet_id', packet.id)
        if ((all ?? []).some((s) => s.email.toLowerCase() === email)) return json({ error: 'Each signer needs their own email address.' }, 400)
        const { data: set } = await admin.from('fa_signers').update({ partnered: true }).eq('id', signer.id).is('partnered', null).select('id').maybeSingle()
        if (!set) return json({ error: 'You already answered this.' }, 409)
        await log('owner_partner_answered', { partnered: true, spouse_name: name, spouse_email: email })
        await addSigner(admin, { packetId: packet.id, role: 'spouse', name, email, spouseOf: signer.id }, actor)
      } else {
        const { data: set } = await admin.from('fa_signers').update({ partnered: false }).eq('id', signer.id).is('partnered', null).select('id').maybeSingle()
        if (!set) return json({ error: 'You already answered this.' }, 409)
        await log('owner_partner_answered', { partnered: false })
      }
      return json(await view(admin, body.token, false))
    }

    if (body.action === 'consent') {
      if (!ctx.consent) await log('esign_consented', { consent_text: body.consent_text, consent_version: body.consent_version, via: 'link' })
      return json(await view(admin, body.token, false))
    }

    // sign
    if (!ctx.consent) return json({ error: 'Please agree to electronic records and signatures first.' }, 400)
    const required = linkSignerComponents(signer.role as OtherRole, signer.partnered)
    if (!required) return json({ error: 'Please answer the question about a spouse or partner first.' }, 400)
    if (!required.includes(body.component)) return json({ error: 'This item is not yours to sign.' }, 400)
    if (ctx.signatures.some((s) => s.component === body.component)) return json({ error: 'You already signed this item.' }, 409)
    if (!ctx.copy) return json({ error: 'The agreement is not ready to sign. Please contact us.' }, 409)
    if (!typedNameMatches(body.typed_name, signer.name) || !typedNameMatches(body.printed_name, signer.name))
      return json({ error: `Please type your full legal name, ${signer.name}, to sign. If your name is spelled wrong here, please contact us.` }, 400)

    const now = new Date()
    const text = linkSignedText(body.component, {
      role: signer.role as OtherRole, typedName: body.typed_name, printedName: body.printed_name, date: today(),
      franchisee: ctx.party, llcName: ctx.llcName, llcState: ctx.llcState, spouseOfName: ctx.spouseOfName,
    })
    const { error: sErr } = await admin.from('fa_signatures').insert({
      packet_id: packet.id, signer_id: signer.id, component: body.component, signer_name: body.printed_name, signer_title: null,
      signed_text: text, fields: { typed_name: body.typed_name, role: signer.role, spouse_of: signer.spouse_of, delivery_id: ctx.copy.id, via: 'link' },
      esign_consent_text: ctx.consent.text, esign_consent_version: ctx.consent.version, esign_consent_at: ctx.consent.at,
      document_sha256: ctx.copy.file_sha256, signed_at: now.toISOString(), user_id: null, email: signer.email, ip: actor.ip, user_agent: actor.user_agent,
    })
    if (sErr) {
      if (sErr.code === '23505') return json({ error: 'You already signed this item.' }, 409)
      if (sErr.code === 'P0001') return json({ error: 'You cannot sign yet. The waiting period is not over.' }, 409)
      throw new Error(`signature insert failed: ${sErr.code}`)
    }
    await log('signed', { component: body.component, document_sha256: ctx.copy.file_sha256, signer_name: body.printed_name, typed_name: body.typed_name, via: 'link' })

    const have = [...ctx.signatures.map((s) => s.component), body.component]
    if (required.every((c) => have.includes(c))) {
      // Finished: from now on the link only shows "you have signed".
      await admin.from('fa_signers').update({ status: 'signed', signed_at: now.toISOString() }).eq('id', signer.id)
      await log('signer_completed', { role: signer.role })
      await advanceIfAllSigned(admin, packet.id, actor)
      const { data: sigs } = await admin.from('fa_signatures').select('component, signed_at').eq('signer_id', signer.id).order('signed_at')
      return finished(sigs ?? [], true)
    }
    return json(await view(admin, body.token, false))
  } catch (e) {
    console.error('fa-sign-link failed', e instanceof Error ? e.message : e)
    return json({ error: 'Something went wrong. Nothing was changed. Please try again.' }, 500)
  }
})

async function load(admin: SupabaseClient, token: string) {
  const hash = await sha256Hex(token)
  const { data: signer } = await admin.from('fa_signers').select('*').eq('token_hash', hash).in('role', ['spouse', 'owner']).maybeSingle()
  if (!signer) return null
  const { data: packet } = await admin.from('fa_packets').select('id, candidate_id, template_id, status, entity, exhibit_c, geographic_area, delivery_id').eq('id', signer.packet_id).maybeSingle()
  if (!packet) return null
  const [{ data: sigs }, { data: consentRow }, { data: copy }, { data: people }] = await Promise.all([
    admin.from('fa_signatures').select('component, signed_at').eq('signer_id', signer.id).order('signed_at'),
    admin.from('fa_events').select('at, meta').eq('signer_id', signer.id).eq('event', 'esign_consented').order('at').limit(1).maybeSingle(),
    packet.delivery_id
      ? admin.from('fa_deliveries').select('id, bucket_path, file_name, file_sha256, template_sha256, page_count, status').eq('id', packet.delivery_id).maybeSingle()
      : Promise.resolve({ data: null }),
    admin.from('fa_signers').select('id, role, name').eq('packet_id', packet.id),
  ])
  const entity = (packet.entity ?? {}) as Record<string, unknown>
  const franchiseeName = people?.find((p) => p.role === 'franchisee')?.name ?? ''
  const llc = entity.signing_as === 'llc'
  const llcName = llc ? String(entity.llc_name ?? '') : ''
  const meta = (consentRow?.meta ?? {}) as Record<string, unknown>
  const signatures = sigs ?? []
  const required = linkSignerComponents(signer.role as OtherRole, signer.partnered)
  return {
    signer, packet, signatures,
    consent: consentRow ? { at: consentRow.at as string, text: String(meta.consent_text ?? ''), version: String(meta.consent_version ?? '') } : null,
    copy: copy && copy.status === 'sent' ? copy : null,
    party: llc ? llcName : franchiseeName, franchiseeName, llcName, llcState: llc ? String(entity.llc_state ?? '') : '',
    spouseOfName: signer.spouse_of ? (people?.find((p) => p.id === signer.spouse_of)?.name ?? '') : franchiseeName,
    done: signer.status === 'signed' || (!!required && required.every((c) => signatures.some((s) => s.component === c))),
  }
}

/** Only what this one signer needs to see. No other signer's email, address or ownership details. */
async function view(admin: SupabaseClient, token: string, withDocument: boolean) {
  const ctx = await load(admin, token)
  if (!ctx) return { state: 'invalid' }
  const { signer, copy } = ctx
  let document: Record<string, unknown> | null = null
  if (copy) {
    document = { file_name: copy.file_name, sha256: copy.file_sha256, page_count: copy.page_count, pages: FA_SIGN_PAGES[copy.template_sha256] ?? null }
    if (withDocument) {
      const { data: signed } = await admin.storage.from(BUCKET).createSignedUrl(copy.bucket_path, 300)
      document.url = signed?.signedUrl ?? null
    }
  }
  return {
    state: 'open',
    signer: { name: signer.name, role: signer.role, partnered: signer.partnered },
    franchisee: ctx.party, franchisee_person: ctx.franchiseeName, llc_name: ctx.llcName, llc_state: ctx.llcState, spouse_of_name: ctx.spouseOfName,
    consented_at: ctx.consent?.at ?? null,
    required: linkSignerComponents(signer.role as OtherRole, signer.partnered),
    signed: ctx.signatures,
    expires_at: signer.token_expires_at,
    document,
  }
}
