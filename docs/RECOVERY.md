# Portable backup contract v1

Extension `.pem` here means Personal Expense Manager JSON archive, not a certificate. Maximum accepted archive size: 48 MiB. Envelope header: format, version, creation UTC timestamp, AES-256-GCM, PBKDF2-SHA256, 310000 iterations, 16-byte random salt, 12-byte random nonce. The complete serialized header is authenticated as additional data. The payload contains an authenticated manifest (inventory, schema version, object counts) and the state. Authentication tag is appended by Web Crypto AES-GCM. Unique salt and nonce are generated per archive. Use a recovery passphrase of at least 12 characters; there is no default or recovery backdoor. Memory of the passphrase is not retained server-side for manual downloads.

Wrong passphrase/corruption, future formats, duplicate IDs, broken hierarchy/references, incorrect entry signs/amounts and over-refunds are rejected before writes. Preview is read-only. Restore requires a session less than 10 minutes old, matching workspace revision and typing REPLACE. In one database transaction, capture a deployment-key-encrypted snapshot, disable backup scheduling, cancel unfinished backup jobs and replace workspace finance data. Destination auth identity, sessions and Drive credentials remain. Any exception rolls back the entire transaction. Occurrence identities are preserved. Transactions hold the SQLite write lock, preventing worker races.

Changing the passphrase applies to future archives; older copies still require their original passphrase. An archive is not a verified backup merely because a download was initiated. Actual recovery needs a decrypt/restore/count/balance comparison. Current format starts at v1; no older released format exists yet. Add a historical supported fixture before changing the format.

The static preview stores an additional pre-restore demo snapshot in this browser. It is synthetic browser data, not a server/operator backup. Clearing browser storage removes it.

## Operator database backups

Use `npm run db:backup -- /absolute/safe/path.sqlite` with all application migrations applied. This calls Node SQLite's consistent backup API; never copy a live WAL database file alone. Encrypt operator backups with the deployment's managed secret tooling and retain them outside the application volume. They contain auth and wrapped integration credentials; they are more sensitive than a per-user archive. Attachments are SQLite blobs and are included in this same consistent database copy.

Recovery drill: stop web/worker processes, preserve the broken database and sidecars, restore the operator copy to a new persistent volume, run `PRAGMA integrity_check`, then start the same application revision. Verify controlled account sign-in, workspace ownership, counts and financial fixture totals. Keep the previous volume until the drill is accepted. Operator retention/deletion policy must be agreed before deployment. Automated consistent-copy/reopen/integrity/totals recovery passes locally. A complete operator deployment recovery drill remains open.

## Data retention and deletion (CFG-01)

- **Delete account and data** (Settings) requires the account password (or a sign-in within the last 10 minutes for Google-only accounts) and typing DELETE. In one SQLite transaction it removes every workspace row (accounts, methods, categories, transactions and entries, rules and occurrences, budgets), backup schedules and jobs, the stored Drive connection, restore snapshots, idempotency keys and audit events; Better Auth then removes the user, linked sign-in methods and all sessions. Future jobs stop because their rows no longer exist.
- **Not deleted by the server:** encrypted archives the user downloaded, and backup files already in the user's own Google Drive. The app cannot reach downloaded files; app-created Drive files stay unless the user removes them (an explicit "delete app-managed Drive copies" option belongs to DRV-01 and is not built yet).
- **Operator database backups** taken before the deletion still contain the user until they age out of the operator's backup rotation. Operators must state that rotation period publicly before launch (open item in REL-01).
- **Trash** keeps transactions restorable indefinitely; trashed records are excluded from balances and reports and are included in portable backups so a restore preserves them.

## Receipt files (LED-03)

Portable schema 1 accepts old archives without attachments. New archives carry a files array inside the authenticated encrypted payload, with ID, content type and base64 bytes. Each transaction carries its owned file metadata; counts and inventory include attachments. Validation checks unique IDs, references, byte lengths, file signatures and quotas before writes. Up to five files per record, 5 MiB per file and 25 MiB per workspace. Accept JPG, PNG, WebP, GIF and PDF; refuse SVG/HTML and unknown types. CSV lists file names and does not contain file bytes.

Pre-restore snapshots with attachments contain {state, files}; older snapshots without files contain the state directly. Operators must handle both forms when recovering a safety snapshot using the deployment key. Authenticated downloads require the owner session and use private/no-store and nosniff. Removing a file from an expense deletes its server blob on save. Trash retains receipts so undo works. Abandoned uploads are cleaned on the next upload after 24 hours. Account deletion also removes blobs; existing downloaded and operator copies remain under their retention policy.
