// Countersigning for Neuron Garage, and the fully signed agreement that follows. Staff session only.
// Only the people named in FA_COUNTERSIGNERS may countersign. Every step writes an append-only audit event.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import {
  FA_COUNTERSIGN_STATEMENT, FA_COUNTERSIGN_TITLE, FA_COUNTERSIGN_VERSION, countersignedText, countersignerFor, franchiseeComponents,
  linkSignerDone, setupFromPacket, typedNameMatches, type OtherRole,
} from '../_shared/faSigning.ts'
import { FA_FINAL_LAYOUTS, candidateMailingAddress, finalDataFrom, longDenverDay, signatureRecord, type SignatureRow, type SignerRow } from '../_shared/faFinalLayout.ts'
import { sendSignedCopies, type Actor } from '../_shared/faInvites.ts'
import { buildFinalPdf } from '../_shared/faFinalPdf.ts'

const BUCKET = 'franchise-agreements'
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

const Body = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('countersign'), packet_id: z.string().uuid(),
    typed_name: z.string().trim().min(2).max(160), statement_version: z.string().min(1).max(40),
  }).strict(),
  z.object({ action: z.literal('resend_copies'), packet_id: z.string().uuid() }).strict(),
])
const SIG_COLUMNS = 'signer_id, component, signer_name, signer_title, signed_text, fields, signed_at, email, ip, user_agent, esign_consent_version, esign_consent_at, document_sha256'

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
    const userId = claims?.claims?.sub as string | undefined
    if (cErr || !userId) return json({ error: 'Not signed in' }, 401)
    const admin = createClient(URL_, SERVICE)
    const { data: staff, error: roleError } = await admin.rpc('is_staff', { _user_id: userId })
    if (roleError || !staff) return json({ error: 'Staff only' }, 403)
    // Take the email from the account itself, not from anything the browser sent.
    const { data: account } = await admin.auth.admin.getUserById(userId)
    const actorEmail = account?.user?.email?.toLowerCase() ?? null

    const parsed = Body.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Please check the details and try again.', fields: parsed.error.flatten().fieldErrors }, 400)
    const body = parsed.data
    const actor: Actor = {
      actor_id: userId, actor_email: actorEmail,
      ip: (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || null,
      user_agent: req.headers.get('user-agent')?.slice(0, 500) ?? null,
    }

    const { data: packet } = await admin.from('fa_packets').select('*').eq('id', body.packet_id).maybeSingle()
    if (!packet) return json({ error: 'Agreement not found.' }, 404)
    const log = async (event: string, signerId: string | null, meta: Record<string, unknown>) => {
      const { error } = await admin.from('fa_events').insert({
        event, packet_id: packet.id, candidate_id: packet.candidate_id, template_id: packet.template_id, signer_id: signerId, ...actor, meta,
      })
      if (error) throw new Error(`audit event failed: ${error.code}`)
    }

    if (body.action === 'resend_copies') {
      if (packet.status !== 'completed') return json({ error: 'This agreement is not fully signed yet.' }, 409)
      return json({ copies: await sendSignedCopies(admin, packet.id, actor, 'resend') })
    }

    // ---- countersign ----
    const name = countersignerFor(actorEmail)
    if (!name) return json({ error: 'Only Sam Reed or Kaylie Reed can countersign for Neuron Garage.' }, 403)
    if (packet.status === 'completed') return json({ error: 'This agreement is already fully signed.' }, 409)
    if (packet.status !== 'awaiting_countersign') return json({ error: 'Not everyone has signed yet. Neuron Garage signs last.' }, 409)
    if (body.statement_version !== FA_COUNTERSIGN_VERSION) return json({ error: 'This page is out of date. Please refresh and try again.' }, 409)
    if (!typedNameMatches(body.typed_name, name)) return json({ error: `Please type your full name, ${name}, to countersign.` }, 400)

    const setup = setupFromPacket(packet.entity, packet.exhibit_c)
    if (!setup || !packet.delivery_id) return json({ error: 'This agreement is missing its signing details. Nothing was changed.' }, 409)
    const [{ data: copy }, { data: tpl }, { data: signerRows }, { data: sigRows }, { data: candidate }] = await Promise.all([
      admin.from('fa_deliveries').select('id, bucket_path, file_sha256, template_sha256, page_count, sent_at, status').eq('id', packet.delivery_id).maybeSingle(),
      admin.from('fa_templates').select('version_label').eq('id', packet.template_id).maybeSingle(),
      admin.from('fa_signers').select('id, role, name, email, spouse_of, partnered, status').eq('packet_id', packet.id).order('created_at'),
      admin.from('fa_signatures').select(SIG_COLUMNS).eq('packet_id', packet.id),
      admin.from('candidates').select('mailing_street, mailing_city, mailing_state, mailing_zip').eq('id', packet.candidate_id).maybeSingle(),
    ])
    if (!copy || copy.status !== 'sent' || !FA_FINAL_LAYOUTS[copy.template_sha256])
      return json({ error: 'This agreement version is not set up for the final signed copy. Nothing was changed. Please ask for help.' }, 409)
    const signers = (signerRows ?? []) as (SignerRow & { partnered: boolean | null; status: string })[]
    const before = (sigRows ?? []) as SignatureRow[]

    // Everyone else must be done, and every signature must be on the exact document that is being countersigned.
    const have = (id: string) => before.filter((s) => s.signer_id === id).map((s) => s.component)
    const franchisee = signers.find((s) => s.role === 'franchisee')
    const complete = !!franchisee && franchiseeComponents(setup).every((c) => have(franchisee.id).includes(c))
      && signers.filter((s) => s.role === 'spouse' || s.role === 'owner').every((s) => linkSignerDone(s.role as OtherRole, s.partnered, have(s.id)))
    if (!complete) return json({ error: 'A signature is missing. Nothing was changed. Please ask for help.' }, 409)
    if (before.some((s) => s.document_sha256 !== copy.file_sha256))
      return json({ error: 'A signature does not match this agreement file. Nothing was changed. Please ask for help.' }, 409)

    const { data: file, error: dErr } = await admin.storage.from(BUCKET).download(copy.bucket_path)
    if (dErr || !file) throw new Error('finished copy download failed')
    const source = await file.arrayBuffer()
    if (hex(await crypto.subtle.digest('SHA-256', source)) !== copy.file_sha256) throw new Error('finished copy fingerprint mismatch')

    // The countersigner. If an earlier try stopped half way, the same person carries on; nobody else can.
    let counter = signers.find((s) => s.role === 'franchisor')
    if (counter && counter.email !== actorEmail) return json({ error: `${counter.name} has already started countersigning this agreement.` }, 409)
    if (!counter) {
      const { data: created, error } = await admin.from('fa_signers')
        .insert({ packet_id: packet.id, role: 'franchisor', name, email: actorEmail, title: FA_COUNTERSIGN_TITLE }).select('id, role, name, email, spouse_of, partnered, status').single()
      if (error) {
        if (error.code === '23505') return json({ error: 'Someone else is countersigning this agreement right now. Please refresh.' }, 409)
        throw new Error(`countersigner insert failed: ${error.code}`)
      }
      counter = created as typeof signers[number]
      signers.push(counter)
    }
    const now = new Date().toISOString()
    const date = longDenverDay(now)
    for (const component of ['signature_page', 'exhibit_a'] as const) {
      if (have(counter.id).includes(component)) continue
      const { error } = await admin.from('fa_signatures').insert({
        packet_id: packet.id, signer_id: counter.id, component, signer_name: name, signer_title: FA_COUNTERSIGN_TITLE,
        signed_text: countersignedText(component, { typedName: body.typed_name, name, date, geographicArea: packet.geographic_area }),
        fields: { typed_name: body.typed_name, delivery_id: copy.id, role: 'franchisor' },
        esign_consent_text: FA_COUNTERSIGN_STATEMENT, esign_consent_version: FA_COUNTERSIGN_VERSION, esign_consent_at: now,
        document_sha256: copy.file_sha256, signed_at: now, user_id: userId, email: actorEmail, ip: actor.ip, user_agent: actor.user_agent,
      })
      if (error && error.code !== '23505') throw new Error(`countersignature insert failed: ${error.code}`)
    }

    // Build the fully signed agreement from what is saved, so the file always matches the records.
    const { data: allRows, error: aErr } = await admin.from('fa_signatures').select(SIG_COLUMNS).eq('packet_id', packet.id)
    if (aErr) throw new Error(`signature reload failed: ${aErr.code}`)
    const all = (allRows ?? []) as SignatureRow[]
    const data = finalDataFrom(setup, signers, all, false, candidateMailingAddress(candidate))
    if (!data) throw new Error('final data incomplete')
    const record = signatureRecord({
      versionLabel: tpl?.version_label ?? 'Franchise Agreement', documentSha256: copy.file_sha256, pageCount: copy.page_count,
      geographicArea: packet.geographic_area, agreementSentAt: copy.sent_at, agreementDate: data.agreementDate, signers, signatures: all,
      notice: { name: setup.signing_as === 'llc' ? setup.llc_name : data.franchiseeName, address: data.noticeAddress },
    })
    const pdf = await buildFinalPdf(source, copy.template_sha256, data, record)
    if (!pdf) throw new Error('final layout missing')
    const finalSha = hex(await crypto.subtle.digest('SHA-256', pdf))
    const path = `signed/${packet.candidate_id}/${packet.id}-${crypto.randomUUID().slice(0, 8)}.pdf`
    const { error: uErr } = await admin.storage.from(BUCKET).upload(path, pdf, { contentType: 'application/pdf', upsert: false })
    if (uErr) throw new Error('final copy upload failed')

    const countersignedAt = all.find((s) => s.signer_id === counter!.id && s.component === 'signature_page')?.signed_at ?? now
    const { data: done, error: pErr } = await admin.from('fa_packets')
      .update({ status: 'completed', countersigned_at: countersignedAt, completed_at: new Date().toISOString(), final_pdf_path: path, final_pdf_sha256: finalSha })
      .eq('id', packet.id).eq('status', 'awaiting_countersign').select('*').maybeSingle()
    if (pErr || !done) {
      await admin.storage.from(BUCKET).remove([path])
      if (pErr) throw new Error(`packet completion failed: ${pErr.code}`)
      return json({ error: 'This agreement changed. Please refresh and try again.' }, 409)
    }
    await admin.from('fa_signers').update({ status: 'signed', signed_at: countersignedAt }).eq('id', counter.id)
    await log('countersigned', counter.id, {
      name, title: FA_COUNTERSIGN_TITLE, typed_name: body.typed_name, statement_version: FA_COUNTERSIGN_VERSION,
      agreement_date: data.agreementDate, document_sha256: copy.file_sha256,
    })
    await log('completed', null, { final_pdf_path: path, final_pdf_sha256: finalSha, size_bytes: pdf.byteLength, signatures: all.length, document_sha256: copy.file_sha256 })

    if (packet.prepared_by) {
      const { data: cand } = await admin.from('candidates').select('first_name, last_name').eq('id', packet.candidate_id).maybeSingle()
      await admin.from('notifications').insert({
        user_id: packet.prepared_by, kind: 'fa_completed', title: 'Franchise agreement fully signed',
        message: `${cand?.first_name ?? ''} ${cand?.last_name ?? ''}`.trim() + `: countersigned by ${name}. The signed copy was emailed to every signer.`,
        link: `/candidate-pipeline?candidate=${packet.candidate_id}`,
      })
    }

    // The agreement is signed whether or not an email goes out. Staff can send the copies again from the card.
    let copies: Awaited<ReturnType<typeof sendSignedCopies>> = []
    let copiesError = false
    try { copies = await sendSignedCopies(admin, packet.id, actor, 'first') }
    catch (e) { copiesError = true; console.error('signed copy emails failed', e instanceof Error ? e.message : e) }
    return json({ packet: done, copies, copies_error: copiesError })
  } catch (e) {
    console.error('fa-countersign failed', e instanceof Error ? e.message : e)
    return json({ error: 'Something went wrong. Please refresh and try again.' }, 500)
  }
})
