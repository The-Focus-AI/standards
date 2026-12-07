// RFC 9728 Protected Resource Metadata, RFC 8414 Authorization Server Metadata,
// Client ID Metadata Documents (CIMD), and RFC 8252 §7.3 loopback redirect matching
// for standards.thefocus.ai/mcp.

import { isIP } from "node:net";

const MAX_CIMD_BYTES = 64 * 1024;
const CIMD_TIMEOUT_MS = 5000;

export class OAuthClientValidationError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "OAuthClientValidationError";
    this.code = code;
    this.status = status;
  }
}

/** Canonical protected-resource URL for MCP clients configured with `${base}/mcp`. */
export function mcpResourceUrl(baseUrl) {
  return `${baseUrl.replace(/\/$/, "")}/mcp`;
}

/** RFC 9728 Protected Resource Metadata matching the `/mcp` server URL. */
export function protectedResourceMetadata(baseUrl) {
  const base = baseUrl.replace(/\/$/, "");
  return {
    resource: `${base}/mcp`,
    authorization_servers: [base],
    bearer_methods_supported: ["header"],
    scopes_supported: ["mcp"],
    resource_documentation: `${base}/llms.txt`,
  };
}

/** RFC 8414 Authorization Server Metadata advertising both CIMD and DCR. */
export function authorizationServerMetadata(baseUrl) {
  const base = baseUrl.replace(/\/$/, "");
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/oauth/token`,
    registration_endpoint: `${base}/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ["mcp"],
    client_id_metadata_document_supported: true,
    service_documentation: `${base}/llms.txt`,
  };
}

/** A Client ID Metadata Document is identified by an `https://` URL with a non-root path. */
export function isClientIdMetadataDocumentUrl(clientId) {
  if (typeof clientId !== "string" || !clientId.startsWith("https://")) return false;
  let url;
  try {
    url = new URL(clientId);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.pathname !== "/" &&
    !url.username &&
    !url.password &&
    !url.hash
  );
}

/** Reject loopback, private, and link-local hosts when fetching external CIMD URLs. */
export function isDisallowedCimdHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  const ipVersion = isIP(host);
  if (ipVersion === 4) {
    const [a, b] = host.split(".").map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return true;
    }
  } else if (ipVersion === 6) {
    if (
      host === "::" ||
      host === "::1" ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe8") ||
      host.startsWith("fe9") ||
      host.startsWith("fea") ||
      host.startsWith("feb") ||
      host.startsWith("::ffff:127.") ||
      host.startsWith("::ffff:10.") ||
      host.startsWith("::ffff:192.168.") ||
      host.startsWith("::ffff:169.254.")
    ) {
      return true;
    }
  }
  return false;
}

function parseLoopbackHttpUri(uri) {
  let url;
  try {
    url = new URL(uri);
  } catch {
    return null;
  }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  return host === "127.0.0.1" || host === "localhost" || host === "[::1]" || host === "::1" ? url : null;
}

/** Validate a redirect URI for DCR or CIMD (HTTPS, loopback HTTP, or native custom scheme). */
export function assertUsableRedirectUri(redirectUri) {
  let url;
  try {
    url = new URL(redirectUri);
  } catch {
    throw new OAuthClientValidationError("invalid_redirect_uri", `Invalid redirect_uri: ${redirectUri}`);
  }
  if (url.hash) {
    throw new OAuthClientValidationError("invalid_redirect_uri", "redirect_uri must not contain a fragment");
  }
  if (url.protocol === "https:") return;
  if (parseLoopbackHttpUri(redirectUri)) return;
  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  throw new OAuthClientValidationError(
    "invalid_redirect_uri",
    `redirect_uri must use https, loopback http, or a native app scheme: ${redirectUri}`,
  );
}

/**
 * Exact redirect_uri match, plus the OAuth 2.1 / RFC 8252 §7.3 carve-out allowing
 * loopback HTTP redirect URIs (`127.0.0.1`, `localhost`, `[::1]`) to match any ephemeral port.
 */
export function redirectUriIsRegistered(registeredUris, requestedUri) {
  if (!Array.isArray(registeredUris) || typeof requestedUri !== "string") return false;
  if (registeredUris.includes(requestedUri)) return true;
  const requested = parseLoopbackHttpUri(requestedUri);
  if (!requested) return false;
  return registeredUris.some((candidateStr) => {
    const candidate = parseLoopbackHttpUri(candidateStr);
    return (
      candidate !== null &&
      candidate.hostname.toLowerCase() === requested.hostname.toLowerCase() &&
      candidate.pathname === requested.pathname &&
      candidate.search === requested.search
    );
  });
}

/** RFC 8707 `resource` indicator check: accepts `/mcp` (or bare origin for 2025 clients). */
export function resourceMatchesServer(resourceParam, baseUrl) {
  if (!resourceParam) return true;
  let requested;
  let base;
  try {
    requested = new URL(resourceParam);
    base = new URL(baseUrl);
  } catch {
    return false;
  }
  if (requested.hash || requested.origin !== base.origin) return false;
  const path = requested.pathname.replace(/\/$/, "");
  const basePath = base.pathname.replace(/\/$/, "");
  return path === `${basePath}/mcp` || path === basePath;
}

/** Fetch and validate a Client ID Metadata Document per the MCP Authorization spec. */
export async function fetchClientIdMetadataDocument(clientId, fetchImpl = fetch) {
  const parsed = new URL(clientId);
  if (isDisallowedCimdHost(parsed.hostname)) {
    throw new OAuthClientValidationError(
      "invalid_client",
      "Client ID Metadata Document host must be a public HTTPS domain",
    );
  }

  let res;
  try {
    res = await fetchImpl(clientId, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(CIMD_TIMEOUT_MS),
    });
  } catch (err) {
    throw new OAuthClientValidationError(
      "invalid_client",
      `Could not fetch Client ID Metadata Document: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!res.ok) {
    throw new OAuthClientValidationError(
      "invalid_client",
      `Client ID Metadata Document returned HTTP ${res.status}`,
    );
  }

  const raw = await res.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_CIMD_BYTES) {
    throw new OAuthClientValidationError("invalid_client", "Client ID Metadata Document exceeds 64 KB");
  }

  let doc;
  try {
    doc = JSON.parse(raw);
  } catch {
    throw new OAuthClientValidationError("invalid_client", "Client ID Metadata Document is not valid JSON");
  }

  if (!doc || typeof doc !== "object" || doc.client_id !== clientId) {
    throw new OAuthClientValidationError(
      "invalid_client",
      "Client ID Metadata Document client_id must exactly match the document URL",
    );
  }

  if (doc.token_endpoint_auth_method !== undefined && doc.token_endpoint_auth_method !== "none") {
    throw new OAuthClientValidationError(
      "invalid_client",
      "Client ID Metadata Document token_endpoint_auth_method must be 'none'",
    );
  }

  const redirectUris = Array.isArray(doc.redirect_uris)
    ? doc.redirect_uris.filter((u) => typeof u === "string")
    : [];
  if (redirectUris.length === 0) {
    throw new OAuthClientValidationError(
      "invalid_client",
      "Client ID Metadata Document must include at least one redirect_uris entry",
    );
  }
  for (const uri of redirectUris) assertUsableRedirectUri(uri);

  return {
    client_id: clientId,
    client_name: typeof doc.client_name === "string" ? doc.client_name : null,
    redirect_uris: redirectUris,
  };
}

/**
 * Pre-validate `/oauth/authorize` for CIMD clients, RFC 8252 loopback ephemeral ports,
 * and RFC 8707 `resource` indicators before delegating to `mcp-serve`.
 *
 * Returns `{ handled: true }` when an error response/redirect has already been sent, or
 * `{ handled: false, allowedRedirectUri }` when `mcp-serve` should proceed.
 */
export async function prepareAuthorizeRequest({ reqUrl, baseUrl, store, fetchImpl, res }) {
  const params = reqUrl.searchParams;
  const clientId = params.get("client_id");
  const redirectUri = params.get("redirect_uri");
  if (!clientId || !redirectUri) return { handled: false };

  let client;
  try {
    if (isClientIdMetadataDocumentUrl(clientId)) {
      const cimd = await fetchClientIdMetadataDocument(clientId, fetchImpl);
      await store.upsertClient(cimd.client_id, cimd.client_name, cimd.redirect_uris);
      client = cimd;
    } else {
      client = await store.getClient(clientId);
      if (!client) {
        sendOAuthJson(res, 400, { error: "invalid_client", error_description: "Unknown client_id" });
        return { handled: true };
      }
    }
  } catch (err) {
    if (err instanceof OAuthClientValidationError) {
      sendOAuthJson(res, err.status, { error: err.code, error_description: err.message });
      return { handled: true };
    }
    throw err;
  }

  if (!redirectUriIsRegistered(client.redirect_uris, redirectUri)) {
    sendOAuthJson(res, 400, {
      error: "invalid_request",
      error_description: "redirect_uri not registered for this client",
    });
    return { handled: true };
  }

  const resource = params.get("resource");
  if (resource && !resourceMatchesServer(resource, baseUrl)) {
    // Once client_id + redirect_uri are verified, OAuth errors redirect back to redirect_uri.
    const target = new URL(redirectUri);
    target.searchParams.set("error", "invalid_target");
    target.searchParams.set("error_description", `Expected resource ${mcpResourceUrl(baseUrl)}`);
    const state = params.get("state");
    if (state) target.searchParams.set("state", state);
    res.writeHead(302, { Location: target.toString() });
    res.end();
    return { handled: true };
  }

  return { handled: false, clientId, allowedRedirectUri: redirectUri };
}

export function sendOAuthJson(res, status, data, cacheControl = "no-cache") {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": cacheControl,
  });
  res.end(JSON.stringify(data));
}
