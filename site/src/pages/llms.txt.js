import { loadReferenceDocs, loadSkillsCatalog, SITE_URL } from "../lib/corpus.mjs";

export async function GET() {
  const docs = loadReferenceDocs();
  const skills = loadSkillsCatalog();
  const recommended = skills.filter((s) => s.recommended);
  const recipes = docs.filter((d) => d.group === "recipes");
  const contracts = docs.filter((d) => d.group === "handbook");
  const evidence = docs.filter((d) => d.group === "evidence");

  const lines = [
    "# TheFocus.AI engineering handbook",
    "",
    "> Principles, Freshware three-tier mutation hygiene, closed-loop feedback, five-stage maturity, stack recipes, and shared agent skills for shipping software at TheFocus.AI.",
    "",
    "## Master playbook (public raw Markdown — no authentication required)",
    "",
    `- [Master engineering handbook](${SITE_URL}/handbook.md): Complete engineering playbook (cloud devenv, Freshware, feedback loops, maturity stages, stack embodiments, secrets, and skills).`,
    `- [Changelog](${SITE_URL}/CHANGELOG.md): Dated updates to the handbook, recipes, and skills.`,
    `- [RSS 2.0 feed](${SITE_URL}/feed.xml): Machine- and browser-readable updates feed.`,
    "",
    "## Connect the standards MCP server",
    "",
    `Endpoint: \`${SITE_URL}/mcp\` (Streamable HTTP, OAuth 2.1 with Client ID Metadata Documents and Dynamic Client Registration chained to GitHub sign-in).`,
    "",
    "- **Claude Code:** `claude mcp add --transport http focus-standards https://standards.thefocus.ai/mcp`",
    "- **Antigravity / `mcp_config.json`:** configure `\"standards\": { \"serverUrl\": \"https://standards.thefocus.ai/mcp\" }`, then complete one-time OAuth sign-in via `/mcp` -> `standards` -> **Authenticate** (CLI) or **Customizations -> Installed -> MCP Servers -> Authenticate** (app).",
    "- **Unauthenticated / headless fallback:** When an agent session has not completed OAuth yet, read `https://standards.thefocus.ai/handbook.md` and the raw `recipes/*.md` files below directly over HTTPS, and fetch owned skills from `https://raw.githubusercontent.com/The-Focus-AI/standards/main/skills/<skill-name>/SKILL.md`.",
    "",
    "## Platform recipes (public raw Markdown)",
    "",
    ...recipes.map((d) => `- [${d.title}](${SITE_URL}/${d.path}): ${d.summary}`),
    "",
    "## Access and agent protocol contracts (public raw Markdown)",
    "",
    ...contracts.map((d) => `- [${d.title}](${SITE_URL}/${d.path}): ${d.summary}`),
    "",
    "## Implementation evidence (public raw Markdown)",
    "",
    ...evidence.map((d) => `- [${d.title}](${SITE_URL}/${d.path}): ${d.summary}`),
    "",
    "## Minimum recommended project skills",
    "",
    ...recommended.map(
      (s) =>
        `- [${s.name}](${s.url}) (${s.upstreamSource}${s.upstreamRef ? ` @ ${s.upstreamRef.slice(0, 7)}` : ""}): ${s.description}`,
    ),
    "",
    `Browse all ${skills.length} skills at ${SITE_URL}/skills.html.`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
