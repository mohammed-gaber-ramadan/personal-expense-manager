import { db, mutate, readWorkspace } from "../src/lib/db";
import { occurrences, postOccurrence, today } from "../src/lib/finance";
const rows = db().prepare("SELECT id FROM workspace").all() as { id: string }[];
let processed = 0;
for (const w of rows) {
  let state = readWorkspace(w.id);
  const due = occurrences(state, today(state.preferences.timezone))
    .filter((o) => o.status === "scheduled" && o.rule.auto)
    .slice(0, 30);
  for (const o of due) {
    try {
      state = mutate(
        w.id,
        state.revision,
        `recurrence:${o.id}`,
        "recurrence.post",
        (s) => {
          postOccurrence(s, o.id);
        },
      );
      processed++;
    } catch (e) {
      if (!(e instanceof Error && e.message.startsWith("CONFLICT"))) throw e;
    }
  }
}
console.log(JSON.stringify({ event: "worker.finished", processed }));
