# Last piece: agreement details in the FDD Audit Report

## What changes and why
The agreement can now be fully signed, but the FDD Audit Report still reads only the agreement date entered by staff. It does not read the new electronic signing records.

Connect the report to those saved records so staff can export proof of both waiting periods and the exact agreement that was signed.

## One safe phase — about 1 Lovable turn after approval
1. Read the completed agreement packet, its saved signatures, and the finished agreement delivery linked to that packet.
2. Add agreement details to the report and both downloads:
   - Agreement version and Geographic Area in Exhibit A.
   - Date the finished agreement was confirmed sent, and sending proof.
   - Fingerprints for the sent copy and fully signed copy. A fingerprint identifies the exact file.
   - Prospect signature date, countersigner name, and countersign date.
   - Days from the FDD send to the fully signed agreement.
   - Days from the finished agreement send to the prospect's first agreement signature.
3. Use the saved countersign date as the fully signed agreement date. Keep older staff-entered dates where there is no completed electronic agreement, and label them as staff records.
4. Keep incomplete or cancelled agreements from being reported as fully signed. If there are multiple completed agreements, retain each completed agreement's evidence rather than silently replacing an older one with a newer one.
5. Keep the screen, CSV, and PDF in agreement. Keep search, date filters, and “Only signed agreements” working.
6. Test the report and both downloads in the signed-in staff view, including a narrow screen. Use a temporary test record if needed; remove it afterward. Do not send real emails or change a real prospect's agreement.

## Pages and saved records affected
- Candidate Pipeline → FDD Audit Report only.
- Read existing candidates, compliance dates, FDD sends, Item 23 signatures, agreement packets, agreement deliveries, agreement versions, and agreement signatures.
- No new tables or changes to access rules are expected.

## What stays untouched
Prospect signing pages, signature wording, signed PDFs, invitation links, email sending, calendar invites, waiting-period rules, stage movement, and all existing signatures and sending proof.

This is a read-only report change. It will not copy dates back into a prospect's record or change whether someone may sign.

## Risks and tests
- **Wrong agreement copy:** follow the delivery saved on the signing packet, never today's newest agreement.
- **Wrong signing date:** use saved signatures and the completed packet, not the time the report opens or the final PDF was built.
- **Older records:** clearly show staff-entered dates without claiming electronic proof exists.
- **Resends and multiple agreements:** preserve prior evidence; do not use a later resend to shorten the reported wait.
- **Time zones:** use Denver calendar dates for the new agreement evidence, matching the signing rules. Leave existing FDD and Item 23 date behavior unchanged.
- **Missing records:** show blanks or a clear missing-proof label, never invent proof or dates.
- **Long exports:** check that PDF columns remain readable and long fingerprints fit; use a separate agreement detail section if needed.

Automated checks will cover completed versus unfinished agreements, saved-copy selection, older staff records, multiple completed agreements, date counting, and CSV values. Browser checks will cover opening the report, filtering, and downloading CSV and PDF.

## Files expected to change
- `src/components/candidate-pipeline/FddAuditReportDialog.tsx`
- `src/lib/fddAuditReport.ts`
- `src/lib/fddAuditReportPdf.ts`
- `src/lib/fddAuditReport.test.ts`
- The task list and a short report-reading architecture rule.

## Separate items still needing review
This phase does not approve legal wording or prove inbox delivery. The countersign statement, signed-copy email, printed signature style, and signature-record pages still need Sam's review. Actual inbox delivery and the remaining signer-account checks remain separate tests.

No app code will change until this plan is approved.
