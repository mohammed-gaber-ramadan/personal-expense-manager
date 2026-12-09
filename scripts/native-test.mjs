import { registerHooks, stripTypeScriptTypes } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (e) {
      if (specifier.startsWith(".")) {
        const u = new URL(specifier + ".ts", context.parentURL);
        if (existsSync(fileURLToPath(u))) return next(u.href, context);
      }
      throw e;
    }
  },
  load(url, context, next) {
    if (url.endsWith(".ts"))
      return {
        format: "module",
        source: stripTypeScriptTypes(readFileSync(fileURLToPath(url), "utf8"), {
          mode: "strip",
        }),
        shortCircuit: true,
      };
    return next(url, context);
  },
});
await import("../tests/finance.test.ts");
await import("../tests/crypto.test.ts");
await import("../tests/migrations.test.ts");
