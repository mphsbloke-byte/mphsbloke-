# Security Specification — Portal Warga Blok E MPHS

## 1. Data Invariants
- Default-deny catch-all at root blocks all unlisted paths.
- Only verified admin (`mphsbloke@gmail.com` with `email_verified == true`) can create, update, or delete portal settings, reports, announcements, resident entries, and organizational members in Firestore.
- Document IDs must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
- All string fields enforce explicit minimum/maximum length bounds synced verbatim with `firebase-blueprint.json`.
- `ownerId` must equal `request.auth.uid` on create and remain immutable on update.
- Timestamps (`createdAt`, `updatedAt`) are strictly checked against `request.time`.
- Password hashes and login secrets are never written to Firestore; Blok/Nomor Rumah authentication uses server-side `scrypt` hashing with per-user salts on Express.

## 2. Adversarial Payloads Covered
1. Unauthenticated read on `/residents/{id}` -> DENIED
2. Unauthenticated write on `/portalSettings/main` -> DENIED
3. Non-admin verified user write on `/reports/{id}` -> DENIED
4. Unverified admin email spoof (`email: mphsbloke@gmail.com, email_verified: false`) -> DENIED
5. Shadow field injection (`isAdmin: true`) on `/announcements/{id}` -> DENIED
6. Oversized `title` (> 160 chars) on `/reports/{id}` -> DENIED
7. Invalid `category` enum on `/announcements/{id}` -> DENIED
8. Invalid document ID (`../../etc`) on `/orgMembers/{id}` -> DENIED
9. Forged `ownerId` mismatch on create -> DENIED
10. Modifying immutable `createdAt` or `ownerId` on update -> DENIED
11. Client-forged `updatedAt` timestamp != `request.time` -> DENIED
12. Non-admin list query on `/residents` -> DENIED
