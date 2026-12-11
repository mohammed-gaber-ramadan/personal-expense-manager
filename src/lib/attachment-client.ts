"use client";
import type { Attachment } from "./model";
import { checkUpload, cleanFileName } from "./attachment-types";
import type { BackupFile } from "./backup";

/**
 * Attachments from the browser's point of view. A signed-in workspace stores files on the server
 * (/api/attachments, owner-checked). The synthetic demo keeps them in this browser (IndexedDB),
 * isolated from any real account.
 */
type Mode = "demo" | "server";
const DB = "pem-demo-files",
  STORE = "files";

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx<T>(
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await idb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const req = fn(transaction.objectStore(STORE));
    transaction.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error || Error("The file could not be uploaded."));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function uploadAttachment(
  mode: Mode,
  file: File,
): Promise<Attachment> {
  if (mode === "demo") {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = checkUpload(bytes);
    const meta: Attachment = {
      id: crypto.randomUUID(),
      name: cleanFileName(file.name, type),
      type,
      size: bytes.length,
    };
    await tx("readwrite", (s) => s.put(new Blob([bytes], { type }), meta.id));
    return meta;
  }
  const body = new FormData();
  body.append("file", file);
  const r = await fetch("/api/attachments/", { method: "POST", body });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(data.error || "The file could not be uploaded.");
  return data.attachment as Attachment;
}

/** A URL the browser can show or download. Revoke demo object URLs when done. */
export async function attachmentUrl(
  mode: Mode,
  a: Attachment,
  download = false,
) {
  if (mode === "demo") {
    const blob = await tx<Blob | undefined>(
      "readonly",
      (s) => s.get(a.id) as IDBRequest<Blob | undefined>,
    );
    if (!blob)
      throw Error("This file is no longer in this browser's demo storage.");
    return URL.createObjectURL(blob);
  }
  return `/api/attachments/?id=${encodeURIComponent(a.id)}${download ? "&download=1" : ""}`;
}

export async function downloadAttachment(mode: Mode, a: Attachment) {
  const href = await attachmentUrl(mode, a, true);
  const link = document.createElement("a");
  link.href = href;
  link.download = a.name;
  document.body.append(link);
  link.click();
  link.remove();
  if (mode === "demo") setTimeout(() => URL.revokeObjectURL(href), 4000);
}

function toBase64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Demo backups carry the browser's files like server backups do. */
export async function demoBackupFiles(
  list: Attachment[],
): Promise<BackupFile[]> {
  const out: BackupFile[] = [];
  for (const a of list) {
    const blob = await tx<Blob | undefined>(
      "readonly",
      (s) => s.get(a.id) as IDBRequest<Blob | undefined>,
    );
    if (!blob)
      throw Error("This file is no longer in this browser's demo storage.");
    out.push({
      id: a.id,
      type: a.type,
      data: toBase64(new Uint8Array(await blob.arrayBuffer())),
    });
  }
  return out;
}
export async function demoRestoreFiles(files: BackupFile[]) {
  await tx("readwrite", (s) => s.clear());
  for (const f of files) {
    const bytes = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0));
    await tx("readwrite", (s) =>
      s.put(new Blob([bytes], { type: f.type }), f.id),
    );
  }
}
