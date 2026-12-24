# WardSync Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Identity Integrity**: Every document created in `patients`, `dispatches`, and `remoteRounds` must record `createdBy == request.auth.uid`, `createdAt == request.time`, and `updatedAt == request.time`.
2. **PII Isolation**: User email addresses exist exclusively inside `/users/{userId}` and are readable only by `isOwner(userId)` or `isAdmin()`. `/staff_public/{userId}` holds zero email, phone, or address fields.
3. **Privilege Escalation Prevention**: Non-admin users may create their own `/users/{userId}` profile strictly with `role == 'nurse'`, and may never mutate their own `role` field. Only a verified bootstrapped admin email (`eliudoluoch246@gmail.com` with `email_verified == true`) or an existing `/admins/{uid}` member may assign elevated roles or write to `/admins`.
4. **Staff Gate & Scoped List Queries**: All operational collection reads (`get`, `list`) require verified authentication, a valid `/staff_public/{request.auth.uid}` record, and `resource.data.hospitalId == 'st-jude-l2'`.
5. **Terminal State Locking**:
   - `patients`: Once `careStage == 'discharged'`, non-admin updates are denied.
   - `dispatches`: Once `status` is `'delivered'` or `'cancelled'`, non-admin updates are denied.
   - `remoteRounds`: Once `status` is `'resolved'` or `'cancelled'`, non-admin updates are denied.
6. **Strict Action-Based Updates**: Every `allow update` validates `isValid[Entity](incoming())`, enforces immutable `createdBy`/`createdAt`/`hospitalId`/`id`, enforces `updatedAt == request.time`, and uses `affectedKeys().hasOnly(...)` per action branch.
7. **Size & Pattern Hardening**: Every ID field and path variable is constrained by `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128`). Every string has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Email Spoof**: `{ "email": "eliudoluoch246@gmail.com", "email_verified": false }` attempting `read` on `/users/otherUid` → `PERMISSION_DENIED`.
2. **Self-Assigned Admin Role**: New user calling `setDoc('/users/attacker', { ..., role: 'admin' })` → `PERMISSION_DENIED`.
3. **Role Escalation Update**: Nurse calling `updateDoc('/users/nurse1', { role: 'admin', updatedAt: serverTimestamp() })` → `PERMISSION_DENIED`.
4. **Shadow Field Injection on Dispatch**: `create('/dispatches/d1', { ..., isVerified: true })` → `PERMISSION_DENIED`.
5. **Cross-Owner Spoofing on Patient**: `create('/patients/p1', { ..., createdBy: 'other-uid' })` → `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: `create('/dispatches/d2', { ..., createdAt: Timestamp('2020-01-01') })` → `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: `create('/patients/' + 'a'.repeat(500), { ... })` → `PERMISSION_DENIED`.
8. **Terminal State Bypass (Delivered Dispatch)**: `update('/dispatches/d_done', { status: 'queued', updatedAt: serverTimestamp() })` → `PERMISSION_DENIED`.
9. **Terminal State Bypass (Resolved Round)**: `update('/remoteRounds/r_done', { resolutionNote: 'tampered', updatedAt: serverTimestamp() })` → `PERMISSION_DENIED`.
10. **PII Blanket Read Attempt**: User A calling `getDoc('/users/userB')` → `PERMISSION_DENIED`.
11. **Value Poisoning (Oversized Summary)**: `create('/remoteRounds/r1', { ..., summary: 'x'.repeat(2000) })` → `PERMISSION_DENIED`.
12. **Unscoped List Scraping**: User calling `getDocs(collection(db, 'patients'))` without `where('hospitalId', '==', 'st-jude-l2')` or without a `/staff_public` profile → `PERMISSION_DENIED`.
