# Stack decisions

## 2026-12-09 — Node-maintained SQLite driver

The requested stack stays Next.js App Router, React, TypeScript, SQLite on persistent disk, Node 24 LTS and Better Auth. Initial source used better-sqlite3. Its native binary was absent and this environment refused GitHub/Node header downloads. Use Node 24's `node:sqlite` DatabaseSync instead: the Better Auth SQLite documentation explicitly supports it, and the installed @better-auth/kysely-adapter contains the NodeSqliteDialect and DatabaseSync detection. This removes a native-addon distribution dependency while retaining an actual SQLite database, WAL, enforced foreign keys, prepared statements and write transactions.

The thin AppDatabase subclass adds immediate transaction and pragma helpers, plus delegates consistent operator backups to Node's SQLite backup API. It remains a DatabaseSync instance for Better Auth. No application-only memory database or server-data browser fallback is introduced. Auth creation is lazy so build-time collection never opens a production database. Node 24 is a deployment constraint; test the exact release and SQLite driver/API maturity before launch. A dependency lockfile has now been generated from the available installed versions.

## Desktop preview shell (2026-12-09)

Electron is a **development-only** dependency used as the preview shell Craft Anything starts for its screenshot and self-test checks (`electron/main.cjs`, package.json `main`). It serves the static synthetic demo from `out/` on 127.0.0.1 with context isolation and no Node in the page, and supports `--screenshot <png>` and `--self-test <json>`. It never touches real accounts, SQLite or secrets; the product remains the Next.js server deployment. `npm run preview:desktop` opens it by hand. The earlier `main.py` adapter stays for non-Windows use.