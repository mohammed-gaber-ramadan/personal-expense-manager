import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
function key() {
  const v = process.env.DEPLOYMENT_KEY;
  if (!v || !/^[a-fA-F0-9]{64}$/.test(v))
    throw Error(
      "Set DEPLOYMENT_KEY to 64 random hex characters to protect stored recovery snapshots and credentials.",
    );
  return Buffer.from(v, "hex");
}
export function wrap(value: string) {
  const nonce = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), nonce);
  const bytes = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [nonce, cipher.getAuthTag(), bytes]
    .map((b) => b.toString("base64"))
    .join(".");
}
export function unwrap(value: string) {
  const [nonce, tag, bytes] = value
    .split(".")
    .map((s) => Buffer.from(s, "base64"));
  const cipher = createDecipheriv("aes-256-gcm", key(), nonce);
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(bytes), cipher.final()]).toString("utf8");
}
