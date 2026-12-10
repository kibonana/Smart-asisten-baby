# Security Specification — Smart Baby Assistant Firestore Rules

## 1. Data Invariants
1. **Strict `store_id` Isolation**: Every store-scoped document under `/stores/{storeId}/*` MUST carry `store_id == int(storeId)` matching the parent `{storeId}` path segment, and the parent `/stores/{storeId}` document MUST exist (`exists(...)`).
2. **Immutable Identity & Audit Keys**: On updates, `store_id`, document IDs (`id` / `receiptNumber`), and `createdAt` cannot be modified.
3. **Terminal Order State Locking**: An order starts as `status == 'incoming'` (or `'printed'` on initial migration) and may transition `incoming -> printed` with `printedAt` and `printerName`. Once `status == 'printed'`, non-admin clients CANNOT revert `status` back to `'incoming'` or alter order items/totals.
4. **No Oversized Payloads / Shadow Fields**: Every collection enforces `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update, plus explicit `.size()` bounds on every string and array (`items.size() <= 100`).
5. **No Plaintext Credentials**: `/stores/{storeId}` never stores passwords or raw password hashes; `/stores/{storeId}/settings/{settingId}` only accepts salted cryptographic verifiers (`algo in ['pbkdf2', 'iter-fnv']`) or store payment settings (`settingType == 'payment_config'`).
6. **Zero Cross-Store List Scraping**: Every `allow list` check validates `resource.data.store_id == int(storeId)` (for store subcollections) or `resource.data.isRegistered == true` (for `/stores`).
7. **Cryptographic Online Payment Settlement**: Orders created with `bank_transfer` or `ewallet_qris` MUST start in `paymentStatus == 'pending_online'` with a 64-char SHA-256 `paymentCommitHash`. Transitioning to `paid` requires the matching 64-char `paymentVerificationProof` preimage (`hashing.sha256(proof).toHexString().lower() == existing().paymentCommitHash.lower()`). Unpaid online orders CANNOT transition to `status == 'printed'`.

## 2. Dirty Dozen Payloads (Must All Yield `PERMISSION_DENIED`)
1. **Cross-Store Product Poisoning**: Creating `/stores/1/products/10` with `store_id: 2`.
2. **Orphaned Subcollection Write**: Creating `/stores/999999/orders/SBA-1` when `/stores/999999` does not exist.
3. **Shadow Field Injection**: Creating a product with an extra ghost field `isVerifiedAdmin: true`.
4. **Oversized ID Poisoning**: Writing `/stores/1/orders/<200-char string>` violating `isValidId()`.
5. **Order Status Rollback**: Updating a `status == 'printed'` order back to `status: 'incoming'`.
6. **Order Total Tampering After Print**: Updating `totalAmount` on an already created order.
7. **Unbounded Array Bomb**: Creating an order with `items` containing 101+ elements or empty `items: []`.
8. **Negative Price / Stock Attack**: Creating or updating a product with `storePrice: -5000` or `stockQty: -3`.
9. **Rating Range Bypass**: Creating a review with `rating: 99` or `rating: 0`.
10. **Invalid Category Slug**: Creating a product with `categorySlug: 'unknown-cat'`.
11. **Store ID Mutation on Update**: Updating a product under `/stores/1/products/5` to change `store_id` to `2`.
12. **Plaintext Password Ghost Field**: Writing `plainPassword` into `/stores/1/settings/staff_auth`.
13. **Client Payment Spoofing**: Creating or updating an online order directly to `paymentStatus: 'paid'` without the server-held SHA-256 commit-reveal `paymentVerificationProof`.
14. **Unpaid Online Order Print Bypass**: Updating an online order with `paymentStatus: 'pending_online'` directly to `status: 'printed'`.
