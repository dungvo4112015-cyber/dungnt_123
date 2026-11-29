# Security Specification — Vượt Sóng Ra Đảo

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/playerProgress/{userId}` belongs exclusively to `request.auth.uid == userId`, with `ownerId == request.auth.uid`.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Zero PII Exposure**: Neither `playerProgress` nor `voyageRecords` stores email addresses, phone numbers, or street addresses. No cross-user reads or blanket `allow list` rules exist.
4. **Strict Key & Size Enforcement**: Every create enforces `keys().hasAll(...) && keys().hasOnly(...)`; every update uses named action branches with `affectedKeys().hasOnly(...)` and calls `isValidPlayerProgress(incoming())`. Every string is size-bounded; every integer is range-bounded.
5. **Immutable Audit Fields & Server Timestamps**: `ownerId` and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create/update.
6. **Immutable Voyage Logs**: `/voyageRecords/{recordId}` documents are append-only (`allow update: if false`), readable/listable only where `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create** on `/playerProgress/user123` (`request.auth == null`) → `PERMISSION_DENIED`.
2. **Unverified Email Write** (`request.auth.token.email_verified == false`) → `PERMISSION_DENIED`.
3. **Identity Spoofing on Progress** (`userA` tries to write `/playerProgress/userB` or sets `ownerId: "userB"`) → `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection** on `/playerProgress/userA` (adds `isAdmin: true` or `role: "admin"`) → `PERMISSION_DENIED`.
5. **Invalid Education Level Enum** (`educationLevelId: "tien-si-hack"`) → `PERMISSION_DENIED`.
6. **Out-of-Bounds Stage / Score Poisoning** (`highestUnlockedStage: 99` or `bestScore: -50`) → `PERMISSION_DENIED`.
7. **Oversized String DoS / Denial-of-Wallet** (`displayName` length 200 chars, or document ID > 128 chars with invalid symbols) → `PERMISSION_DENIED`.
8. **Immutable Field Tampering** (updating `ownerId` or `createdAt` on `/playerProgress/userA`) → `PERMISSION_DENIED`.
9. **Client-Spoofed Timestamp** (`updatedAt` set to past/future timestamp instead of `request.time`) → `PERMISSION_DENIED`.
10. **Cross-User Voyage Record Theft** (`userA` attempts `get` or `list` on `userB`'s `/voyageRecords/{recordId}`) → `PERMISSION_DENIED`.
11. **Voyage Record Tampering** (`userA` attempts `update` on an existing `/voyageRecords/{recordId}`) → `PERMISSION_DENIED`.
12. **Blanket Collection Read / Scraping** (`userA` attempts `list` on `/playerProgress` or unscoped `list` on `/voyageRecords` without `ownerId == uid`) → `PERMISSION_DENIED`.
