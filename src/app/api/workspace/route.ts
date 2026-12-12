import { access, apiError, sameOrigin } from "@/lib/access";
import { mutate } from "@/lib/db";
import { applyAction } from "@/lib/actions";
import { syncAttachments, trustedAttachments } from "@/lib/attachment-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const { state, session } = await access(req);
    return Response.json(
      {
        state,
        user: { name: session.user.name, email: session.user.email },
        providers: {
          google: Boolean(
            process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
          ),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return apiError(e);
  }
}
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    if (Number(req.headers.get("content-length")) > 50000)
      throw Error("Request too large.");
    const { id } = await access(req);
    const body = await req.json();
    if (
      typeof body.key !== "string" ||
      body.key.length > 100 ||
      !Number.isInteger(body.revision)
    )
      throw Error("Invalid request.");
    const state = mutate(id, body.revision, body.key, body.action, (s) => {
      // Validate and link files inside the same write transaction as the ledger.
      if (body.action === "transaction" && body.data?.attachments)
        body.data.attachments = trustedAttachments(
          id,
          body.data.attachments,
          body.data.id,
        );
      applyAction(s, body.action, body.data);
      syncAttachments(id, s);
    });
    return Response.json({ state });
  } catch (e) {
    return apiError(e);
  }
}
