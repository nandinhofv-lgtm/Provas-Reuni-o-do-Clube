# Security Specification & Payload-First TDD

## 1. Data Invariants
1. Every document in `units`, `members`, `trials`, and `scoreEntries` is strictly owned by `request.auth.uid` (`ownerId == request.auth.uid`) and requires `request.auth.token.email_verified == true`.
2. Every document ID must match `^[a-zA-Z0-9_\\-]+$` and have length `<= 128`.
3. A `Member` cannot exist without a valid `unitId` pointing to an existing `Unit` owned by `request.auth.uid`.
4. A `ScoreEntry` cannot exist without a valid `unitId` pointing to an existing `Unit` owned by `request.auth.uid`.
5. When `ScoreEntry.entryType == "trial"`, `trialId` must be non-empty and reference an existing `Trial` owned by `request.auth.uid`. When `entryType == "extra"`, `trialId` must be `""` and `note` must be non-empty (`size() >= 1`).
6. `ownerId` and `createdAt` are immutable after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
7. No shadow/unknown fields may be written on create or update (`hasOnly(...)` + `affectedKeys().hasOnly(...)`).
8. List queries must explicitly evaluate `resource.data.ownerId == request.auth.uid` without `get()` or `exists()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Create a unit with `request.auth == null`. -> `PERMISSION_DENIED`
2. **Unverified Email Write**: Create a unit with `email_verified == false`. -> `PERMISSION_DENIED`
3. **Identity Spoofing on Create**: Create a unit with `ownerId: "victim-uid"` while signed in as `"attacker-uid"`. -> `PERMISSION_DENIED`
4. **Shadow / Ghost Field Injection**: Create a unit with all valid fields plus `isAdmin: true`. -> `PERMISSION_DENIED`
5. **ID Poisoning**: Create a unit at `/units/` with a 200-char or `$bad` ID. -> `PERMISSION_DENIED`
6. **Orphan Member Reference**: Create a member referencing a non-existent `unitId` or another user's `unitId`. -> `PERMISSION_DENIED`
7. **Orphan ScoreEntry Trial Reference**: Create a `trial` score entry referencing a non-existent `trialId` or another user's `trialId`. -> `PERMISSION_DENIED`
8. **Extra Points Without Reason or With Fake TrialId**: Create an `extra` score entry with `note: ""` or `trialId: "abc"`. -> `PERMISSION_DENIED`
9. **Client Timestamp Tampering**: Create or update a unit with a backdated `createdAt` or `updatedAt != request.time`. -> `PERMISSION_DENIED`
10. **Immutable Field Hijack on Update**: Update a unit attempting to change `ownerId` or `createdAt`. -> `PERMISSION_DENIED`
11. **Value Poisoning on Update**: Update `points` on a score entry to a string `"9999"` or out-of-range `999999999`. -> `PERMISSION_DENIED`
12. **Blanket List Scraping**: Attempt `list` query on `units` without `where('ownerId', '==', auth.uid)`. -> `PERMISSION_DENIED`
