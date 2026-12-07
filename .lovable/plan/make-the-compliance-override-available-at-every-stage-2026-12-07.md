# Make the compliance override available at every stage

## What changes and why
Remove the stage restriction from **FDD & Agreement Compliance**. The whole section will appear inside **Uploaded Documents** for every saved prospect, including Business Overview, Immersion, and Confirmation. This lets an admin reach the override before moving a prospect to Signing.

## One small phase — about 1 Lovable turn after approval
1. Remove only the check that hides the section based on the prospect's stage.
2. Add a small test to check that the section is available at every stage.
3. Check the screen with a signed-in admin and run the relevant tests.

## What stays unchanged
- Only admins can turn on the override.
- A reason is still required. The saved record of who used it and when stays intact.
- FDD sending, receipt records, signed documents, and existing prospect data stay unchanged.
- No waiting-period calculations, stage-move checks, or prospect signing rules change.
- The separate seven-day wait for the finished agreement still applies; this change does not bypass it.

## Affected parts
- Candidate Pipeline → prospect card → Uploaded Documents → FDD & Agreement Compliance.
- The section's display check and a focused test only. No database, email, or sign-in changes are planned.

## Risks and checks
**Low risk:** this changes where existing controls appear, not what they allow.

Check that an admin can see the section before Signing, that a non-admin cannot enable the override, and that an empty reason cannot be saved. Check that existing compliance values still load. Do not change Sam Test's dates, stage, or override during testing without separate permission.

The earlier directions described a hidden stage and were incorrect. This fix removes that dependency rather than adding the old stage back.
