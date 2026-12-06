// Server-only helpers for the private signing links of spouses, partners and extra owners.
// Only a hash of each link's secret is stored, so the link cannot be rebuilt from the database.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { FA_COPY_LINK_DAYS, FA_COUNTERSIGNERS, FA_LINK_DAYS, linkSignerDone, otherSigners, type FaSetup, type OtherRole } from './faSigning.ts'

export const APP_URL = 'https://neuron-garage-franchise.lovable.app'
/** The secret rides in the part after "#", which browsers never send to a server or put in page-visit logs. */
export const signingLinkUrl = (token: string) => `${APP_URL}/sign-agreement#${token}`
export const signedCopyUrl = (token: string) => `${APP_URL}/signed-agreement#${token}`

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const newToken = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')

export interface Actor { actor_id: string | null; actor_email: string | null; ip: string | null; user_agent: string | null }

/** Give one signer a fresh 14-day link and email it. Any earlier link stops working. */
export async function inviteSigner(admin: SupabaseClient, signerId: string, actor: Actor, why: 'first' | 'resend') {
  const token = newToken()
  const hash = await sha256Hex(token)
  const expires = new Date(Date.now() + FA_LINK_DAYS * 86400_000).toISOString()
  const { data: signer, error } = await admin.from('fa_signers')
    .update({ token_hash: hash, token_expires_at: expires }).eq('id', signerId).neq('status', 'signed').in('role', ['spouse', 'owner'])
    .select('id, packet_id, role, name, email').maybeSingle()
  if (error) throw new Error(`link save failed: ${error.code}`)
  if (!signer) return null
  const { data: packet } = await admin.from('fa_packets').select('candidate_id, template_id').eq('id', signer.packet_id).maybeSingle()

  let status: 'sent' | 'blocked' | 'failed' = 'failed'
  let reason: string | null = null
  const { data, error: sendError } = await admin.functions.invoke('send-transactional-email', {
    body: { templateName: 'fa-signer-invite', recipientEmail: signer.email, idempotencyKey: `fa-invite-${signer.id}-${hash.slice(0, 16)}`, faInvite: { signerId: signer.id, token } },
  })
  if (sendError) reason = 'send_failed'
  else if (data?.success) status = 'sent'
  else { status = data?.reason === 'email_suppressed' ? 'blocked' : 'failed'; reason = data?.reason ?? 'send_failed' }

  await admin.from('fa_signers').update({ invite_sent_at: new Date().toISOString(), invite_status: status }).eq('id', signer.id)
  const { error: logError } = await admin.from('fa_events').insert({
    event: why === 'first' ? 'link_sent' : 'link_resent', packet_id: signer.packet_id, candidate_id: packet?.candidate_id ?? null,
    template_id: packet?.template_id ?? null, signer_id: signer.id, ...actor,
    meta: { role: signer.role, recipient_email: signer.email, email_status: status, reason, expires_at: expires, link_fingerprint: hash.slice(0, 16) },
  })
  if (logError) throw new Error(`audit event failed: ${logError.code}`)
  return { url: signingLinkUrl(token), email_status: status, expires_at: expires, name: signer.name as string, email: signer.email as string }
}

/** Add one link signer to a signing and email their link. */
export async function addSigner(admin: SupabaseClient, input: { packetId: string; role: OtherRole; name: string; email: string; spouseOf?: string | null }, actor: Actor) {
  const { data: created, error } = await admin.from('fa_signers')
    .insert({ packet_id: input.packetId, role: input.role, name: input.name, email: input.email.toLowerCase(), spouse_of: input.spouseOf ?? null })
    .select('id').single()
  if (error) throw new Error(`signer insert failed: ${error.code}`)
  return inviteSigner(admin, created.id, actor, 'first')
}

/** After the prospect finishes: create and email every other signer named in the setup answers. */
export async function inviteOtherSigners(admin: SupabaseClient, packetId: string, setup: FaSetup, actor: Actor) {
  const { data: existing } = await admin.from('fa_signers').select('email, role').eq('packet_id', packetId)
  const have = new Set((existing ?? []).map((s) => `${s.role}:${s.email}`))
  for (const o of otherSigners(setup)) {
    if (have.has(`${o.role}:${o.email}`)) continue
    await addSigner(admin, { packetId, role: o.role, name: o.name, email: o.email }, actor)
  }
}

/** When every spouse, partner and extra owner has signed, hand the agreement to Neuron Garage to countersign. */
export async function advanceIfAllSigned(admin: SupabaseClient, packetId: string, actor: Actor) {
  const { data: signers } = await admin.from('fa_signers').select('id, role, status, partnered').eq('packet_id', packetId).neq('role', 'franchisor')
  if (!signers?.length) return false
  const { data: sigs } = await admin.from('fa_signatures').select('signer_id, component').eq('packet_id', packetId)
  const done = signers.every((s) => s.role === 'franchisee'
    ? s.status === 'signed'
    : linkSignerDone(s.role as OtherRole, s.partnered, (sigs ?? []).filter((x) => x.signer_id === s.id).map((x) => x.component)))
  if (!done) return false
  const { data: moved, error } = await admin.from('fa_packets').update({ status: 'awaiting_countersign' })
    .eq('id', packetId).eq('status', 'awaiting_others').select('id, candidate_id, template_id, prepared_by').maybeSingle()
  if (error) throw new Error(`packet advance failed: ${error.code}`)
  if (!moved) return false
  await admin.from('fa_events').insert({ event: 'all_signers_completed', packet_id: moved.id, candidate_id: moved.candidate_id, template_id: moved.template_id, ...actor, meta: { signers: signers.length } })
  await notifyReadyToCountersign(admin, moved)
  return true
}

/** Tell the person who prepared the agreement, and everyone allowed to countersign, that it is their turn. */
export async function notifyReadyToCountersign(admin: SupabaseClient, packet: { candidate_id: string; prepared_by?: string | null }) {
  const { data: people } = await admin.from('profiles').select('id, email').in('email', Object.keys(FA_COUNTERSIGNERS))
  const ids = [...new Set([packet.prepared_by, ...(people ?? []).map((p) => p.id as string)].filter((v): v is string => !!v))]
  if (!ids.length) return
  const { data: cand } = await admin.from('candidates').select('first_name, last_name').eq('id', packet.candidate_id).maybeSingle()
  const { error } = await admin.from('notifications').insert(ids.map((user_id) => ({
    user_id, kind: 'fa_ready_to_countersign',
    title: 'Franchise agreement ready to countersign',
    message: `${cand?.first_name ?? ''} ${cand?.last_name ?? ''}`.trim() + ': everyone has signed. Sam or Kaylie can now countersign.',
    link: `/candidate-pipeline?candidate=${packet.candidate_id}`,
  })))
  if (error) console.error('countersign notice failed', error.code)
}

export interface CopyResult { signer_id: string; name: string; email: string; role: string; email_status: 'sent' | 'blocked' | 'failed' }

/**
 * Email every signer (not Neuron Garage) their own private link to download the fully signed agreement.
 * Each call makes fresh links; earlier links stop working.
 */
export async function sendSignedCopies(admin: SupabaseClient, packetId: string, actor: Actor, why: 'first' | 'resend'): Promise<CopyResult[]> {
  const { data: packet } = await admin.from('fa_packets').select('id, candidate_id, template_id, status, final_pdf_sha256').eq('id', packetId).maybeSingle()
  if (!packet || packet.status !== 'completed') return []
  const { data: signers } = await admin.from('fa_signers').select('id, role, name, email').eq('packet_id', packetId).neq('role', 'franchisor').order('created_at')
  const out: CopyResult[] = []
  for (const signer of signers ?? []) {
    const token = newToken()
    const hash = await sha256Hex(token)
    const expires = new Date(Date.now() + FA_COPY_LINK_DAYS * 86400_000).toISOString()
    const { error } = await admin.from('fa_signers').update({ copy_token_hash: hash, copy_token_expires_at: expires }).eq('id', signer.id)
    if (error) throw new Error(`copy link save failed: ${error.code}`)
    let status: CopyResult['email_status'] = 'failed'
    let reason: string | null = null
    const { data, error: sendError } = await admin.functions.invoke('send-transactional-email', {
      body: { templateName: 'fa-signed-copy', recipientEmail: signer.email, idempotencyKey: `fa-copy-${signer.id}-${hash.slice(0, 16)}`, faCopy: { signerId: signer.id, token } },
    })
    if (sendError) reason = 'send_failed'
    else if (data?.success) status = 'sent'
    else { status = data?.reason === 'email_suppressed' ? 'blocked' : 'failed'; reason = data?.reason ?? 'send_failed' }
    await admin.from('fa_signers').update({ copy_sent_at: new Date().toISOString(), copy_status: status }).eq('id', signer.id)
    const { error: logError } = await admin.from('fa_events').insert({
      event: why === 'first' ? 'signed_copy_sent' : 'signed_copy_resent', packet_id: packet.id, candidate_id: packet.candidate_id,
      template_id: packet.template_id, signer_id: signer.id, ...actor,
      meta: { role: signer.role, recipient_email: signer.email, email_status: status, reason, expires_at: expires, link_fingerprint: hash.slice(0, 16), final_pdf_sha256: packet.final_pdf_sha256 },
    })
    if (logError) throw new Error(`audit event failed: ${logError.code}`)
    out.push({ signer_id: signer.id, name: signer.name, email: signer.email, role: signer.role, email_status: status })
  }
  return out
}
