# Security work in progress

VaultX is an experimental password manager. Use dummy data only.

- AES-256-GCM with random 96-bit IVs and record-specific authenticated context.
- PBKDF2-HMAC-SHA-256, 600,000 iterations, random 128-bit per-user salt.
- Nonextractable key held in memory; lock on backgrounding, manual lock or five minutes of inactivity.
- Firestore rules enforce ownership and ciphertext-only new records; deploying these rules is a separate Firebase administrator action.
- Legacy plaintext records are hidden, not deleted or migrated. A deliberate migration and historical exposure assessment are required before production use.
- Metadata (owner, creation time, favorite/trash flags) remains visible to Firestore.
- No independent cryptographic audit, breach checking, account recovery or protection from malicious client code is claimed.
