import { betterAuth } from "better-auth";
import { db, deleteWorkspaceData } from "./db";
import { mkdirSync, writeFileSync } from "node:fs";
import nodemailer from "nodemailer";
import { randomBytes } from "node:crypto";
async function send(to: string, subject: string, url: string) {
  if (process.env.SMTP_HOST) {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 1025),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    });
    await transport.sendMail({
      from: process.env.SMTP_FROM,
      to,
      subject,
      text: `${subject}\n\n${url}\n\nIf you did not request this, ignore this message.`,
    });
  } else if (
    process.env.NODE_ENV !== "production" ||
    ["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000").hostname,
    )
  ) {
    mkdirSync("data/mail", { recursive: true });
    writeFileSync(
      `data/mail/${randomBytes(12).toString("hex")}.json`,
      JSON.stringify({ to, subject, url }),
    );
  } else throw Error("Production email delivery is not configured.");
}
const secret = process.env.BETTER_AUTH_SECRET;
function createAuth() {
  return betterAuth({
    database: db(),
    secret:
      secret ||
      (process.env.NODE_ENV === "production"
        ? undefined
        : "local-development-secret-change-before-deployment-0001"),
    baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) =>
        send(user.email, "Reset your password", url),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) =>
        send(user.email, "Verify your email", url),
    },
    onAPIError: { errorURL: "/signin/" },
    socialProviders:
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET,
              prompt: "select_account",
            },
          }
        : {},
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: [],
        allowDifferentEmails: false,
        // AUTH-01: a Google sign-in never silently joins an existing email account;
        // linking happens only from Settings while signed in, after confirmation.
        disableImplicitLinking: true,
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => {
          deleteWorkspaceData(user.id);
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      freshAge: 60 * 10,
    },
    rateLimit: { enabled: true, window: 60, max: 30, storage: "database" },
    advanced: {
      skipTrailingSlashes: true,
      useSecureCookies:
        process.env.BETTER_AUTH_URL?.startsWith("https://") || false,
    },
  });
}
let instance: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
  return (instance ??= createAuth());
}
