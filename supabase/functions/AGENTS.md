# supabase/functions rules
- The in-progress signed copy (_shared/faProgressCopy.ts) reuses the final file's builder, is never stored, never carries the countersignature, and is marked not final on every page, so only fa-countersign makes the final file.
- A link signer gets the in-progress copy from fa-sign-link only through linkProgressCopyOpen (own items signed, packet still open, link not expired), so the public endpoint never hands the file to someone who has not signed.
