// Vercel Node function entry. The build (scripts/build-vercel.mjs) bundles this
// file with skills/ beside it and routes only the server paths here; the static
// handbook answers everything else. Tables are created on the first request of
// each instance (idempotent DDL).

import { fileURLToPath } from "node:url";
import { configFromEnv, createSkillsHandler } from "./app.mjs";
import { NeonUsageStore } from "./usage.mjs";

let ready;

async function init() {
  // __STANDARDS_REF__ is the built commit, defined by scripts/build-vercel.mjs.
  const config = configFromEnv(
    fileURLToPath(new URL("./skills", import.meta.url)),
    fileURLToPath(new URL("./standards", import.meta.url)),
    { STANDARDS_REF: __STANDARDS_REF__, ...process.env },
  );
  if (config.store instanceof NeonUsageStore) await config.store.setupTables();
  else console.warn("[focus-skills] DATABASE_URL is not set: OAuth state and usage are in memory and lost per instance");
  return createSkillsHandler(config);
}

export default async function handler(req, res) {
  ready ??= init().catch((error) => {
    ready = undefined;
    throw error;
  });
  await (await ready)(req, res);
}
