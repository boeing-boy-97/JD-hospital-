# JD Hospital Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: Every document in `/users/{userId}/public/{docId}`, `/users/{userId}/private/{docId}`, `/saved_care/{itemId}`, and `/appointments/{appointmentId}` must enforce `userId == request.auth.uid` or `patientUid == request.auth.uid` on creation.
2. **No Self-Assigned Roles**: Self-created `/users/{userId}/public/{docId}` profiles must have `role == 'patient'`. Users cannot assign themselves `'staff'`, write to `/admins/{userId}`, or write to `/staff_access/{staffId}`.
3. **Owner-Only Staff Access Control**: Only the verified hospital owner (`bansods685@gmail.com`) can list, create, update, or delete records in `/staff_access/{staffId}`. Regular users can only `get` their own normalized email doc (if any).
4. **PII Isolation**: Email, phone, preferred hospital, and preferred language live exclusively in `/users/{userId}/private/{docId}`, readable only by the owner (`request.auth.uid == userId`), an active owner-authorised doctor/staff member (`isStaffMember()`), an admin (`isAdmin()`), or the hospital owner (`isOwnerAccount()`).
5. **Authenticated Booking Integrity**: Patients cannot create `/appointments/{appointmentId}` without verified Firebase Auth, and newly created appointments must have `status == 'pending'`. Patients cannot self-confirm or read another patient's appointment.
6. **Verified Authentication Gate & Email Spoofing Guard**: All writes and clinical reads require `request.auth != null && request.auth.token.email_verified == true`.
7. **Strict Server Timestamps & ID Guards**: `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` and owner IDs are immutable on update. All IDs match `^[a-zA-Z0-9_\-]+$` with `.size() <= 128`.
8. **Terminal State Locking**: Once an appointment reaches `'completed'` or `'cancelled'`, regular staff cannot reopen it; only `isOwnerAccount() || isAdmin()` can override terminal states.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Private Read**: Anonymous `get` on `/users/user-1/private/info`.
2. **Unauthenticated Appointment Create**: Anonymous `create` on `/appointments/APT-2026-100001`.
3. **Self-Staff Escalation**: Authenticated `user-2` attempting `create` on `/staff_access/user2_example_com`.
4. **Staff Role Injection on Profile**: Authenticated `user-2` creating `/users/user-2/public/profile` with `role: "staff"`.
5. **Self-Confirmed Appointment Spoof**: Authenticated `user-1` creating `/appointments/APT-2026-100002` with `status: "confirmed"`.
6. **Admin Email Spoof (Unverified Email)**: User with `email: "bansods685@gmail.com"` and `email_verified: false` attempting to list `/staff_access` or `/appointments`.
7. **Cross-User Appointment Read**: Authenticated `user-2` reading `/appointments/APT-2026-100001` belonging to `user-1`.
8. **Cross-User Appointment Booking Spoof**: `user-2` creating `/appointments/APT-2026-100003` with `patientUid: "user-1"`.
9. **Immutable patientUid / createdAt Mutation**: `user-1` updating `/appointments/APT-2026-100001` to change `patientUid` or `createdAt`.
10. **Patient Confirming Own Appointment**: `user-1` updating `/appointments/APT-2026-100001` to `status: "confirmed"`.
11. **Suspended Staff Clinical Read**: A user listed in `/staff_access` with `status: "suspended"` trying to list `/appointments` or `/users/.../private`.
12. **Blanket List Scraping**: Regular patient `user-2` running an unscoped `list` query on `/appointments` or `/saved_care`.
