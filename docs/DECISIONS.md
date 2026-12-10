# Stack decisions

## 2026-12-09 — Node-maintained SQLite driver

The requested stack stays Next.js App Router, React, TypeScript, SQLite on persistent disk, Node 24 LTS and Better Auth. Initial source used better-sqlite3. Its native binary was absent and this environment refused GitHub/Node header downloads. Use Node 24's `node:sqlite` DatabaseSync instead: the Better Auth SQLite documentation explicitly supports it, and the installed @better-auth/kysely-adapter contains the NodeSqliteDialect and DatabaseSync detection. This removes a native-addon distribution dependency while retaining an actual SQLite database, WAL, enforced foreign keys, prepared statements and write transactions.

The thin AppDatabase subclass adds immediate transaction and pragma helpers, plus delegates consistent operator backups to Node's SQLite backup API. It remains a DatabaseSync instance for Better Auth. No application-only memory database or server-data browser fallback is introduced. Auth creation is lazy so build-time collection never opens a production database. Node 24 is a deployment constraint; test the exact release and SQLite driver/API maturity before launch. A dependency lockfile has now been generated from the available installed versions.

## Desktop preview shell (2026-12-09)

Craft Anything serves the browser preview from `out/`. The optional `npm run preview:desktop` command opens that same synthetic demo with Electron and supports `--screenshot <png>` and `--self-test <json>`. It uses context isolation and disables Node in the page. The `main.py` adapter also serves the synthetic demo. Real accounts and data use the Next.js server and SQLite.
