// End to end: the skills server with a fake GitHub and the memory store.
// Signs in (DCR + PKCE, chained to GitHub), lists this repository's skills over
// the MCP Skills extension, does a verified read of one SKILL.md, and checks the
// user and usage rows the server recorded.

import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import { createSkillsHandler, isServerPath } from "../src/app.mjs";
import { MemoryUsageStore } from "../src/usage.mjs";

const repoDir = fileURLToPath(new URL("../..", import.meta.url));
const skillsDir = `${repoDir}/skills`;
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

const REF = "0123456789abcdef0123456789abcdef01234567";
let githubUrl;
let serverUrl;
let store;
let server;

const CIMD_DOCS = new Map([
  [
    "https://antigravity.example.test/oauth/client-metadata.json",
    {
      client_id: "https://antigravity.example.test/oauth/client-metadata.json",
      client_name: "Antigravity CIMD Host",
      redirect_uris: ["http://127.0.0.1/callback", "http://localhost/callback"],
      token_endpoint_auth_method: "none",
    },
  ],
  [
    "https://spoof.example.test/oauth/client-metadata.json",
    {
      client_id: "https://other.example.test/oauth/client-metadata.json",
      redirect_uris: ["http://127.0.0.1/callback"],
    },
  ],
]);

before(async () => {
  githubUrl = await listen(github);
  store = new MemoryUsageStore();
  const handler = await createSkillsHandler({
    skillsDir,
    standardsDir: repoDir,
    ref: REF,
    store,
    github: { clientId: "test-client", clientSecret: "test-secret", webBase: githubUrl, apiBase: githubUrl },
    cimdFetch: async (url) => {
      const doc = CIMD_DOCS.get(String(url));
      if (!doc) return new Response("not found", { status: 404 });
      return new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } });
    },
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

test("unauthenticated /mcp answers 401, matches /mcp protected-resource URL (RFC 9728), and advertises CIMD", async () => {
  const res = await fetch(`${serverUrl}/mcp`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal(res.status, 401);
  assert.match(res.headers.get("www-authenticate"), /resource_metadata=".*\/\.well-known\/oauth-protected-resource\/mcp"/);
  assert.match(res.headers.get("access-control-expose-headers") ?? "", /WWW-Authenticate/);
  const body = await res.json();
  assert.equal(body.error, "unauthorized");
  assert.match(body.error_description, /\/handbook\.md/);
  assert.match(body.error_description, /\/llms\.txt/);

  // Both root and path-suffixed RFC 9728 endpoints report the exact /mcp resource URL.
  for (const suffix of ["", "/mcp"]) {
    const meta = await (await fetch(`${serverUrl}/.well-known/oauth-protected-resource${suffix}`)).json();
    assert.equal(meta.resource, `${serverUrl}/mcp`);
    assert.deepEqual(meta.authorization_servers, [serverUrl]);
    assert.equal(meta.resource_documentation, `${serverUrl}/llms.txt`);
  }

  const asMeta = await (await fetch(`${serverUrl}/.well-known/oauth-authorization-server`)).json();
  assert.equal(asMeta.issuer, serverUrl);
  assert.equal(asMeta.client_id_metadata_document_supported, true);
  assert.equal(asMeta.registration_endpoint, `${serverUrl}/oauth/register`);
});

test("CIMD client signs in without DCR using an ephemeral loopback port (RFC 8252) and rejects spoofing/SSRF", async () => {
  const cimdClientId = "https://antigravity.example.test/oauth/client-metadata.json";
  // Registered in CIMD without a port (`http://127.0.0.1/callback`); requested with ephemeral port 53682.
  const redirectUri = "http://127.0.0.1:53682/callback";
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  // Negative checks first: spoofed client_id, private-IP SSRF CIMD host, unregistered path, bad resource, and insecure DCR HTTP.
  const makeAuthUrl = (overrides) => {
    const u = new URL(`${serverUrl}/oauth/authorize`);
    for (const [k, v] of Object.entries({
      client_id: cimdClientId,
      redirect_uri: redirectUri,
      response_type: "code",
      code_challenge: challenge,
      code_challenge_method: "S256",
      state: "cimd-state",
      resource: `${serverUrl}/mcp`,
      ...overrides,
    })) u.searchParams.set(k, v);
    return u.toString();
  };

  assert.equal((await fetch(makeAuthUrl({ client_id: "https://spoof.example.test/oauth/client-metadata.json" }), { redirect: "manual" })).status, 400);
  assert.equal((await fetch(makeAuthUrl({ client_id: "https://127.0.0.1/oauth/client-metadata.json" }), { redirect: "manual" })).status, 400);
  assert.equal((await fetch(makeAuthUrl({ redirect_uri: "http://127.0.0.1:53682/wrong-path" }), { redirect: "manual" })).status, 400);

  const wrongResource = await fetch(makeAuthUrl({ resource: "https://other.example/mcp" }), { redirect: "manual" });
  assert.equal(wrongResource.status, 302);
  assert.equal(new URL(wrongResource.headers.get("location")).searchParams.get("error"), "invalid_target");

  const badDcr = await fetch(`${serverUrl}/oauth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_name: "bad", redirect_uris: ["http://evil.example.com/callback"] }),
  });
  assert.equal(badDcr.status, 400);

  // Positive CIMD flow end-to-end (no /oauth/register call):
  let next = makeAuthUrl({});
  while (!next.startsWith(redirectUri)) {
    const res = await fetch(next, { redirect: "manual" });
    assert.equal(res.status, 302, `${next} answered ${res.status}`);
    next = new URL(res.headers.get("location"), next).toString();
  }
  const back = new URL(next);
  assert.equal(back.searchParams.get("state"), "cimd-state");

  const tokenRes = await fetch(`${serverUrl}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: back.searchParams.get("code"),
      redirect_uri: redirectUri,
      client_id: cimdClientId,
      code_verifier: verifier,
    }),
  });
  assert.equal(tokenRes.status, 200);
  const tokens = await tokenRes.json();

  const beforeUsage = (await store.usage()).length;
  const client = await connect(tokens.access_token);
  try {
    const res = await client.callTool({ name: "list_skills", arguments: {} });
    assert.ok(!res.isError);
  } finally {
    await client.close();
  }
  const cimdRows = (await store.usage()).slice(beforeUsage);
  assert.ok(cimdRows.length > 0);
  assert.ok(cimdRows.every((r) => r.oauth_client_id === cimdClientId));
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

test("hosts without the Skills extension list and read skills through fallback tools", async () => {
  const before = (await store.usage()).length;
  const client = await connect((await signIn()).access_token);
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    return { text: result.content.map((c) => c.text).join(""), isError: result.isError === true };
  };
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ["install_skill", "list_skills", "read_skill", "read_standard"]);
    // Hosts such as pi show only the first line of the instructions up front.
    assert.match(client.getInstructions()?.split("\n")[0] ?? "", /^TheFocus\.AI engineering skills .*call list_skills, then read_skill/);

    const list = await call("list_skills", {});
    assert.match(list.text, /^- setup-project \[default\] \{maturity: default, from prototype\}: /m);
    assert.match(list.text, /^- triage-feedback \{maturity: required, from beta\}: /m);
    assert.match(list.text, /^- focus-ai-brand \{maturity: on-demand, from any\}: /m);
    assert.match(list.text, /read_standard\(\{ path: "handbook\/maturity\.md" \}\)/);
    // Every owned skill line carries a maturity tag from handbook/maturity.md.
    const skillLines = list.text.split("\n").filter((l) => l.startsWith("- "));
    assert.ok(skillLines.length > 0 && skillLines.every((l) => /^- [a-z0-9-]+( \[default\])? \{maturity: [a-z-]+, from [a-z]+\}: /.test(l)));
    assert.match(
      list.text,
      /Default set for a project: artifacts, domain-modeling, grill-with-docs, grilling, modern-web-guidance, setup-project, spec-distill, spec-verify, work-next-issue\./,
    );
    assert.match(list.text, /^- focus-ai-brand \{maturity: on-demand, from any\}: .*\(\d+ files\)$/m);

    const skillMd = await call("read_skill", { skill: "setup-project" });
    assert.ok(skillMd.text.includes(await readFile(`${skillsDir}/setup-project/SKILL.md`, "utf8")));
    assert.match(skillMd.text, /uri="skill:\/\/setup-project\/SKILL\.md"/);
    // Standards files the skill names are listed first with how to reach them; the
    // project's own paths (AGENTS.md, mise.toml, docs/testing.md) stay out.
    const [note] = skillMd.text.split("<skill-file");
    assert.match(note, /do not search the filesystem/);
    for (const path of ["handbook.md", "recipes/gcp.md", "recipes/fnox.md", "recipes/ci.md"]) {
      assert.ok(note.includes(`\n- ${path}\n`), path);
    }
    assert.ok(!/^- (AGENTS\.md|mise\.toml|docs\/testing\.md)$/m.test(note));
    assert.ok(!note.includes("curl"), "setup-project runs no standards script");

    // A skill that names standards pages but no script is pointed at read_standard.
    const [workNote] = (await call("read_skill", { skill: "work-next-issue" })).text.split("<skill-file");
    assert.match(workNote, /Read each one you need with read_standard\(\{ path \}\):\n- handbook\.md\n/);
    assert.ok(!workNote.includes("curl"));

    const reference = await call("read_skill", { skill: "focus-ai-brand", path: "references/checklist.md" });
    assert.ok(reference.text.startsWith("<skill-file"), "no note when no standards file is named");
    assert.ok(reference.text.includes(await readFile(`${skillsDir}/focus-ai-brand/references/checklist.md`, "utf8")));

    const unknown = await call("read_skill", { skill: "no-such-skill" });
    assert.ok(unknown.isError);
    assert.match(unknown.text, /Available: .*setup-project/);

    // Paths outside the manifest are refused before any file is read.
    for (const path of ["../focus-ai-brand/SKILL.md", "../../server/package.json", "/etc/passwd", "references/missing.md"]) {
      const escaped = await call("read_skill", { skill: "focus-ai-brand", path });
      assert.ok(escaped.isError, path);
      assert.match(escaped.text, /is not a file of focus-ai-brand/, path);
    }
  } finally {
    await client.close();
  }

  const rows = (await store.usage()).slice(before).filter((u) => u.method.startsWith("tools/call"));
  assert.deepEqual(
    rows.map((u) => [u.method, u.uri, u.skill_load]),
    [
      ["tools/call:list_skills", null, false],
      ["tools/call:read_skill", "skill://setup-project/SKILL.md", true],
      ["tools/call:read_skill", "skill://work-next-issue/SKILL.md", true],
      ["tools/call:read_skill", "skill://focus-ai-brand/references/checklist.md", false],
      ["tools/call:read_skill", "skill://no-such-skill/SKILL.md", false],
      ["tools/call:read_skill", "skill://focus-ai-brand/../focus-ai-brand/SKILL.md", false],
      ["tools/call:read_skill", "skill://focus-ai-brand/../../server/package.json", false],
      ["tools/call:read_skill", "skill://focus-ai-brand/etc/passwd", false],
      ["tools/call:read_skill", "skill://focus-ai-brand/references/missing.md", false],
    ],
  );
});

test("read_standard serves the repository files skills reference, and nothing else", async () => {
  const before = (await store.usage()).length;
  const client = await connect((await signIn()).access_token);
  const read = async (path) => {
    const result = await client.callTool({ name: "read_standard", arguments: { path } });
    return { text: result.content.map((c) => c.text).join(""), isError: result.isError === true };
  };
  try {
    // Pages, scripts, templates, and root files; the read must be the file at this commit.
    for (const path of ["handbook.md", "handbook/maturity.md", "scripts/sync-secrets.mjs", "templates/access-map.example.md", "./skills-lock.json"]) {
      const file = await read(path);
      assert.ok(!file.isError, path);
      assert.ok(file.text.includes(await readFile(`${repoDir}/${path}`, "utf8")), path);
    }
    // A page that runs a standards script gets one download command and a node example.
    const [vercelNote] = (await read("recipes/vercel.md")).text.split("<standards-file");
    assert.match(vercelNote, /for p in .*scripts\/sync-secrets\.mjs.*curl -fsSL --create-dirs -o "\$STANDARDS\/\$p" "https:\/\/standards\.thefocus\.ai\/\$p"/);
    assert.match(vercelNote, /Do not also fetch them with read_standard/);
    assert.match(vercelNote, /Run a script as node "\$STANDARDS\/scripts\/sync-secrets\.mjs" <args>/);
    for (const path of [
      ".env.local",
      "handbook/../.env.local",
      "../standards/handbook.md",
      "/etc/passwd",
      "server/package.json",
      "scripts/assets/fonts/courier-prime-latin-400-normal.woff2",
      "handbook/no-such-page.md",
    ]) {
      const refused = await read(path);
      assert.ok(refused.isError, path);
      assert.match(refused.text, /is not a file of The-Focus-AI\/standards that this server serves/, path);
    }
  } finally {
    await client.close();
  }

  const rows = (await store.usage()).slice(before).filter((u) => u.method === "tools/call:read_standard");
  assert.equal(rows.length, 13);
  assert.equal(rows[0].uri, "standards:handbook.md");
  assert.ok(rows.every((u) => !u.skill_load));
});

test("install_skill returns pinned skills CLI commands for one skill or the default set", async () => {
  const before = (await store.usage()).length;
  const client = await connect((await signIn()).access_token);
  const install = async (args) => {
    const result = await client.callTool({ name: "install_skill", arguments: args });
    return { text: result.content.map((c) => c.text).join(""), isError: result.isError === true };
  };
  try {
    const pi = await install({ skill: "setup-project", agent: "pi" });
    assert.ok(!pi.isError);
    // mise pins the CLI in the project first, then runs it.
    assert.ok(
      pi.text.includes(
        `mise use --pin npm:skills@1.7.4\nmise exec -- skills add https://github.com/The-Focus-AI/standards/tree/${REF}/skills --skill setup-project --agent pi -y\n`,
      ),
    );
    assert.match(pi.text, /curl https:\/\/mise\.run \| sh/);
    assert.ok(!pi.text.includes("<agent>"));

    const unnamed = await install({ skill: "focus-ai-brand" });
    assert.match(unnamed.text, /--skill focus-ai-brand --agent <agent> -y/);
    assert.match(unnamed.text, /Replace <agent>/);

    // The default set: one command per source tree. Skills served here, including the
    // vendored grill-with-docs and the two skills it calls, install at the served commit;
    // the rest at their locked refs.
    const lock = JSON.parse(await readFile(`${repoDir}/skills-lock.json`, "utf8")).skills;
    const defaults = await install({ skill: "defaults", agent: "pi" });
    assert.ok(!defaults.isError);
    const add = (url, ...names) => `mise exec -- skills add ${url} ${names.map((n) => `--skill ${n}`).join(" ")} --agent pi -y`;
    assert.deepEqual(
      defaults.text.split("\n").filter((line) => line.startsWith("mise exec ")),
      [
        add(`https://github.com/The-Focus-AI/artifacts.thefocus.ai/tree/${lock.artifacts.ref}/skills`, "artifacts"),
        add(`https://github.com/The-Focus-AI/standards/tree/${REF}/skills`, "domain-modeling", "grill-with-docs", "grilling", "setup-project", "work-next-issue"),
        add(`https://github.com/GoogleChrome/modern-web-guidance/tree/${lock["modern-web-guidance"].ref}/skills`, "modern-web-guidance"),
        add(`https://github.com/The-Focus-AI/session-spec-verify/tree/${lock["spec-verify"].ref}/skills`, "spec-distill", "spec-verify"),
      ],
    );
    assert.match(defaults.text, /commit skills-lock\.json, \.agents\/skills\//);

    // A default served elsewhere installs on its own from its locked source.
    const specVerify = await install({ skill: "spec-verify", agent: "pi" });
    assert.ok(specVerify.text.includes(add(`https://github.com/The-Focus-AI/session-spec-verify/tree/${lock["spec-verify"].ref}/skills`, "spec-verify")));

    const unknown = await install({ skill: "no-such-skill" });
    assert.ok(unknown.isError);
    assert.match(unknown.text, /Available: .*setup-project/);
  } finally {
    await client.close();
  }

  const rows = (await store.usage()).slice(before).filter((u) => u.method === "tools/call:install_skill");
  assert.deepEqual(
    rows.map((u) => [u.uri, u.skill_load, u.github_id]),
    [
      ["install:setup-project", false, "4242"],
      ["install:focus-ai-brand", false, "4242"],
      ["install:defaults", false, "4242"],
      ["install:spec-verify", false, "4242"],
      ["install:no-such-skill", false, "4242"],
    ],
  );
});
