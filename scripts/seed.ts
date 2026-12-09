import { db, workspace, persist } from "../src/lib/db";
import { demoState } from "../src/lib/demo";
if (process.env.DEMO_MODE !== "true")
  throw Error("Synthetic seed requires DEMO_MODE=true.");
const d = db();
d.prepare("INSERT OR IGNORE INTO user VALUES (?,?,?,?,?,?,?)").run(
  "demo-local",
  "Demo user",
  "demo@example.test",
  1,
  null,
  new Date().toISOString(),
  new Date().toISOString(),
);
const w = workspace("demo-local", "Demo");
if (w.state.transactions.length)
  throw Error("Refusing to overwrite an existing workspace.");
d.transaction(() => persist(w.id, demoState(), w.state.revision))();
console.log(
  "Synthetic demo workspace seeded. No production credentials created.",
);
