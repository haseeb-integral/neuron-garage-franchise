import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { signedFileName } from '../_shared/faSigning.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

/** Prospect-only. Logs a download of the finished franchise agreement they were emailed and returns a short-lived link. */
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
    const { data: claims, error } = await userClient.auth.getClaims(auth.slice(7))
    const uid = claims?.claims?.sub as string | undefined
    if (error || !uid) return json({ error: 'Invalid session' }, 401)
    const email = (claims?.claims?.email as string | undefined) ?? null

    const admin = createClient(URL_, SERVICE)
    const { data: candId } = await admin.rpc('portal_candidate_id', { _user_id: uid })
    if (!candId) return json({ error: 'Prospects only' }, 403)

    const which = ((await req.json().catch(() => null)) as { which?: unknown } | null)?.which
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || null
    const user_agent = req.headers.get('user-agent')?.slice(0, 500) ?? null

    // The fully signed agreement, once Neuron Garage has countersigned.
    if (which === 'signed') {
      const { data: p } = await admin.from('fa_packets').select('id, template_id, final_pdf_path, final_pdf_sha256').eq('candidate_id', candId).eq('status', 'completed').maybeSingle()
      if (!p?.final_pdf_path) return json({ error: 'Your signed agreement is not ready yet. Neuron Garage signs last.' }, 404)
      const { data: me } = await admin.from('fa_signers').select('id, name').eq('packet_id', p.id).eq('role', 'franchisee').maybeSingle()
      const fileName = signedFileName(me?.name ?? '')
      const { error: logErr } = await admin.from('fa_events').insert({
        candidate_id: candId, packet_id: p.id, template_id: p.template_id, signer_id: me?.id ?? null, event: 'signed_copy_downloaded',
        actor_id: uid, actor_email: email, ip, user_agent, meta: { method: 'portal', final_pdf_sha256: p.final_pdf_sha256, file_name: fileName },
      })
      if (logErr) return json({ error: 'Could not prepare the download. Please try again.' }, 500)
      const { data: signed, error: uErr } = await admin.storage.from('franchise-agreements').createSignedUrl(p.final_pdf_path, 120, { download: fileName })
      if (uErr || !signed) return json({ error: 'Could not prepare the download. Please try again.' }, 500)
      return json({ url: signed.signedUrl, file_name: fileName })
    }

    // Only the newest copy that was confirmed sent to this prospect.
    const { data: rows, error: sErr } = await admin.rpc('fa_finished_copy_status', { _candidate_id: candId })
    if (sErr) throw new Error(`status failed: ${sErr.code}`)
    const copy = rows?.[0]
    if (!copy) return json({ error: 'Your franchise agreement opens here after the Neuron Garage team emails it to you.' }, 404)
    const { data: d } = await admin.from('fa_deliveries').select('bucket_path').eq('id', copy.delivery_id).maybeSingle()
    if (!d) return json({ error: 'Could not prepare the download. Please try again.' }, 500)

    const { error: logErr } = await admin.from('fa_events').insert({
      candidate_id: candId, template_id: copy.template_id, event: 'finished_copy_downloaded',
      actor_id: uid, actor_email: email, ip, user_agent,
      meta: { delivery_id: copy.delivery_id, file_name: copy.file_name, file_sha256: copy.file_sha256, template_sha256: copy.template_sha256, method: 'portal' },
    })
    if (logErr) return json({ error: 'Could not prepare the download. Please try again.' }, 500)

    const { data: signed, error: uErr } = await admin.storage.from('franchise-agreements').createSignedUrl(d.bucket_path, 120, { download: copy.file_name })
    if (uErr || !signed) return json({ error: 'Could not prepare the download. Please try again.' }, 500)
    return json({ url: signed.signedUrl, file_name: copy.file_name })
  } catch (e) {
    console.error('portal-fa-download failed', e instanceof Error ? e.message : e)
    return json({ error: 'Could not prepare the download. Please try again.' }, 500)
  }
})
