import { existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (existsSync(".env.local")) {
  console.log("Existing .env.local preserved.");
} else {
  writeFileSync(
    ".env.local",
    `DATABASE_PATH=./data/expense.sqlite\nBETTER_AUTH_URL=http://localhost:3000\nBETTER_AUTH_SECRET=${randomBytes(48).toString("base64url")}\nDEPLOYMENT_KEY=${randomBytes(32).toString("hex")}\n`,
    { mode: 0o600 },
  );
  console.log(
    "Private local configuration created. Local verification mail is captured in data/mail. Configure SMTP and Google separately for deployment.",
  );
}
