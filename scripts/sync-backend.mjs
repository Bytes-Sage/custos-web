// Copies (never imports) the files custos-web needs from custos-backend.
// Re-run after every deploy or `seed.sh`, because the demo vault address changes.
//   node scripts/sync-backend.mjs [path/to/custos-backend]
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backend = path.resolve(process.argv[2] ?? path.join(web, "../custos-backend"));

mkdirSync(path.join(web, "lib/deployments"), { recursive: true });
for (const f of ["aevum.json", "aevum.demo.json"]) {
  copyFileSync(path.join(backend, "contracts/deployments", f), path.join(web, "lib/deployments", f));
}
for (const f of ["abi.ts", "errors.ts", "format.ts"]) {
  const body = readFileSync(path.join(backend, "shared/src", f), "utf8");
  writeFileSync(path.join(web, "lib", f), `// Copied from custos-backend/shared/src/${f} by scripts/sync-backend.mjs. Do not edit.\n${body}`);
}
console.log(`synced from ${backend}`);
