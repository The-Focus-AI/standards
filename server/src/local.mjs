// Run the skills server with node:http for local development.
//
//   GITHUB_CLIENT_ID=… GITHUB_CLIENT_SECRET=… [DATABASE_URL=…] npm run dev --prefix server
//
// Without DATABASE_URL it uses the in-memory store. It serves only the MCP and
// OAuth paths; use `mise run handbook:preview` for the static site.

import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { configFromEnv, createSkillsHandler } from "./app.mjs";
import { NeonUsageStore } from "./usage.mjs";

const skillsDir = process.env.SKILLS_DIR ?? fileURLToPath(new URL("../../skills", import.meta.url));
const config = configFromEnv(skillsDir, fileURLToPath(new URL("../..", import.meta.url)));
if (config.store instanceof NeonUsageStore) await config.store.setupTables();
const handler = await createSkillsHandler(config);
const port = Number(process.env.PORT ?? 7710);
createServer((req, res) => void handler(req, res)).listen(port, "127.0.0.1", () => {
  console.log(`focus-skills on http://127.0.0.1:${port}/mcp (${process.env.DATABASE_URL ? "Neon" : "memory"} store)`);
});
