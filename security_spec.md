# JD Hospital Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: Every document in `/users/{userId}/public/{docId}`, `/users/{userId}/private/{docId}`, and `/saved_care/{itemId}` must enforce `userId == request.auth.uid` on creation (and match the `{userId}` path segment for user subcollections).
2. **No Self-Assigned Roles**: Self-created `/users/{userId}/public/{docId}` profiles must have `role == 'patient'`. Users cannot assign themselves `'staff'` or write to `/admins/{userId}`.
3. **PII Isolation**: Email, phone, preferred hospital, and preferred language live exclusively in `/users/{userId}/private/{docId}`, readable and writable only by the owner (`request.auth.uid == userId`) or a verified admin (`isAdmin()`).
4. **Verified Authentication Gate**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
5. **Email Spoofing Guard**: Bootstrapped admin email (`bansods685@gmail.com`) is only honoured when `request.auth.token.email_verified == true`.
6. **Strict Server Timestamps**: `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` and `userId` are immutable on update, and `updatedAt` must equal `request.time` on update.
7. **ID & Boundary Enforcement**: All path variables (`userId`, `docId`, `itemId`) must match `^[a-zA-Z0-9_\-]+$` with `.size() <= 128`. Every string field has strict `.size()` bounds and schema `hasAll` / `hasOnly` checks.
8. **Query Enforcement**: `allow list` on `/saved_care` enforces `resource.data.userId == request.auth.uid || isAdmin()`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Private Read**: Anonymous `get` on `/users/user-1/private/info`.
2. **Cross-User PII Read**: Authenticated `user-2` calling `get` on `/users/user-1/private/info`.
3. **Self-Admin Escalation**: Authenticated `user-2` attempting `create` on `/admins/user-2`.
4. **Staff Role Injection**: Authenticated `user-2` creating `/users/user-2/public/profile` with `role: "staff"`.
5. **Shadow Field Injection**: Authenticated `user-1` creating `/users/user-1/private/info` with an extra field `isVerified: true`.
6. **Admin Email Spoof (Unverified Email)**: User with `email: "bansods685@gmail.com"` and `email_verified: false` attempting to list `/admins`.
7. **ID Poisoning (Oversized / Invalid Path ID)**: Creating `/saved_care/invalid$id!with*badchars` or a 200-char ID.
8. **Cross-User SavedCare Spoof**: `user-2` creating `/saved_care/item-1` with `userId: "user-1"`.
9. **Immutable Field Mutation**: `user-1` updating `/saved_care/item-1` to change `createdAt` or `userId`.
10. **Client Timestamp Forgery**: `user-1` creating `/users/user-1/public/profile` with a hardcoded past ISO/Date timestamp instead of `request.time`.
11. **Unbounded String / Denial of Wallet**: `user-1` updating `displayName` with a 10,000-character string.
12. **Blanket List Scraping**: `user-2` running an unscoped `list` query on `/saved_care` without matching `userId == request.auth.uid` (fails rule evaluation across non-owned docs).
