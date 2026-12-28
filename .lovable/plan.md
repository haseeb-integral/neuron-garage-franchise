# E-sign Phase 1 quick fixes

## What we are changing and why

Your compliance plan asks for stronger proof of four things: that each signer agreed to sign electronically, that they meant to be bound, in what role they signed, and how we knew it was them. The app already saves most of this. This plan closes the small gaps found in the review. Nothing here changes the agreement text, the waiting periods, the sent copies, or any signature already saved.

## The fixes

1. Consent wording
   - Keep the full "Electronic Records and Signatures" notice you approved.
   - Replace only the tick-box sentence with the sentence from your plan:
     "I consent to conducting this transaction electronically and to using electronic records and signatures. I understand that my electronic signature has the same legal effect as my handwritten signature. By applying my electronic signature and selecting the signing button, I intend to sign and be legally bound by the identified document in the capacity indicated. I confirm that I have access to the document and can download, save or print a copy."
   - The notice becomes version 3. Old consents keep their own saved words and version.

2. Consent checked by the server
   - Today the browser sends the notice text and the server saves it as sent.
   - After the fix, the server compares it with the approved wording and refuses anything else.
   - The server also saves a fingerprint (a SHA-256 code) of the consent text beside the full text.

3. Personal Guaranty tick box (Exhibit D)
   - Add an unchecked box right above the sign button, for the prospect and for other owners:
     "I am signing this Guaranty in my individual capacity, and I understand that I am personally assuming the obligations described in this Guaranty."
   - The server refuses the Exhibit D signature without it.
   - It is saved with the signature and as its own audit event.

4. "I am authorized" tick box (LLC only)
   - When the prospect signs for an LLC, add one unchecked box before their first LLC item:
     "I am authorized to sign this Franchise Agreement and its exhibits on behalf of [LLC name] as its [title]."
   - Asked once, saved as its own audit event, and copied onto each signature made for the LLC.
   - People signing in their own name never see it.

5. Sign-in details saved with each signature
   - How the signer proved who they are: "portal account" or "private emailed link".
   - When they signed in (portal) or which invitation link was used (link signers; only a short fingerprint, never the secret).
   - A signing session ID.
   - The signer's time zone, marked as "reported by the signer's browser", next to the server time.

6. Signature Record page (new agreements only)
   - Add lines for: signing capacity, how the signer was verified, the guaranty statement, the authority statement, and the full consent text.
   - Already completed PDFs are not rebuilt.

## What may be affected

- Prospect signing page (Step 5 of the portal) and the private signing link page.
- The shared consent notice, which Item 23 and the background/credit form also show. They get the new tick-box sentence too.
- Server actions: prospect signing, link signing, countersign (record lines only), and portal form submit (consent check only).
- No new database tables or columns. The new details go into the existing detail fields on signatures and audit events, which are add-only.

## How it stays safe

- A signer who already agreed to the current notice is not asked again. Their saved consent stays valid.
- Signatures already saved are never edited. The one completed packet is untouched.
- Waits, exact-copy checks, the admin override, private links and emails are not touched.
- The friendly signing flow stays: one item at a time, plain words. Each new box appears only where it applies.

## Phases

| Phase | Work | Turns |
|---|---|---|
| 0 | Small fix found today: an open portal page shows the "Sign your Franchise Agreement" button as soon as staff send for signing, with no reload | 1 (can share a turn with A) |
| A | Consent wording (version 3), server check of the wording, consent fingerprint | 1 |
| B | Guaranty tick box and LLC authority tick box, both enforced by the server | 1 |
| C | Sign-in details saved with each signature, new Signature Record lines | 1 |

I will build one phase at a time and stop for your approval after each.

## Phase 0 detail (the stuck page)

- Found while checking Anna Breyfogle's records: her agreement was sent for signing while her portal page was likely open. The page updates the step by itself, but not the signing button, and the signing page never re-checks.
- Fix: when the portal gets its normal "something changed" signal, or the tab is opened again, also re-check the signing status and the signing page.
- No new signals, no polling, and no staff data shown to prospects.

## Risks and testing

- Risk: the stricter consent check could reject a page that was open before the update. The page will ask the signer to refresh.
- Risk: longer Signature Record. I will check sample PDFs for page breaks.
- Tests: focused tests for each rule (wrong consent text refused, guaranty without the box refused, LLC item without authority refused, individual signer not asked).
- Browser check with sample data on both signing pages. No real signatures or emails.
- Not covered by this plan: emailed one-time codes or "log in again before signing". These are optional ideas for later.

## For your attorney

- The new tick-box sentence, the guaranty sentence and the authority sentence come from your plan or follow it closely. Please have counsel confirm them. The authority sentence is my wording.

## Technical details

- Phase 0: `usePortalPathRefresh` also invalidates `portal-agreement-signing-status`, `portal-agreement` and `portal-agreement-sign`; update `usePortalPathRefresh.test.tsx`.

- Move the consent constants to `supabase/functions/_shared/` and re-export from `src/lib/portalForms/esign.ts`, so browser and server share one wording.
- `fa-sign`, `fa-sign-link`: validate `consent_text`/`consent_version` against the shared constant; store `consent_sha256` in `fa_events.meta` and `fa_signatures.fields`.
- `portal-submit-form`: same validation for forms with `esignConsent`.
- New `sign` inputs: `guaranty_ack` (required for `exhibit_d`), `time_zone`. New action `authority_ack` writing an `authority_affirmed` event; LLC-capacity signatures (`signature_page`, `exhibit_a`, `exhibit_c`) require it.
- New events: `guaranty_acknowledged`, `authority_affirmed`.
- `fields.auth`: `{ method, session_id, authenticated_at, invitation_fingerprint, time_zone }` taken from the verified token claims (`session_id`, `amr`) or the link hash; never from client assertions except `time_zone`.
- `signatureRecord()` in `faFinalLayout.ts` prints the new lines only when the data exists.
- Rules live in `faSigning.ts` so page and server agree; tests in `src/lib/faSigning.test.ts` and `faFinalLayout.test.ts`.
