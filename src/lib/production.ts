export function requireProductionConfig() {
  if (process.env.NODE_ENV !== "production") return;
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32 || secret.includes("replace-with"))
    throw Error(
      "Production authentication is not configured. Set a unique BETTER_AUTH_SECRET.",
    );
  const url = process.env.BETTER_AUTH_URL;
  const local =
    url && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  if (!url?.startsWith("https://") && !local)
    throw Error("Production requires a configured HTTPS origin.");
}
