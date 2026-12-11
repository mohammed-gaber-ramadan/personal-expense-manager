// Room for 25 MB of attachments (base64) plus records.
const LIMIT = 48 * 1024 * 1024;
function b64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function derive(passphrase: string, salt: Uint8Array) {
  if (typeof passphrase !== "string" || passphrase.length < 12)
    throw Error("Use a recovery passphrase of at least 12 characters.");
  const raw = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: 310000,
      hash: "SHA-256",
    },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encryptArchive(payload: unknown, passphrase: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    nonce = crypto.getRandomValues(new Uint8Array(12));
  const header = {
    format: "pem-backup",
    version: 1,
    created: new Date().toISOString(),
    cipher: "AES-256-GCM",
    kdf: "PBKDF2-SHA256",
    iterations: 310000,
    salt: b64(salt),
    nonce: b64(nonce),
  };
  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: nonce,
      additionalData: new TextEncoder().encode(JSON.stringify(header)),
    },
    await derive(passphrase, salt),
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  return JSON.stringify({ header, payload: b64(new Uint8Array(encrypted)) });
}
export async function decryptArchive(file: string, passphrase: string) {
  if (typeof file !== "string" || file.length > LIMIT)
    throw Error("Backup exceeds the 48 MB size limit.");
  let envelope;
  try {
    envelope = JSON.parse(file);
  } catch {
    throw Error("This file is not a valid backup.");
  }
  const h = envelope?.header;
  if (h?.version > 1)
    throw Error(
      "This backup is from a newer version. Update the application first.",
    );
  if (
    !h ||
    h.format !== "pem-backup" ||
    h.version !== 1 ||
    h.cipher !== "AES-256-GCM" ||
    h.kdf !== "PBKDF2-SHA256" ||
    h.iterations !== 310000 ||
    typeof h.created !== "string" ||
    !Number.isFinite(Date.parse(h.created)) ||
    typeof h.salt !== "string" ||
    h.salt.length !== 24 ||
    typeof h.nonce !== "string" ||
    h.nonce.length !== 16 ||
    typeof envelope.payload !== "string" ||
    Object.keys(h).sort().join(",") !==
      "cipher,created,format,iterations,kdf,nonce,salt,version"
  )
    throw Error("Unsupported or invalid backup header.");
  try {
    const plain = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: unb64(h.nonce),
        additionalData: new TextEncoder().encode(JSON.stringify(h)),
      },
      await derive(passphrase, unb64(h.salt)),
      unb64(envelope.payload),
    );
    return {
      payload: JSON.parse(new TextDecoder().decode(plain)),
      created: h.created as string,
    };
  } catch {
    throw Error(
      "Wrong recovery passphrase or corrupted backup. No records have changed.",
    );
  }
}
