// The Focus skills MCP server: this repository's skills/ served over the MCP
// Skills extension by umwelten's mcp-serve, behind GitHub sign-in, recording
// every request.
//
// `createSkillsHandler` returns a plain Node `(req, res)` handler that answers
// only the MCP and OAuth paths (see `isServerPath`), so the same code runs under
// node:http locally and as the Vercel function beside the static handbook.

import { AsyncLocalStorage } from "node:async_hooks";
import { createMcpServeMount, getPublicBaseUrl, loadSkills } from "umwelten";
import { githubOAuthProvider } from "./github.mjs";
import {
  assertUsableRedirectUri,
  authorizationServerMetadata,
  OAuthClientValidationError,
  prepareAuthorizeRequest,
  protectedResourceMetadata,
  sendOAuthJson,
} from "./oauth.mjs";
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

const EXPOSED_HEADERS = "WWW-Authenticate, Mcp-Session-Id";

/**
 * @param {{ skillsDir: string, standardsDir: string, ref?: string, github: object, store: MemoryUsageStore | NeonUsageStore, baseUrl?: string, cimdFetch?: typeof fetch }} config
 */
export async function createSkillsHandler(config) {
  const skills = await loadSkills(config.skillsDir, {
    onWarning: (w) => console.warn(`[focus-skills] ${w.path}: ${w.message}`),
  });
  const servedSkillUris = new Set(skills.entries.map((entry) => entry.uri));
  const authorizeContext = new AsyncLocalStorage();

  // Delegate persistence to `config.store` while enforcing redirect_uri schemes on DCR
  // and permitting per-request RFC 8252 ephemeral loopback ports during `/oauth/authorize`.
  const mountStore = new Proxy(config.store, {
    get(target, prop) {
      if (prop === "createClient") {
        return async (clientId, clientName, redirectUris) => {
          if (Array.isArray(redirectUris)) {
            for (const uri of redirectUris) assertUsableRedirectUri(uri);
          }
          return target.createClient(clientId, clientName, redirectUris);
        };
      }
      if (prop === "getClient") {
        return async (clientId) => {
          const client = await target.getClient(clientId);
          if (!client) return null;
          const ctx = authorizeContext.getStore();
          if (
            ctx &&
            ctx.clientId === clientId &&
            ctx.allowedRedirectUri &&
            Array.isArray(client.redirect_uris) &&
            !client.redirect_uris.includes(ctx.allowedRedirectUri)
          ) {
            return { ...client, redirect_uris: [...client.redirect_uris, ctx.allowedRedirectUri] };
          }
          return client;
        };
      }
      const val = Reflect.get(target, prop, target);
      return typeof val === "function" ? val.bind(target) : val;
    },
  });

  const mount = createMcpServeMount({
    name: "focus-skills",
    version: "0.1.0",
    upstream: githubOAuthProvider(config.github),
    store: mountStore,
    skills,
    registerTools: async (server) => registerSkillTools(server, skills, config.skillsDir, config.standardsDir, config.ref),
    onRequest: (event) => config.store.recordRequest(event, servedSkillUris),
  });

  return async (req, res) => {
    const reqUrl = new URL(req.url ?? "/", `http://${req.headers.host || "localhost"}`);
    const path = reqUrl.pathname;
    try {
      res.setHeader("Access-Control-Expose-Headers", EXPOSED_HEADERS);
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, POST, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version",
          "Access-Control-Expose-Headers": EXPOSED_HEADERS,
        });
        res.end();
        return;
      }
      if (path === "/mcp/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, skills: skills.entries.length }));
        return;
      }

      const base = config.baseUrl?.replace(/\/$/, "") ?? getPublicBaseUrl(req);
      // Path-suffixed metadata (RFC 9728 / RFC 8414) describes the `/mcp` resource and its issuer.
      const subPath = path.replace(/^\/(\.well-known\/oauth-[a-z-]+)\/.*$/, "/$1");

      if (subPath === "/.well-known/oauth-protected-resource" && (req.method === "GET" || req.method === "HEAD")) {
        sendOAuthJson(res, 200, protectedResourceMetadata(base), "public, max-age=300");
        return;
      }
      if (subPath === "/.well-known/oauth-authorization-server" && (req.method === "GET" || req.method === "HEAD")) {
        sendOAuthJson(res, 200, authorizationServerMetadata(base), "public, max-age=300");
        return;
      }

      if (subPath === "/oauth/authorize" && req.method === "GET") {
        const prepared = await prepareAuthorizeRequest({
          reqUrl,
          baseUrl: base,
          store: config.store,
          fetchImpl: config.cimdFetch,
          res,
        });
        if (prepared.handled) return;
        await authorizeContext.run(prepared, () => mount.handle(req, res, subPath, base));
        return;
      }

      if (subPath === "/mcp") {
        wrapUnauthorizedMcpResponse(req, res, base);
      }

      if (await mount.handle(req, res, subPath, base)) return;
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
    } catch (error) {
      if (error instanceof OAuthClientValidationError && !res.headersSent) {
        sendOAuthJson(res, error.status, { error: error.code, error_description: error.message });
        return;
      }
      console.error("[focus-skills] request failed:", error);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Internal server error" }));
      }
    }
  };
}

/**
 * Emit the RFC 9728 §3.1 path-suffixed `resource_metadata` challenge and a clear
 * unauthenticated fallback hint pointing agents to `/handbook.md` and `/llms.txt`.
 */
function wrapUnauthorizedMcpResponse(req, res, base) {
  const origWriteHead = res.writeHead.bind(res);
  const origEnd = res.end.bind(res);
  let is401 = false;
  const body = JSON.stringify({
    error: "unauthorized",
    error_description:
      `Authenticate via OAuth 2.1 to load skills over MCP, or read the public handbook directly ` +
      `at ${base}/handbook.md (index: ${base}/llms.txt).`,
  });

  res.writeHead = (statusCode, statusMessage, headers) => {
    if (statusCode === 401) {
      is401 = true;
      const rawHeaders = (typeof statusMessage === "object" && statusMessage !== null ? statusMessage : headers) ?? {};
      const patched = {
        ...rawHeaders,
        "WWW-Authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp"`,
        "Access-Control-Expose-Headers": EXPOSED_HEADERS,
      };
      if (req.method === "HEAD") {
        patched["Content-Length"] = Buffer.byteLength(body);
      }
      return typeof statusMessage === "string"
        ? origWriteHead(statusCode, statusMessage, patched)
        : origWriteHead(statusCode, patched);
    }
    return origWriteHead(statusCode, statusMessage, headers);
  };

  res.end = (chunk, encoding, cb) => {
    if (is401 && req.method !== "HEAD") {
      return origEnd(body, "utf8", typeof encoding === "function" ? encoding : cb);
    }
    return origEnd(chunk, encoding, cb);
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
