import { getAuth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { requireProductionConfig } from "@/lib/production";
export const runtime = "nodejs";
export async function GET(req: Request) {
  try {
    requireProductionConfig();
    return await toNextJsHandler(getAuth()).GET(req);
  } catch {
    return Response.json(
      {
        error:
          "Authentication is not configured. Ask the deployment owner to complete setup.",
      },
      { status: 503 },
    );
  }
}
export async function POST(req: Request) {
  try {
    requireProductionConfig();
    return await toNextJsHandler(getAuth()).POST(req);
  } catch {
    return Response.json(
      {
        error:
          "Authentication service unavailable. Check deployment and email setup.",
      },
      { status: 503 },
    );
  }
}
