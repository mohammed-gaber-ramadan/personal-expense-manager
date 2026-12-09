import { access, apiError, sameOrigin } from "@/lib/access";
import { encryptBackup, decryptBackup, csv } from "@/lib/backup";
import { db, persist, readWorkspace } from "@/lib/db";
import { wrap } from "@/lib/wrap";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    if (Number(req.headers.get("content-length")) > 22 * 1024 * 1024)
      throw Error("Backup exceeds size limit.");
    const { id, state } = await access(req, true);
    const body = await req.json();
    if (body.action === "csv")
      return new Response(csv(state), {
        headers: {
          "Content-Type": "text/csv;charset=utf-8",
          "Content-Disposition": 'attachment; filename="transactions.csv"',
        },
      });
    if (body.action === "export")
      return new Response(await encryptBackup(state, body.passphrase), {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition":
            'attachment; filename="personal-expense-manager.pem"',
        },
      });
    const decoded = await decryptBackup(body.file, body.passphrase);
    if (body.action === "preview")
      return Response.json({
        created: decoded.created,
        counts: decoded.counts,
        currency: decoded.state.preferences.currency,
      });
    if (body.action !== "restore" || body.confirm !== "REPLACE")
      throw Error("Type REPLACE to confirm restoring your records.");
    db().transaction(() => {
      const current = readWorkspace(id);
      const snapshot = wrap(JSON.stringify(current));
      db()
        .prepare("INSERT INTO restore_snapshot VALUES (?,?,?,?)")
        .run(crypto.randomUUID(), id, new Date().toISOString(), snapshot);
      db()
        .prepare("UPDATE backup_schedule SET enabled=0 WHERE workspace_id=?")
        .run(id);
      db()
        .prepare(
          "UPDATE backup_job SET status='cancelled' WHERE workspace_id=? AND status!='verified'",
        )
        .run(id);
      persist(id, decoded.state, body.revision);
      db()
        .prepare("INSERT INTO audit_event VALUES (?,?,?,?)")
        .run(
          crypto.randomUUID(),
          id,
          "workspace.restore",
          new Date().toISOString(),
        );
    })();
    return Response.json({ state: readWorkspace(id) });
  } catch (e) {
    return apiError(e);
  }
}
