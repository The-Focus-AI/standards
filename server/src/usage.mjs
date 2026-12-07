// Usage tracking: who signed in, and one row per MCP request. A `resources/read`
// of a `SKILL.md` counts as a skill load.
//
// Both stores extend an mcp-serve OAuth store, so OAuth state and usage live
// together: MemoryUsageStore for local runs and tests, NeonUsageStore in production.

import { MemoryStore, NeonStore } from "umwelten";
import { INSTALL_SKILL, READ_SKILL, READ_STANDARD, readSkillUri } from "./tools.mjs";

/**
 * What one mcp-serve request event becomes in the usage table. A tool call is
 * recorded as `tools/call:<tool>`. Reading the SKILL.md of a served skill, by
 * `resources/read` or by the read_skill fallback tool, is a skill load; the
 * event arrives before the request is served, so only `servedSkillUris` (the
 * SKILL.md URIs the server serves) tell a load from a failed or invented read.
 *
 * @param {Set<string>} servedSkillUris
 */
export function usageRow(event, servedSkillUris, at = new Date()) {
  const tool = event.method === "tools/call" && typeof event.params?.name === "string" ? event.params.name : null;
  const uri =
    tool === READ_SKILL
      ? readSkillUri(event.params.arguments)
      : tool === READ_STANDARD
        ? typeof event.params.arguments?.path === "string"
          ? `standards:${event.params.arguments.path}`
          : null
        : tool === INSTALL_SKILL
          ? typeof event.params.arguments?.skill === "string"
            ? `install:${event.params.arguments.skill}`
            : null
      : typeof event.params?.uri === "string"
        ? event.params.uri
        : null;
  return {
    github_id: event.userId,
    oauth_client_id: event.oauthClientId,
    client_name: event.clientInfo?.name ?? null,
    client_version: event.clientInfo?.version ?? null,
    method: tool ? `${event.method}:${tool}` : event.method,
    uri,
    skill_load: (event.method === "resources/read" || tool === READ_SKILL) && servedSkillUris.has(uri),
    at,
  };
}

const profileOf = (tokens) => tokens.extra?.github;

export class MemoryUsageStore extends MemoryStore {
  #users = new Map();
  #usage = [];
  #clientInfo = new Map();

  async upsertClient(clientId, clientName, redirectUris) {
    await super.createClient(clientId, clientName, redirectUris);
  }

  async upsertUpstreamTokens(userId, tokens) {
    await super.upsertUpstreamTokens(userId, tokens);
    const profile = profileOf(tokens);
    if (!profile) return;
    const now = new Date();
    this.#users.set(userId, {
      github_id: userId,
      login: profile.login,
      email: profile.email,
      first_seen: this.#users.get(userId)?.first_seen ?? now,
      last_seen: now,
    });
  }

  async recordRequest(event, servedSkillUris) {
    const row = usageRow(event, servedSkillUris);
    // 2025-era clients name themselves only in `initialize`; carry that forward per OAuth client.
    if (row.client_name) this.#clientInfo.set(row.oauth_client_id, { client_name: row.client_name, client_version: row.client_version });
    else Object.assign(row, this.#clientInfo.get(row.oauth_client_id));
    this.#usage.push(row);
    const user = this.#users.get(event.userId);
    if (user) user.last_seen = row.at;
  }

  async users() {
    return [...this.#users.values()];
  }

  async usage() {
    return [...this.#usage];
  }
}

export class NeonUsageStore extends NeonStore {
  async setupTables() {
    await super.setupTables();
    await this.sql`
      CREATE TABLE IF NOT EXISTS skill_users (
        github_id TEXT PRIMARY KEY,
        login TEXT NOT NULL,
        email TEXT,
        first_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
        last_seen TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `;
    await this.sql`
      CREATE TABLE IF NOT EXISTS skill_usage (
        id BIGSERIAL PRIMARY KEY,
        github_id TEXT NOT NULL,
        oauth_client_id TEXT NOT NULL,
        client_name TEXT,
        client_version TEXT,
        method TEXT NOT NULL,
        uri TEXT,
        skill_load BOOLEAN NOT NULL DEFAULT false,
        at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `;
    await this.sql`CREATE INDEX IF NOT EXISTS skill_usage_client ON skill_usage (oauth_client_id, id)`;
    await this.sql`CREATE INDEX IF NOT EXISTS skill_usage_user_at ON skill_usage (github_id, at)`;
    await this.sql`CREATE INDEX IF NOT EXISTS skill_usage_loads ON skill_usage (uri, at) WHERE skill_load`;
  }

  async upsertClient(clientId, clientName, redirectUris) {
    await this.sql`
      INSERT INTO oauth_clients (client_id, client_name, redirect_uris)
      VALUES (${clientId}, ${clientName}, ${JSON.stringify(redirectUris)}::jsonb)
      ON CONFLICT (client_id) DO UPDATE SET
        client_name = EXCLUDED.client_name,
        redirect_uris = EXCLUDED.redirect_uris
    `;
  }

  async upsertUpstreamTokens(userId, tokens) {
    await super.upsertUpstreamTokens(userId, tokens);
    const profile = profileOf(tokens);
    if (!profile) return;
    await this.sql`
      INSERT INTO skill_users (github_id, login, email)
      VALUES (${userId}, ${profile.login}, ${profile.email})
      ON CONFLICT (github_id) DO UPDATE SET
        login = EXCLUDED.login, email = EXCLUDED.email, last_seen = now()
    `;
  }

  async recordRequest(event, servedSkillUris) {
    const r = usageRow(event, servedSkillUris);
    // 2025-era clients name themselves only in `initialize`: fall back to the
    // last name this OAuth client gave.
    await this.sql`
      INSERT INTO skill_usage (github_id, oauth_client_id, client_name, client_version, method, uri, skill_load, at)
      SELECT ${r.github_id}, ${r.oauth_client_id},
        COALESCE(${r.client_name}::text, prev.client_name),
        CASE WHEN ${r.client_name}::text IS NULL THEN prev.client_version ELSE ${r.client_version}::text END,
        ${r.method}, ${r.uri}, ${r.skill_load}, ${r.at.toISOString()}
      FROM (SELECT NULL) AS one
      LEFT JOIN LATERAL (
        SELECT client_name, client_version FROM skill_usage
        WHERE oauth_client_id = ${r.oauth_client_id} AND client_name IS NOT NULL
        ORDER BY id DESC LIMIT 1
      ) prev ON true
    `;
    await this.sql`UPDATE skill_users SET last_seen = ${r.at.toISOString()} WHERE github_id = ${r.github_id}`;
  }

  async users() {
    return this.sql`SELECT * FROM skill_users ORDER BY first_seen`;
  }

  async usage() {
    return this.sql`
      SELECT github_id, oauth_client_id, client_name, client_version, method, uri, skill_load, at
      FROM skill_usage ORDER BY id
    `;
  }
}
