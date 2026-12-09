import { getAuth } from "./auth";
import { workspace } from "./db";
import { requireProductionConfig } from "./production";
export async function access(req: Request, sensitive = false) {
  requireProductionConfig();
  const session = await getAuth().api.getSession({ headers: req.headers });
  if (!session) throw Error("UNAUTHORIZED");
  if (
    sensitive &&
    Date.now() - new Date(session.session.createdAt).getTime() > 600000
  )
    throw Error("Recent sign-in required. Sign out and sign in again.");
  return { ...workspace(session.user.id, session.user.name), session };
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    origin !== new URL(process.env.BETTER_AUTH_URL || req.url).origin
  )
    throw Error("Invalid request origin.");
}
export function apiError(e: unknown) {
  const msg = e instanceof Error ? e.message : "Request failed.";
  return Response.json(
    { error: msg },
    {
      status:
        msg === "UNAUTHORIZED" ? 401 : msg.startsWith("CONFLICT") ? 409 : 400,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
