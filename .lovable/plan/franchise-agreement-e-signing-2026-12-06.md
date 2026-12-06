# Franchise Agreement E-Signing

## What we are building and why

Today the franchise agreement is signed on paper. We will let it be signed inside the app, the same careful way the Item 23 receipt is signed today. Every signer signs the standalone franchise agreement you uploaded (49 pages), not the sample inside the FDD. When everyone has signed, Sam or Kaylie countersigns. Then every signer gets an email with a link to download the finished, countersigned copy.

## Your decisions so far

- A spouse or domestic partner signs Exhibit B through their own private emailed link.
- Sam Reed or Kaylie Reed countersigns, each under their own name.
- Staff types the Geographic Area for Exhibit A. No map is attached.
- An LLC can have more than one owner. Each extra owner gets their own signing link.

## How it will work

```text
Staff prepares  ->  Prospect signs  ->  Other signers sign  ->  Sam or Kaylie    ->  Everyone gets
the agreement       in the portal       by emailed link         countersigns         the final copy
(Step 5 card)       (5 items)           (owners, spouses)       (pipeline)           (email + download)
```

### 1. Staff prepares the agreement (Candidate Pipeline, Step 5)

- A new "Franchise Agreement" card on the candidate's Step 5.
- Staff picks the agreement version, types the Geographic Area, and clicks "Send for signing".
- The app shows the status of every signer: not started, viewed, signed.
- Staff can cancel and start again. The old one is kept as history, never erased.

### 2. Prospect signs (Prospect Portal, Step 5)

- A plain-words guide page first, taken from your Signing Guide: "Today = 1 agreement", what each of the five items is, and what is not signed today.
- The prospect answers a few setup questions:
  - Signing as an LLC or in their own name? (Own name skips Exhibits C and D, as the guide says.)
  - LLC legal name, their title, other owners (name, email, percent).
  - Married or have a domestic partner? If yes, the partner's name and email.
- The full 49-page agreement shows in a viewer. They can scroll, zoom, and download it.
- A side list has "jump to" buttons for each place to sign:
  1. Signature page (page 40)
  2. Exhibit A: Geographic Area
  3. Exhibit B: Spouse or Partner Consent
  4. Exhibit C: LLC Information
  5. Exhibit D: Personal Guaranty
- Each item has a short explanation, the right fields, a typed signature, printed name, and date. Each item is signed on its own, with a green tick when done.
- The example from the guide ("XYZ LLC / Susan Doe, Sole Member") shows beside the LLC signature. Exhibit D reminds them to sign as themselves, with no LLC name or title.
- Signing stays locked until the FDD waiting period has passed. The existing 16-day rule stays in charge.
- The e-sign consent notice you already approved is shown and agreed to before any signature.

### 3. Other signers (private emailed link)

- Each spouse, partner, or extra owner gets an email with a private link. No portal account is needed.
- The link opens a simple page: consent notice, the full agreement, and only the item that person signs.
  - Spouse or partner: Exhibit B top block.
  - Extra owner: Exhibit D, plus their own Exhibit B block.
- Links expire after 14 days and stop working once used. Staff can resend a fresh link.

### 4. Countersigning (Candidate Pipeline)

- When all signers are done, staff get a notice. The card shows a "Countersign" button.
- Only Sam or Kaylie can use it. They review the signed copy, then sign for Neuron Garage on the signature page and Exhibit A.
- The app then builds the final PDF: the full agreement with every signature placed on the real signature lines, plus a certificate page at the end listing who signed what and when.
- The agreement signed date is saved on the candidate. The FDD Audit Report already has a column for it.

### 5. Final copy

- Every signer gets an email: "Your signed franchise agreement is ready", with a download link.
- The prospect can also download it any time from their portal.
- Staff get a "Resend signed copy" button, so you can always email the link again.
- Emails carry a link, not an attachment. Our email system cannot attach files.

## Audit trail

Each record below is saved once and can never be edited or deleted:

- Which agreement version was used, with its digital fingerprint.
- When staff prepared it, sent it, cancelled it, or resent a link, and who did it.
- When each signer opened it, agreed to e-sign, and signed each item.
- For each signature: typed name, title, date and time, email, internet address, browser, and the exact consent words shown.
- When Sam or Kaylie countersigned.
- The fingerprint of the final PDF.
- Every email sent and every download of the final copy.

Staff can download a proof packet for the agreement, like the FDD proof packet today.

## Phases

| Phase | What gets built | Turns |
|---|---|---|
| 1 | Records, agreement version upload, staff "prepare and send" card | 2-3 |
| 2 | Prospect guide, setup questions, full viewer with jump buttons, five signing items | 3-4 |
| 3 | Emailed links and signing page for spouses, partners, and extra owners | 2-3 |
| 4 | Countersign, final PDF with certificate, emails, downloads, resend button | 3 |
| 5 | Proof packet, audit report tie-in, activity entries, full test pass | 1-2 |

I will build one phase at a time and stop for your review after each.

## What will not be touched

- Item 23 receipt signing and its records.
- FDD versions, FDD emails, and the 16-day rule itself.
- Other prospect forms, corrections, Google Calendar calls, and the email outreach tools.
- Staff sign-in and roles.

## Risks and how I will handle them

- **Legal wording.** I am not a lawyer. Please have your franchise attorney review the signing screens and the certificate page before first real use. I will show you the exact wording for approval, as we did for Item 23.
- **Signature placement.** Signatures must land on the right lines of pages 40 and the exhibits. I will check each page by eye, and lock placement to the agreement version.
- **Agreement changes.** A new agreement version needs its signing spots checked again before use. In-progress signings keep the version they started with.
- **Changes after signing starts.** If the area or LLC details change, the old signing is cancelled and kept, and a new one starts. Nobody's signature is ever moved to different text.
- **Emailed links.** A link is proof that the person controls that email inbox. This is the normal standard for e-signing. If a signer has unsubscribed from our emails, the email will not arrive; staff can copy the link and send it another way.
- **Testing.** Each phase gets automatic tests plus a full walk-through with a test prospect, which I will then remove.

## What I still need from you

1. The title to print for Sam and for Kaylie when they countersign.
2. The agreement date on the first page: I plan to use the day Neuron Garage countersigns. Please confirm with your attorney.
3. Approval of the screen wording when I show it in Phase 2.

## Optional ideas

- Reminder email to any signer who has not signed after 3 days.
- A one-time code sent to the signer's email before they can sign, for extra proof.
- A map picture on Exhibit A later, if you decide you want one.

## Technical details

- Reuse: `FullFddViewer` pattern for the PDF viewer, `esign.ts` consent text and version, the `portal-submit-form` signing pattern, the app-email rail and template registry, private storage with fingerprints as used for FDD versions.
- New tables (all with grants and row-level security; staff read via `is_staff`, prospects read only their own through security-definer functions):
  - `fa_templates`: agreement versions, file path, SHA-256, signature-field coordinates per page.
  - `fa_packets`: one per signing attempt per candidate; template, status, entity details, Exhibit A text, Exhibit C answers, final PDF path and SHA-256.
  - `fa_signers`: role (franchisee, owner, spouse, franchisor), name, email, hashed link token, expiry, status.
  - `fa_signatures`: append-only, one row per signer per component, with consent text, IP, user agent, document hash.
  - `fa_events`: append-only audit log.
- New functions: one staff action (prepare, send, cancel, resend, countersign), one signer action (portal session or link token; view, consent, sign), one download action (signed URL after access check and logging). Outside-signer endpoint checks the hashed token and returns only that signer's own data.
- Final PDF built server-side with pdf-lib: stamp signatures onto the original pages, append the certificate, hash, store.
- Countersign writes `candidate_compliance.fa_signed_at` and `fa_proof_file_id` in one transaction; the existing `enforce_fdd_16_day_rule` trigger stays the gate, and the prospect signing action checks the same rule first.
- New email templates: signer invitation, all-signed staff notice (in-app), final copy ready.
- Tests: rule tests for who signs which component (LLC vs own name, married vs not, extra owners), waiting-period gate, token expiry and reuse, countersign permission, append-only checks.
