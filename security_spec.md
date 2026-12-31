# Daybloom Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. Every document lives under `/users/{userId}/...` where `{userId}` MUST equal `request.auth.uid`.
2. Every write requires `request.auth != null && request.auth.token.email_verified == true`.
3. Every document carries an immutable `ownerId` strictly equal to `request.auth.uid`.
4. PII (`email`, profile preferences, financial transactions, budgets, savings goals, journal entries) is strictly isolated under `/users/{userId}/...` and readable only by the owner.
5. Every `allow list` verifies `isOwner(userId) && resource.data.ownerId == request.auth.uid`.
6. Every single-document `get`, `create`, `update`, and `delete` enforces `isValidId(docId)`.
7. Every create requires `createdAt == request.time` and `updatedAt == request.time`; every update preserves `createdAt == existing().createdAt` and sets `updatedAt == request.time`.
8. Every create enforces both `hasAll(...)` and `hasOnly(...)` to block shadow fields; every update calls `isValid[Entity](incoming())` and checks `affectedKeys().hasOnly(...)`.
9. Every string enforces an explicit `.size()` upper bound; every list (`tags`, `hiddenWidgets`, `milestones`, `ingredients`, `instructions`) enforces a strict max length.
10. Financial `amount`, `limitAmount`, `targetAmount`, and `currentAmount` must be finite numbers `>= 0` (and bounded `<= 1000000000`).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: User B attempts `get /users/userA/transactions/tx1`.
2. **Cross-user list**: User B attempts `list /users/userA/habits`.
3. **Owner spoofing on create**: User A creates a habit with `ownerId: "userB"`.
4. **Owner hijack on update**: User A updates a transaction changing `ownerId` to `"userB"`.
5. **Shadow field injection**: User A creates a book with unexpected `isAdmin: true`.
6. **Unverified email write**: Unverified token (`email_verified: false`) tries to create a journal entry.
7. **Timestamp forgery**: User A creates a task with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Immutable createdAt tampering**: User A updates a goal changing `createdAt`.
9. **ID poisoning**: User A creates a note with document ID of 500 characters or invalid symbols (`../admin`).
10. **String exhaustion**: User A creates a habit with a 10,000-character `name`.
11. **Value type poisoning**: User A updates a transaction setting `amount: "five hundred"` or `amount: -50`.
12. **Array bombing**: User A creates a recipe with 500 items in `ingredients` or a journal entry with 100 `tags`.
