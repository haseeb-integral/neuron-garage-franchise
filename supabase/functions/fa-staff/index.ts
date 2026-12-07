import { waitOverrideRecord } from '../_shared/faSigning.ts'
// Staff-only actions for franchise agreement e-signing. Every change writes an append-only audit event.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1'
import { inviteSigner } from '../_shared/faInvites.ts'
import { EXHIBIT_A_LAYOUTS, EXHIBIT_A_MAX_CHARS, normalizeArea, placeExhibitA } from './exhibitALayout.ts'

const BUCKET = 'franchise-agreements'
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const Body = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('register_template'),
    bucket_path: z.string().regex(/^templates\/[A-Za-z0-9._\/-]{1,200}\.pdf$/),
    file_name: z.string().trim().min(1).max(200),
    version_label: z.string().trim().min(1).max(80),
  }).strict(),
  z.object({
    action: z.literal('save_draft'),
    candidate_id: z.string().uuid(),
    template_id: z.string().uuid(),
    geographic_area: z.string().trim().max(4000),
  }).strict(),
  z.object({
    action: z.literal('prepare_finished_copy'),
    candidate_id: z.string().uuid(),
    geographic_area: z.string().trim().min(1).max(EXHIBIT_A_MAX_CHARS),
  }).strict(),
  z.object({ action: z.literal('send'), packet_id: z.string().uuid() }).strict(),
  z.object({ action: z.literal('resend_link'), signer_id: z.string().uuid() }).strict(),
  z.object({ action: z.literal('cancel'), packet_id: z.string().uuid(), reason: z.string().trim().min(3).max(500) }).strict(),
])

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    const URL_ = Deno.env.get('SUPABASE_URL')
    const ANON = Deno.env.get('SUPABASE_ANON_KEY')
    const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!URL_ || !ANON || !SERVICE) return json({ error: 'Server configuration error' }, 500)

    const auth = req.headers.get('Authorization')
    if (!auth?.startsWith('Bearer ')) return json({ error: 'Missing authorization' }, 401)
    const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: auth } } })
    const { data: claims, error: cErr } = await userClient.auth.getClaims(auth.slice(7))
    const userId = claims?.claims?.sub
    if (cErr || !userId) return json({ error: 'Not signed in' }, 401)
    const admin = createClient(URL_, SERVICE)
    const { data: staff, error: roleError } = await admin.rpc('is_staff', { _user_id: userId })
    if (roleError || !staff) return json({ error: 'Staff only' }, 403)
    const actorEmail = (claims.claims.email as string | undefined) ?? null

    const parsed = Body.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Please check the details and try again.', fields: parsed.error.flatten().fieldErrors }, 400)
    const body = parsed.data

    const actor = {
      actor_id: userId, actor_email: actorEmail,
      ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      user_agent: req.headers.get('user-agent')?.slice(0, 500) ?? null,
    }
    const log = async (event: string, row: Record<string, unknown>, meta: Record<string, unknown> = {}) => {
      const { error } = await admin.from('fa_events').insert({ event, ...row, ...actor, meta })
      if (error) throw new Error(`audit event failed: ${error.code}`)
    }

    if (body.action === 'register_template') {
      const { data: file, error: dErr } = await admin.storage.from(BUCKET).download(body.bucket_path)
      if (dErr || !file) return json({ error: 'The uploaded file could not be found. Please upload it again.' }, 404)
      const bytes = await file.arrayBuffer()
      const head = new TextDecoder().decode(new Uint8Array(bytes.slice(0, 5)))
      if (head !== '%PDF-') return json({ error: 'That file is not a PDF.' }, 400)
      let pageCount = 0
      try {
        pageCount = (await PDFDocument.load(bytes, { ignoreEncryption: true })).getPageCount()
      } catch {
        return json({ error: 'That PDF could not be read. Please export it again and retry.' }, 400)
      }
      const sha = hex(await crypto.subtle.digest('SHA-256', bytes))
      const { data: tpl, error: iErr } = await admin.from('fa_templates').insert({
        version_label: body.version_label, file_name: body.file_name, bucket_path: body.bucket_path,
        file_sha256: sha, page_count: pageCount, size_bytes: bytes.byteLength,
        uploaded_by: userId, uploaded_by_email: actorEmail,
      }).select('*').single()
      if (iErr) {
        if (iErr.code === '23505') return json({ error: 'This file is already saved as a version.' }, 409)
        throw new Error(`template insert failed: ${iErr.code}`)
      }
      // Only the newest version is offered for new signings. Older ones stay for history.
      const { error: rErr } = await admin.from('fa_templates')
        .update({ is_active: false, retired_at: new Date().toISOString() })
        .eq('is_active', true).neq('id', tpl.id)
      if (rErr) throw new Error(`template retire failed: ${rErr.code}`)
      await log('template_uploaded', { template_id: tpl.id }, { version_label: tpl.version_label, file_name: tpl.file_name, file_sha256: sha, page_count: pageCount })
      return json({ template: tpl })
    }

    if (body.action === 'save_draft') {
      const { data: tpl } = await admin.from('fa_templates').select('id,file_sha256,is_active,version_label').eq('id', body.template_id).maybeSingle()
      if (!tpl || !tpl.is_active) return json({ error: 'Pick the current agreement version.' }, 400)
      const { data: cand } = await admin.from('candidates').select('id').eq('id', body.candidate_id).maybeSingle()
      if (!cand) return json({ error: 'Candidate not found.' }, 404)
      const { data: open } = await admin.from('fa_packets').select('id,status').eq('candidate_id', body.candidate_id).neq('status', 'cancelled').maybeSingle()
      if (open && open.status !== 'draft') return json({ error: 'This agreement was already sent. Cancel it to make changes.' }, 409)
      const values = { template_id: tpl.id, template_sha256: tpl.file_sha256, geographic_area: body.geographic_area }
      if (open) {
        const { data: saved, error } = await admin.from('fa_packets').update(values).eq('id', open.id).eq('status', 'draft').select('*').maybeSingle()
        if (error) throw new Error(`draft update failed: ${error.code}`)
        if (!saved) return json({ error: 'This agreement changed. Please refresh and try again.' }, 409)
        await log('draft_updated', { packet_id: saved.id, candidate_id: saved.candidate_id, template_id: tpl.id }, { geographic_area: body.geographic_area, version_label: tpl.version_label })
        return json({ packet: saved })
      }
      const { data: created, error } = await admin.from('fa_packets')
        .insert({ candidate_id: body.candidate_id, ...values, prepared_by: userId, prepared_by_email: actorEmail }).select('*').single()
      if (error) {
        if (error.code === '23505') return json({ error: 'Someone else just started this agreement. Please refresh.' }, 409)
        throw new Error(`draft insert failed: ${error.code}`)
      }
      await log('prepared', { packet_id: created.id, candidate_id: created.candidate_id, template_id: tpl.id }, { geographic_area: body.geographic_area, version_label: tpl.version_label, template_sha256: tpl.file_sha256 })
      return json({ packet: created })
    }

    // Build the finished agreement: the standalone agreement with the Geographic Area printed on Exhibit A.
    // It is fingerprinted and stored so the prospect later signs the exact copy they were sent.
    if (body.action === 'prepare_finished_copy') {
      const area = normalizeArea(body.geographic_area)
      if (!area) return json({ error: 'The Geographic Area has a character that cannot be printed. Please use plain letters, numbers, and punctuation.' }, 400)
      const { data: cand } = await admin.from('candidates').select('id,first_name,last_name').eq('id', body.candidate_id).maybeSingle()
      if (!cand) return json({ error: 'Candidate not found.' }, 404)
      const { data: open } = await admin.from('fa_packets').select('id,status').eq('candidate_id', body.candidate_id).neq('status', 'cancelled').maybeSingle()
      if (open && open.status !== 'draft') return json({ error: 'This agreement was already sent for signing. Cancel that signing before changing Exhibit A.' }, 409)
      const { data: tpl } = await admin.from('fa_templates').select('id,file_sha256,bucket_path,version_label').eq('is_active', true).maybeSingle()
      if (!tpl) return json({ error: 'Upload a franchise agreement version first.' }, 409)
      const layout = EXHIBIT_A_LAYOUTS[tpl.file_sha256]
      if (!layout) return json({ error: 'This agreement version needs its Exhibit A spot set up before it can be sent. Please ask for help.' }, 409)
      const { data: file, error: dErr } = await admin.storage.from(BUCKET).download(tpl.bucket_path)
      if (dErr || !file) throw new Error('template download failed')
      const source = await file.arrayBuffer()
      if (hex(await crypto.subtle.digest('SHA-256', source)) !== tpl.file_sha256) throw new Error('template fingerprint mismatch')
      const doc = await PDFDocument.load(source)
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const placed = placeExhibitA(area, layout, (t, size) => font.widthOfTextAtSize(t, size))
      if (!placed) return json({ error: 'The Geographic Area is too long to fit on Exhibit A. Please shorten it.' }, 400)
      const page = doc.getPage(layout.pageIndex)
      for (const row of placed.rows) page.drawText(row.text, { x: row.x, y: row.y, size: placed.size, font, color: rgb(0, 0, 0) })
      const out = await doc.save()
      const sha = hex(await crypto.subtle.digest('SHA-256', out))
      const id = crypto.randomUUID()
      const path = `finished/${cand.id}/${id}.pdf`
      const safe = `${cand.first_name ?? ''} ${cand.last_name ?? ''}`.trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
      const fileName = `Neuron-Garage-Franchise-Agreement${safe ? `-${safe}` : ''}.pdf`
      const { error: uErr } = await admin.storage.from(BUCKET).upload(path, out, { contentType: 'application/pdf', upsert: false })
      if (uErr) throw new Error('finished copy upload failed')
      const { data: delivery, error: iErr } = await admin.from('fa_deliveries').insert({
        id, candidate_id: cand.id, template_id: tpl.id, template_sha256: tpl.file_sha256, geographic_area: area,
        bucket_path: path, file_name: fileName, file_sha256: sha, page_count: doc.getPageCount(), size_bytes: out.byteLength,
        prepared_by: userId, prepared_by_email: actorEmail,
      }).select('*').single()
      if (iErr) throw new Error(`finished copy insert failed: ${iErr.code}`)
      // Keep the Step 5 signing draft on the same Exhibit A text, so both screens agree.
      const values = { template_id: tpl.id, template_sha256: tpl.file_sha256, geographic_area: area }
      const { error: pErr } = open
        ? await admin.from('fa_packets').update(values).eq('id', open.id).eq('status', 'draft')
        : await admin.from('fa_packets').insert({ candidate_id: cand.id, ...values, prepared_by: userId, prepared_by_email: actorEmail })
      if (pErr) throw new Error(`draft sync failed: ${pErr.code}`)
      await log('finished_copy_prepared', { candidate_id: cand.id, template_id: tpl.id }, {
        delivery_id: id, geographic_area: area, version_label: tpl.version_label, template_sha256: tpl.file_sha256, file_sha256: sha, file_name: fileName,
      })
      return json({ delivery })
    }

    // Give a spouse, partner or extra owner a fresh private link. The old link stops working.
    if (body.action === 'resend_link') {
      const { data: signer } = await admin.from('fa_signers').select('id, packet_id, role, status').eq('id', body.signer_id).maybeSingle()
      if (!signer || !['spouse', 'owner'].includes(signer.role)) return json({ error: 'This signer does not use an emailed link.' }, 400)
      if (signer.status === 'signed') return json({ error: 'This person has already signed.' }, 409)
      const { data: p } = await admin.from('fa_packets').select('status').eq('id', signer.packet_id).maybeSingle()
      if (p?.status !== 'awaiting_others') return json({ error: 'This agreement is not waiting on other signers.' }, 409)
      const result = await inviteSigner(admin, signer.id, actor, 'resend')
      if (!result) return json({ error: 'This person has already signed.' }, 409)
      return json({ link: result })
    }

    const { data: packet } = await admin.from('fa_packets').select('*').eq('id', body.packet_id).maybeSingle()
    if (!packet) return json({ error: 'Agreement not found.' }, 404)

    if (body.action === 'send') {
      if (packet.status !== 'draft') return json({ error: 'This agreement was already sent.' }, 409)
      if (!packet.geographic_area.trim()) return json({ error: 'Type the Geographic Area before sending.' }, 400)
      const { data: tpl } = await admin.from('fa_templates').select('file_sha256,is_active').eq('id', packet.template_id).maybeSingle()
      if (!tpl?.is_active || tpl.file_sha256 !== packet.template_sha256) return json({ error: 'The agreement version changed. Save the draft again, then send.' }, 409)
      const { data: cand } = await admin.from('candidates').select('first_name,last_name,email').eq('id', packet.candidate_id).maybeSingle()
      const name = `${cand?.first_name ?? ''} ${cand?.last_name ?? ''}`.trim()
      if (!cand?.email || !name) return json({ error: 'The candidate needs a name and email before sending.' }, 400)
      // The prospect signs the exact finished agreement they were emailed, and only after holding it 7 days.
      const { data: copies, error: cErr2 } = await admin.rpc('fa_finished_copy_status', { _candidate_id: packet.candidate_id })
      if (cErr2) throw new Error(`finished copy status failed: ${cErr2.code}`)
      const copy = copies?.[0]
      if (!copy) return json({ error: 'Email the finished agreement (with Exhibit A filled in) from Step 2 first. The prospect must have it for 7 days before signing.' }, 409)
      if (copy.template_sha256 !== packet.template_sha256 || copy.geographic_area !== normalizeArea(packet.geographic_area))
        return json({ error: 'The Geographic Area or agreement version is different from the finished agreement that was emailed. Email a new finished agreement from Step 2. The 7 days start again.' }, 409)
      // An admin's compliance override (with its saved reason) skips the 7-day count for this one prospect.
      // The exact-copy checks above still apply.
      let waitOverride: ReturnType<typeof waitOverrideRecord> = null
      if (!copy.wait_over) {
        const { data: comp, error: oErr } = await admin.from('candidate_compliance')
          .select('compliance_override, override_reason, override_by, override_at').eq('candidate_id', packet.candidate_id).maybeSingle()
        if (oErr) throw new Error(`override lookup failed: ${oErr.code}`)
        waitOverride = waitOverrideRecord(comp, copy.earliest_signing_date)
      }
      if (!copy.wait_over && !waitOverride) {
        const day = new Date(`${copy.earliest_signing_date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' })
        return json({ error: `The prospect must have the finished agreement for 7 days. Signing can open on ${day}.` }, 409)
      }
      const now = new Date().toISOString()
      const { data: sent, error } = await admin.from('fa_packets')
        .update({ status: 'sent', sent_at: now, sent_by_email: actorEmail, delivery_id: copy.delivery_id }).eq('id', packet.id).eq('status', 'draft').select('*').maybeSingle()
      if (error) throw new Error(`send failed: ${error.code}`)
      if (!sent) return json({ error: 'This agreement was already sent.' }, 409)
      const { error: sErr } = await admin.from('fa_signers').insert({ packet_id: packet.id, role: 'franchisee', name, email: cand.email.trim().toLowerCase() })
      if (sErr) throw new Error(`signer insert failed: ${sErr.code}`)
      await log('sent', { packet_id: packet.id, candidate_id: packet.candidate_id, template_id: packet.template_id }, { geographic_area: packet.geographic_area, template_sha256: packet.template_sha256, franchisee_email: cand.email, delivery_id: copy.delivery_id, finished_copy_sha256: copy.file_sha256, finished_copy_sent_at: copy.sent_at, earliest_signing_date: copy.earliest_signing_date, ...(waitOverride ? { wait_override: waitOverride } : {}) })
      return json({ packet: sent })
    }

    // cancel
    if (packet.status === 'cancelled') return json({ error: 'This agreement is already cancelled.' }, 409)
    if (packet.status === 'completed') return json({ error: 'A fully signed agreement cannot be cancelled.' }, 409)
    const { data: cancelled, error } = await admin.from('fa_packets')
      .update({ status: 'cancelled', cancelled_at: new Date().toISOString(), cancelled_by_email: actorEmail, cancel_reason: body.reason })
      .eq('id', packet.id).eq('status', packet.status).select('*').maybeSingle()
    if (error) throw new Error(`cancel failed: ${error.code}`)
    if (!cancelled) return json({ error: 'This agreement changed. Please refresh and try again.' }, 409)
    await log('cancelled', { packet_id: packet.id, candidate_id: packet.candidate_id, template_id: packet.template_id }, { reason: body.reason, previous_status: packet.status })
    return json({ packet: cancelled })
  } catch (e) {
    console.error('fa-staff failed', e instanceof Error ? e.message : e)
    return json({ error: 'Something went wrong. Nothing was changed. Please try again.' }, 500)
  }
})
