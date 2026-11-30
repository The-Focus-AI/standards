// The Focus skills MCP server: this repository's skills/ served over the MCP
// Skills extension by umwelten's mcp-serve, behind GitHub sign-in, recording
// every request.
//
// `createSkillsHandler` returns a plain Node `(req, res)` handler that answers
// only the MCP and OAuth paths (see `isServerPath`), so the same code runs under
// node:http locally and as the Vercel function beside the static handbook.

import { createMcpServeMount, getPublicBaseUrl, loadSkills } from "umwelten";
import { githubOAuthProvider } from "./github.mjs";
import { registerSkillTools } from "./tools.mjs";
import { MemoryUsageStore, NeonUsageStore } from "./usage.mjs";

/** Paths this server owns on standards.thefocus.ai; everything else is the static site. */
export const SERVER_ROUTES = [
  "/mcp",
  "/mcp/health",
  "/oauth/(.*)",
  "/.well-known/oauth-protected-resource(/.*)?",
  "/.well-known/oauth-authorization-server(/.*)?",
];

export function isServerPath(path) {
  return SERVER_ROUTES.some((route) => new RegExp(`^${route}$`).test(path));
}

/**
 * @param {{ skillsDir: string, standardsDir: string, ref?: string, github: object, store: MemoryUsageStore | NeonUsageStore, baseUrl?: string }} config
 */
export async function createSkillsHandler(config) {
  const skills = await loadSkills(config.skillsDir, {
    onWarning: (w) => console.warn(`[focus-skills] ${w.path}: ${w.message}`),
  });
  const servedSkillUris = new Set(skills.entries.map((entry) => entry.uri));
  const mount = createMcpServeMount({
    name: "focus-skills",
    version: "0.1.0",
    upstream: githubOAuthProvider(config.github),
    store: config.store,
    skills,
    registerTools: async (server) => registerSkillTools(server, skills, config.skillsDir, config.standardsDir, config.ref),
    onRequest: (event) => config.store.recordRequest(event, servedSkillUris),
  });

  return async (req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    try {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, POST, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version",
        });
        res.end();
        return;
      }
      if (path === "/mcp/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, skills: skills.entries.length }));
        return;
      }
      // Path-suffixed metadata (RFC 9728 / RFC 8414) describes the same single resource.
      const subPath = path.replace(/^\/(\.well-known\/oauth-[a-z-]+)\/.*$/, "/$1");
      const base = config.baseUrl?.replace(/\/$/, "") ?? getPublicBaseUrl(req);
      if (await mount.handle(req, res, subPath, base)) return;
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
    } catch (error) {
      console.error("[focus-skills] request failed:", error);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Internal server error" }));
      }
    }
  };
}

/** Config from the environment; see server/README.md for the variables. */
export function configFromEnv(skillsDir, standardsDir, env = process.env) {
  const need = (key) => {
    const value = env[key]?.trim();
    if (!value) throw new Error(`${key} is required`);
    return value;
  };
  return {
    skillsDir,
    standardsDir,
    // The published commit install_skill pins: STANDARDS_REF (the build sets it on Vercel), else VERCEL_GIT_COMMIT_SHA.
    ref: [env.STANDARDS_REF, env.VERCEL_GIT_COMMIT_SHA].map((v) => v?.trim()).find((v) => /^[0-9a-f]{40}$/.test(v ?? "")),
    store: env.DATABASE_URL ? new NeonUsageStore(env.DATABASE_URL) : new MemoryUsageStore(),
    baseUrl: env.BASE_URL?.trim() || undefined,
    github: {
      clientId: need("GITHUB_CLIENT_ID"),
      clientSecret: need("GITHUB_CLIENT_SECRET"),
      ...(env.GITHUB_WEB_BASE ? { webBase: env.GITHUB_WEB_BASE } : {}),
      ...(env.GITHUB_API_BASE ? { apiBase: env.GITHUB_API_BASE } : {}),
    },
  };
}
