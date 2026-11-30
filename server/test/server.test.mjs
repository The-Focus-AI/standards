// End to end: the skills server with a fake GitHub and the memory store.
// Signs in (DCR + PKCE, chained to GitHub), lists this repository's skills over
// the MCP Skills extension, does a verified read of one SKILL.md, and checks the
// user and usage rows the server recorded.

import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readdir, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import { createSkillsHandler, isServerPath } from "../src/app.mjs";
import { MemoryUsageStore } from "../src/usage.mjs";

const skillsDir = fileURLToPath(new URL("../../skills", import.meta.url));
const listen = (server) =>
  new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`)));

// Fake GitHub: authorize redirects straight back; /user has no email, and the
// primary verified address is not the first one /user/emails lists.
const github = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const json = (body) => res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(body));
  const authed = req.headers.authorization === "Bearer gho_test";
  if (url.pathname === "/login/oauth/authorize") {
    assert.equal(url.searchParams.get("scope"), "user:email");
    const back = new URL(url.searchParams.get("redirect_uri"));
    back.searchParams.set("code", "gh-code");
    back.searchParams.set("state", url.searchParams.get("state"));
    res.writeHead(302, { location: back.toString() }).end();
  } else if (url.pathname === "/login/oauth/access_token" && req.method === "POST") {
    let body = "";
    for await (const chunk of req) body += chunk;
    const params = new URLSearchParams(body);
    assert.equal(params.get("code"), "gh-code");
    assert.equal(params.get("client_secret"), "test-secret");
    json({ access_token: "gho_test", token_type: "bearer", scope: "user:email" });
  } else if (url.pathname === "/user" && authed) {
    json({ id: 4242, login: "octo-focus", email: null });
  } else if (url.pathname === "/user/emails" && authed) {
    json([
      { email: "old@example.com", primary: false, verified: true },
      { email: "unverified@example.com", primary: true, verified: false },
      { email: "octo@example.com", primary: true, verified: true },
    ]);
  } else {
    res.writeHead(401).end();
  }
});

let githubUrl;
let serverUrl;
let store;
let server;

before(async () => {
  githubUrl = await listen(github);
  store = new MemoryUsageStore();
  const handler = await createSkillsHandler({
    skillsDir,
    store,
    github: { clientId: "test-client", clientSecret: "test-secret", webBase: githubUrl, apiBase: githubUrl },
  });
  server = createServer((req, res) => void handler(req, res));
  serverUrl = await listen(server);
});

after(() => {
  for (const s of [server, github]) {
    s.closeAllConnections();
    s.close();
  }
});

/** A host's sign-in: DCR, then authorize with PKCE through GitHub, then the token exchange. */
async function signIn() {
  const redirectUri = "http://127.0.0.1:1/callback";
  const registered = await fetch(`${serverUrl}/oauth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_name: "test-host", redirect_uris: [redirectUri] }),
  });
  assert.equal(registered.status, 201);
  const { client_id } = await registered.json();

  const verifier = randomBytes(32).toString("base64url");
  const authorize = new URL(`${serverUrl}/oauth/authorize`);
  for (const [k, v] of Object.entries({
    client_id,
    redirect_uri: redirectUri,
    response_type: "code",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    state: "host-state",
  })) authorize.searchParams.set(k, v);

  // Browser hops: our /oauth/authorize → GitHub → /oauth/upstream-callback → the host's redirect URI.
  let next = authorize.toString();
  while (!next.startsWith(redirectUri)) {
    const res = await fetch(next, { redirect: "manual" });
    assert.equal(res.status, 302, `${next} answered ${res.status}`);
    next = new URL(res.headers.get("location"), next).toString();
  }
  const back = new URL(next);
  assert.equal(back.searchParams.get("state"), "host-state");

  const token = await fetch(`${serverUrl}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: back.searchParams.get("code"),
      redirect_uri: redirectUri,
      client_id,
      code_verifier: verifier,
    }),
  });
  assert.equal(token.status, 200);
  return token.json();
}

async function connect(accessToken) {
  const client = new Client({ name: "test-host", version: "1.2.3" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${serverUrl}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
    }),
  );
  return client;
}

test("server paths are only the MCP and OAuth surface", () => {
  for (const p of ["/mcp", "/mcp/health", "/oauth/token", "/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"]) {
    assert.ok(isServerPath(p), p);
  }
  for (const p of ["/", "/handbook/skills.html", "/mcpx", "/oauth", "/skills/setup-project/SKILL.md"]) {
    assert.ok(!isServerPath(p), p);
  }
});

test("unauthenticated /mcp answers 401 and points at the protected-resource metadata", async () => {
  const res = await fetch(`${serverUrl}/mcp`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal(res.status, 401);
  assert.match(res.headers.get("www-authenticate"), /resource_metadata=".*\/\.well-known\/oauth-protected-resource"/);
  const meta = await (await fetch(`${serverUrl}/.well-known/oauth-protected-resource/mcp`)).json();
  // mcp-serve names the whole origin as the protected resource.
  assert.equal(meta.resource, serverUrl);
  assert.deepEqual(meta.authorization_servers, [serverUrl]);
});

test("a signed-in host lists every owned skill, reads one verified, and is recorded", async () => {
  const tokens = await signIn();

  // A refresh token is not a bearer token.
  const refreshAsBearer = await fetch(`${serverUrl}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${tokens.refresh_token}` },
    body: "{}",
  });
  assert.equal(refreshAsBearer.status, 401);

  const client = await connect(tokens.access_token);
  try {
    const skills = new SkillsClient(client);
    assert.ok(skills.supported, "server declares io.modelcontextprotocol/skills");
    const { skills: entries } = await skills.list();

    const owned = [];
    for (const name of await readdir(skillsDir)) {
      if ((await stat(`${skillsDir}/${name}`)).isDirectory()) owned.push(name);
    }
    assert.deepEqual(entries.map((e) => e.frontmatter.name).sort(), owned.sort());

    const entry = entries.find((e) => e.frontmatter.name === "setup-project");
    const file = await skills.read(entry);
    assert.ok(file.verified);
    assert.match(file.body, /\S/);
  } finally {
    await client.close();
  }

  const users = await store.users();
  assert.equal(users.length, 1);
  assert.equal(users[0].github_id, "4242");
  assert.equal(users[0].login, "octo-focus");
  assert.equal(users[0].email, "octo@example.com");

  const usage = await store.usage();
  assert.ok(usage.every((u) => u.github_id === "4242"));
  assert.ok(usage.some((u) => u.method === "skills/list"));
  assert.deepEqual(
    usage.filter((u) => u.skill_load).map((u) => u.uri),
    ["skill://setup-project/SKILL.md"],
  );
  assert.ok(usage.every((u) => u.client_name === "test-host" && u.client_version === "1.2.3"));
});
