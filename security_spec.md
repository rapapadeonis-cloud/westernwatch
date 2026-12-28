# Security Specification — ПОЛДЕНЬ Watch Storefront

## 1. Data Invariants

1. **Public Read Scope**: Visitors may only read/list `watches` where `isPublished == true` and read the single `storeSettings/public` document. No PII (emails, phones, addresses) is stored in Firestore.
2. **Admin-Only Mutations**: Only a verified admin (`request.auth.token.email_verified == true` AND matching bootstrapped admin email `rapapadeonis@gmail.com` or existing `/admins/{uid}` marker) may create, update, or delete watches or update `storeSettings/public`.
3. **Immutable Audit Fields**: `ownerId` and `createdAt` on `watches`, and `ownerId` on `storeSettings/public`, cannot change after creation. `createdAt` and `updatedAt` must equal server `request.time`.
4. **Strict Payload Boundaries**: Every string, number, map, and array field enforces strict type, key allowlists (`hasAll` / `hasOnly`), and `.size()` caps. Document IDs match `^[a-zA-Z0-9_\-]+$` and `<= 128` chars.
5. **Safe Image & Telegram Inputs**: `image` must start with `https://` or `/` (no `javascript:` or base64 blobs). `telegramUsername` only allows `^[a-zA-Z0-9_]*$` (`<= 64` chars).
6. **Privilege Escalation Prevention**: `/admins/{userId}` denies all client list/create/update/delete operations.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)

1. Unauthenticated `create` on `/watches/hack-1`.
2. Verified non-admin user `create` on `/watches/hack-2`.
3. Admin `create` with spoofed `email_verified: false`.
4. Admin `create` with shadow field `{ isVerified: true, ...validWatch }`.
5. Admin `create` with invalid `image: "javascript:alert(1)"`.
6. Admin `create` with huge 10KB `name` or `description` string.
7. Admin `create` with `basePriceByn: -50` or `straps` array containing 20 elements.
8. Admin `create` with forged `ownerId: "someone-else"`.
9. Admin `create` with client-supplied `createdAt` timestamp instead of `request.time`.
10. Admin `update` attempting to mutate immutable `ownerId` or `createdAt`.
11. Unauthenticated `list` on `/watches` without `where('isPublished', '==', true)`.
12. Any client `create` or `update` on `/admins/my-uid` attempting self-escalation, or `update` on `/storeSettings/public` with `telegramUsername: "bad/url?x=1"`.
