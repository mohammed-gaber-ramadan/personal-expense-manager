import { ATTACHMENT_LIMITS, type AttachmentType } from "./model";

/**
 * Identify an uploaded file by its first bytes, never by its name or the browser's claim.
 * Only JPEG, PNG, WebP, GIF and PDF are accepted (no SVG/HTML, which could carry scripts).
 */
export function sniffType(bytes: Uint8Array): AttachmentType | null {
  const at = (i: number, ...v: number[]) =>
    v.every((b, k) => bytes[i + k] === b);
  if (bytes.length < 12) return null;
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50))
    return "image/webp";
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  return null;
}

/** A display name that is safe to show and to put in a download header. */
export function cleanFileName(name: string, type: AttachmentType) {
  const ext = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "application/pdf": "pdf",
  }[type];
  const base = (name || "file")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.[A-Za-z0-9]{1,5}$/, "")
    .slice(0, 120)
    .trim();
  return `${base || "file"}.${ext}`;
}

/** Validate size and content; returns the trusted type or throws a user-facing message. */
export function checkUpload(bytes: Uint8Array) {
  if (!bytes.length) throw Error("The file is empty.");
  if (bytes.length > ATTACHMENT_LIMITS.fileBytes)
    throw Error("Each file must be 5 MB or smaller.");
  const type = sniffType(bytes);
  if (!type)
    throw Error(
      "Only JPG, PNG, WebP, GIF images and PDF files can be attached.",
    );
  return type;
}

export const isImage = (type: string) => type.startsWith("image/");

export function fileSize(bytes: number, language = "en") {
  const unit = bytes >= 1024 * 1024 ? "MB" : "KB";
  const value = bytes / (unit === "MB" ? 1024 * 1024 : 1024);
  return (
    new Intl.NumberFormat(language === "ar" ? "ar-EG" : "en", {
      maximumFractionDigits: value < 10 ? 1 : 0,
    }).format(Math.max(value, 0.1)) +
    " " +
    (language === "ar" ? (unit === "MB" ? "م.ب" : "ك.ب") : unit)
  );
}
