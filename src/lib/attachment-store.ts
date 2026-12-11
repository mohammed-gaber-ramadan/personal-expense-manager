import { db } from "./db";
import {
  ATTACHMENT_LIMITS,
  type Attachment,
  type AttachmentType,
  type State,
} from "./model";
import { checkUpload, cleanFileName } from "./attachment-types";
import type { BackupFile } from "./backup";

/** Server storage for attachments (LED-03). Every query is scoped to the owner's workspace. */

const PENDING_HOURS = 24;

export function saveUpload(
  workspaceId: string,
  name: string,
  bytes: Uint8Array,
): Attachment {
  const type = checkUpload(bytes);
  const d = db();
  return d.transaction(() => {
    // Uploads never linked to a record (abandoned forms) are removed after a day.
    d.prepare(
      "DELETE FROM attachment WHERE workspace_id=? AND transaction_id IS NULL AND created_at < ?",
    ).run(
      workspaceId,
      new Date(Date.now() - PENDING_HOURS * 3600_000).toISOString(),
    );
    const used = d
      .prepare(
        "SELECT COALESCE(SUM(size),0) AS n FROM attachment WHERE workspace_id=?",
      )
      .get(workspaceId) as { n: number };
    if (used.n + bytes.length > ATTACHMENT_LIMITS.workspaceBytes)
      throw Error(
        "Your attachment storage is full (25 MB). Remove some files first.",
      );
    const meta: Attachment = {
      id: crypto.randomUUID(),
      name: cleanFileName(name, type),
      type,
      size: bytes.length,
    };
    d.prepare("INSERT INTO attachment VALUES (?,?,NULL,?,?,?,?,?)").run(
      workspaceId,
      meta.id,
      meta.name,
      meta.type,
      meta.size,
      bytes,
      new Date().toISOString(),
    );
    return meta;
  })();
}

export function readFile(workspaceId: string, id: string) {
  return db()
    .prepare(
      "SELECT name, type, size, data FROM attachment WHERE workspace_id=? AND id=?",
    )
    .get(workspaceId, id) as
    | { name: string; type: AttachmentType; size: number; data: Uint8Array }
    | undefined;
}

/**
 * Replace client-supplied attachment details with the stored ones, so a record can only refer to
 * files this workspace really uploaded.
 */
export function trustedAttachments(
  workspaceId: string,
  list: unknown,
  recordId?: string,
): Attachment[] | undefined {
  if (!Array.isArray(list)) return undefined;
  return list.map((item) => {
    const id = typeof item?.id === "string" ? item.id : "";
    const row = db()
      .prepare(
        "SELECT id, name, type, size, transaction_id FROM attachment WHERE workspace_id=? AND id=?",
      )
      .get(workspaceId, id) as
      (Attachment & { transaction_id: string | null }) | undefined;
    if (!row) throw Error("An attached file was not found. Upload it again.");
    if (row.transaction_id && row.transaction_id !== recordId)
      throw Error(
        "This file already belongs to another record. Upload a separate copy.",
      );
    return { id: row.id, name: row.name, type: row.type, size: row.size };
  });
}

/** After a save: link files to their records and delete files no record uses any more. */
export function syncAttachments(workspaceId: string, state: State) {
  const d = db();
  const owner = new Map<string, string>();
  for (const t of state.transactions)
    for (const a of t.attachments || []) owner.set(a.id, t.id);
  const rows = d
    .prepare("SELECT id, transaction_id FROM attachment WHERE workspace_id=?")
    .all(workspaceId) as { id: string; transaction_id: string | null }[];
  for (const r of rows) {
    const tx = owner.get(r.id);
    if (tx && tx !== r.transaction_id)
      d.prepare(
        "UPDATE attachment SET transaction_id=? WHERE workspace_id=? AND id=?",
      ).run(tx, workspaceId, r.id);
    else if (!tx && r.transaction_id)
      d.prepare("DELETE FROM attachment WHERE workspace_id=? AND id=?").run(
        workspaceId,
        r.id,
      );
  }
}

export function exportFiles(workspaceId: string, state: State): BackupFile[] {
  const files: BackupFile[] = [];
  for (const t of state.transactions)
    for (const a of t.attachments || []) {
      const row = readFile(workspaceId, a.id);
      if (!row)
        throw Error(
          "An attached file is missing from storage. Backup was not created.",
        );
      files.push({
        id: a.id,
        type: row.type,
        data: Buffer.from(row.data).toString("base64"),
      });
    }
  return files;
}

/** Restore: replace this workspace's files with the archive's (runs inside the restore transaction). */
export function replaceFiles(
  workspaceId: string,
  state: State,
  files: BackupFile[],
) {
  const d = db();
  d.prepare("DELETE FROM attachment WHERE workspace_id=?").run(workspaceId);
  const byId = new Map(files.map((f) => [f.id, f]));
  for (const t of state.transactions)
    for (const a of t.attachments || []) {
      const f = byId.get(a.id)!;
      d.prepare("INSERT INTO attachment VALUES (?,?,?,?,?,?,?,?)").run(
        workspaceId,
        a.id,
        t.id,
        a.name,
        a.type,
        a.size,
        Buffer.from(f.data, "base64"),
        new Date().toISOString(),
      );
    }
}
