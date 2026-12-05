// Write src/version.ts from package.json so the MCP serverInfo.version can
// never drift from the published version (it reported 0.2.0 at 0.3.0).
// Runs before typecheck, test and build; the file is generated, not committed.
import { readFileSync, writeFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const target = new URL("../src/version.ts", import.meta.url);
const content = `// Generated from package.json by scripts/sync-version.mjs — do not edit.\nexport const VERSION = ${JSON.stringify(version)};\n`;
let current = "";
try { current = readFileSync(target, "utf8"); } catch { /* first run */ }
if (current !== content) writeFileSync(target, content);
