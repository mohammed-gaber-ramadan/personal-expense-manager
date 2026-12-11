import { access, apiError, sameOrigin } from "@/lib/access";
import { readFile, saveUpload } from "@/lib/attachment-store";
import { ATTACHMENT_LIMITS } from "@/lib/model";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Upload one receipt or file (multipart field "file"). It is linked to a record when the record is saved. */
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    if (
      Number(req.headers.get("content-length")) >
      ATTACHMENT_LIMITS.fileBytes + 64 * 1024
    )
      throw Error("Each file must be 5 MB or smaller.");
    const { id } = await access(req);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw Error("Choose a file to attach.");
    const meta = saveUpload(
      id,
      file.name,
      new Uint8Array(await file.arrayBuffer()),
    );
    return Response.json(
      { attachment: meta },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return apiError(e);
  }
}

/** Preview (inline) or download one of the signed-in user's own files: ?id=…[&download=1]. */
export async function GET(req: Request) {
  try {
    const { id } = await access(req);
    const url = new URL(req.url);
    const file = readFile(id, url.searchParams.get("id") || "");
    if (!file)
      return Response.json(
        { error: "File not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    const disposition = url.searchParams.get("download")
      ? "attachment"
      : "inline";
    const ascii = file.name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
    return new Response(Buffer.from(file.data), {
      headers: {
        "Content-Type": file.type,
        "Content-Length": String(file.size),
        "Content-Disposition": `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch (e) {
    return apiError(e);
  }
}
