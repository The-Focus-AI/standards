// GitHub OAuth App as the mcp-serve upstream sign-in.
//
// Anyone with a GitHub account can sign in; there is no org check. The user id
// is GitHub's numeric id. The login and the primary verified email ride along
// in `tokens.extra.github` so the usage store can record them.

const SCOPES = "user:email";

/**
 * @param {{ clientId: string, clientSecret: string, webBase?: string, apiBase?: string }} options
 *   `webBase` and `apiBase` override github.com and api.github.com (tests only).
 */
export function githubOAuthProvider(options) {
  const web = (options.webBase ?? "https://github.com").replace(/\/$/, "");
  const api = (options.apiBase ?? "https://api.github.com").replace(/\/$/, "");

  async function token(params) {
    const res = await fetch(`${web}/login/oauth/access_token`, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: options.clientId, client_secret: options.clientSecret, ...params }),
    });
    const body = await res.json();
    if (!res.ok || typeof body.access_token !== "string") {
      throw new Error(`GitHub token exchange failed: ${String(body.error_description ?? body.error ?? res.status)}`);
    }
    return body;
  }

  async function get(path, accessToken) {
    const res = await fetch(`${api}${path}`, {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${accessToken}`,
        "x-github-api-version": "2022-11-28",
        "user-agent": "focus-skills-server",
      },
    });
    if (!res.ok) throw new Error(`GitHub GET ${path}: ${res.status}`);
    return res.json();
  }

  function toTokens(t, extra) {
    return {
      access_token: t.access_token,
      // OAuth App tokens never expire and come without a refresh token, so the
      // access token stands in for one and `refreshToken` hands it back.
      refresh_token: t.refresh_token ?? t.access_token,
      expires_at: t.expires_in ? new Date(Date.now() + t.expires_in * 1000) : null,
      scopes: t.scope ?? SCOPES,
      ...(extra ? { extra } : {}),
    };
  }

  return {
    name: "github",
    scopes: SCOPES,
    buildAuthorizeUrl(callbackUrl, state) {
      const url = new URL(`${web}/login/oauth/authorize`);
      url.searchParams.set("client_id", options.clientId);
      url.searchParams.set("redirect_uri", callbackUrl);
      url.searchParams.set("scope", SCOPES);
      url.searchParams.set("state", state);
      url.searchParams.set("allow_signup", "true");
      return url.toString();
    },
    async exchangeCode(code, callbackUrl) {
      const t = await token({ code, redirect_uri: callbackUrl });
      const user = await get("/user", t.access_token);
      // `/user` often has no email; the primary verified one is in /user/emails.
      const emails = await get("/user/emails", t.access_token);
      const github = {
        login: user.login,
        email: emails.find((e) => e.primary && e.verified)?.email ?? null,
      };
      return { userId: String(user.id), tokens: toTokens(t, { github }) };
    },
    async refreshToken(refreshToken) {
      // Only GitHub App user tokens (ghr_) refresh; an OAuth App token is still valid.
      if (!refreshToken.startsWith("ghr_")) {
        return { access_token: refreshToken, refresh_token: refreshToken, expires_at: null, scopes: SCOPES };
      }
      return toTokens(await token({ grant_type: "refresh_token", refresh_token: refreshToken }));
    },
  };
}
