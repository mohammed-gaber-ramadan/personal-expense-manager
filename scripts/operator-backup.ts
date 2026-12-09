import { db } from "../src/lib/db";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
const target = process.argv[2];
if (!target)
  throw Error(
    "Pass a new absolute destination for an operator database backup.",
  );
if (existsSync(target))
  throw Error("Refusing to overwrite an existing backup.");
await db().backup(resolve(target));
console.log(
  "Consistent operator backup completed. Protect this file and verify a recovery drill separately.",
);
