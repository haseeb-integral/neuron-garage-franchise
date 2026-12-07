# Keep the first FDD send date fixed

## What we found

The system already has two separate signing waits:

- The FDD wait is 16 calendar days.
- The finished agreement wait is seven full days. Signing opens on day 8 in Denver time.
- An FDD can be emailed without the finished agreement. In that case, only the FDD clock starts.
- The seven-day clock starts when the finished agreement with Exhibit A is confirmed emailed.
- Electronic signing checks both waits.

The gap is the FDD start date. A different FDD version sent later can replace the main sent date before Item 23 is signed. Manual FDD logging can also replace it. Three existing candidate records have a main date that differs from the earliest saved send history.

## Rule to add

- The first confirmed FDD send sets the main FDD sent date.
- Resends and newer FDD versions stay in the delivery history, but never move that date.
- Staff can still correct a wrong first date through the Compliance panel. That correction remains in the audit history.
- Keep the existing safety rule for receipt dates: if the recorded Item 23 receipt date is later than the sent date, the 16-day count uses that later receipt date.
- Keep the separate seven-day agreement rule unchanged.

## Phase 1: Protect the first-send date

**Estimated effort: 1 Lovable turn.**

1. Change the automatic FDD send result so it fills the sent date only when no date exists.
2. Change staff FDD email logging so later entries add delivery history without replacing the first date.
3. Correct the three existing main dates to match the earliest confirmed send evidence. Keep every delivery record and report which records changed.
4. Add focused checks for a first send, a same-version resend, a different-version send, and a failed send.

**Result:** Later FDD emails cannot restart the 16-day clock.

## Phase 2: Make the rule clear and test both clocks

**Estimated effort: 1 Lovable turn.**

1. Label the staff field “First FDD sent date.”
2. Add a short note that resends and newer versions do not restart this clock.
3. Check the staff Compliance panel and Step 2 FDD area.
4. Test an FDD-only send followed later by a finished agreement. Confirm that the 16-day and seven-day dates remain separate.
5. Confirm that both waits still block electronic signing, and the admin override still works as before.

**Result:** Staff can see which date controls the FDD wait, and both signing rules are checked together.

## What may be affected

- Candidate Pipeline, Step 2 FDD sending and date display.
- Uploaded Documents, FDD & Agreement Compliance.
- The move-to-Signing check and prospect agreement signing, because they read the saved FDD date.
- FDD delivery history and compliance audit records.

## Technical details

- Update the database functions `record_fdd_email_outcome` and `log_fdd_emailed`.
- Keep `candidate_compliance.fdd_sent_at` as the single main FDD date used by the existing checks.
- Preserve `fdd_delivery_events`, `fdd_email_sends`, and `candidate_compliance_audit` history.
- Update `FddSentDateField` and the Compliance wording.
- Extend the existing FDD compliance, FDD field, and agreement-signing tests.
- No new table, role, or access rule is needed.

## What will not be touched

- The seven-day agreement calculation.
- Exhibit A wording, exact sent copies, file fingerprints, or signatures.
- Item 23 receipt and FDD version selection.
- Email wording or the outside records copy.
- The admin override rules.
- Reply Triage, Analytics, Import Wizard, Outreach Queue, or unrelated modules.

## Risks and testing

- Correcting the three old dates may move their allowed signing day. I will report each changed record.
- A wrong first date can still affect signing, so staff corrections must remain audited.
- Tests will use test records, not real prospect emails.
- I will smoke-test the staff screens after each phase. A real email provider send is not included unless separately requested.
