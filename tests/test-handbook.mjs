import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { before, test } from "node:test";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const OUT = join(ROOT, "out/handbook");

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function collectHeadingSlugs(markdown) {
  const slugs = new Set();
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (/^(`{3,}|~{3,})/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^#{1,6}\s+(.+)$/);
    if (m) slugs.add(slugify(m[1]));
  }
  return slugs;
}

function extractFirstTextFence(markdown) {
  const m = markdown.match(/```text\n([\s\S]*?)\n```/);
  return m ? m[1].trim() : "";
}

before(() => {
  execFileSync("npm", ["run", "build", "--prefix", "site"], { cwd: ROOT, stdio: "pipe" });
});

test("master handbook.md and README.md share the exact agent prompt and safety invariants", () => {
  const handbook = readFileSync(join(ROOT, "handbook.md"), "utf8");
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  const handbookPrompt = extractFirstTextFence(handbook);
  const readmePrompt = extractFirstTextFence(readme);

  assert.ok(handbookPrompt.length > 100, "handbook.md contains the copyable prompt");
  assert.equal(readmePrompt, handbookPrompt, "README.md prompt must match handbook.md prompt byte-for-byte");
  assert.match(handbookPrompt, /https:\/\/standards\.thefocus\.ai\/handbook\.md/);
  assert.match(handbookPrompt, /thefocusai\.1password\.com/);
  assert.match(handbookPrompt, /never a personal 1Password account \(my\.1password\.com\)/);
});

test("every internal Markdown link and anchor in handbook.md, recipes, handbook, evidence, and CHANGELOG resolves", () => {
  const files = [
    "handbook.md",
    "CHANGELOG.md",
    "README.md",
    ...["recipes", "handbook", "evidence"].flatMap((dir) =>
      readdirSync(join(ROOT, dir))
        .filter((f) => f.endsWith(".md"))
        .map((f) => `${dir}/${f}`),
    ),
  ];

  const linkRe = /\[[^\]]+\]\(([^)\s]+)\)/g;
  for (const relFile of files) {
    const raw = readFileSync(join(ROOT, relFile), "utf8");
    // Ignore fenced code blocks when scanning links
    const stripped = raw.replace(/```[\s\S]*?```/g, "");
    for (const match of stripped.matchAll(linkRe)) {
      const href = match[1];
      if (/^(https?:|mailto:|#)/.test(href)) continue;
      const [rawTarget, anchor = ""] = href.split("#");
      if (rawTarget === "skills.html") {
        assert.ok(existsSync(join(OUT, "skills.html")), `${relFile} -> skills.html exists in build`);
        continue;
      }
      const resolved = posix.normalize(
        posix.dirname(relFile) === "." ? rawTarget : posix.join(posix.dirname(relFile), rawTarget),
      );
      const absTarget = join(ROOT, resolved);
      assert.ok(existsSync(absTarget), `${relFile} links to missing file: ${href} (resolved: ${resolved})`);
      if (anchor && resolved.endsWith(".md")) {
        const targetSlugs = collectHeadingSlugs(readFileSync(absTarget, "utf8"));
        assert.ok(
          targetSlugs.has(anchor),
          `${relFile} links to missing anchor #${anchor} in ${resolved} (available: ${[...targetSlugs].join(", ")})`,
        );
      }
    }
  }
});

test("Astro build emits clean master index, MCP and prompt quickstart, reference pages, raw .md files, fonts, and RSS", () => {
  const indexHtml = readFileSync(join(OUT, "index.html"), "utf8");
  assert.match(indexHtml, /Attach MCP server/);
  assert.match(indexHtml, /https:\/\/standards\.thefocus\.ai\/mcp/);
  assert.match(indexHtml, /Copy agent prompt/);
  assert.match(indexHtml, /Core principles/);
  assert.match(indexHtml, /Closed-loop feedback: forward pressure and backpressure/);
  assert.match(indexHtml, /Right-sized ceremony: project maturity/);
  assert.match(indexHtml, /id="ruler-bead"/);
  assert.match(indexHtml, /id="ink-lattice"/);
  assert.match(indexHtml, /class="code-link"/);
  assert.ok(!/Proposed guidance\. Not ratified/.test(indexHtml), "no ratification disclaimer banner");
  assert.ok(!/IN FORCE/.test(indexHtml), "no In force governance telemetry");

  // Raw master handbook.md and reference .md files are published beside HTML
  assert.equal(readFileSync(join(OUT, "handbook.md"), "utf8"), readFileSync(join(ROOT, "handbook.md"), "utf8"));
  assert.match(indexHtml, /artifacts\.thefocus\.ai/);
  assert.ok(existsSync(join(OUT, "recipes/artifacts.html")));
  assert.ok(existsSync(join(OUT, "recipes/artifacts.md")));
  assert.ok(existsSync(join(OUT, "recipes/gcp.html")));
  assert.ok(existsSync(join(OUT, "recipes/gcp.md")));
  assert.ok(existsSync(join(OUT, "handbook/agent-services.html")));
  // Maturity map: rendered page, raw Markdown, and the companion table on the index
  assert.ok(existsSync(join(OUT, "handbook/maturity.html")));
  assert.equal(readFileSync(join(OUT, "handbook/maturity.md"), "utf8"), readFileSync(join(ROOT, "handbook/maturity.md"), "utf8"));
  assert.match(indexHtml, /What each maturity adds/);
  assert.match(indexHtml, /href="[^"]*recipes\/issue-dispatch(\.html)?"/);
  assert.ok(existsSync(join(OUT, "skills.html")));
  assert.ok(existsSync(join(OUT, "changelog.html")));

  // Skills catalog highlights Minimum recommended set and links to upstream repositories
  const skillsHtml = readFileSync(join(OUT, "skills.html"), "utf8");
  assert.match(skillsHtml, /Minimum recommended skill set/);
  assert.match(skillsHtml, /triage-feedback/);
  // Every skill row carries a maturity tier from handbook/maturity.md; none is uncategorized
  assert.match(skillsHtml, /id="by-maturity"/);
  assert.match(skillsHtml, /id="skill-tier"/);
  const skillRows = skillsHtml.split("<article").filter((chunk) => /^[^>]*class="skill-row"/.test(chunk.replace(/data-skill="[^"]*"/, "")));
  const rowTiers = skillRows.map((chunk) => (chunk.match(/data-tier="([a-z-]+)"/) ?? [])[1]);
  assert.ok(rowTiers.every(Boolean), "every skill row has data-tier");
  assert.ok(rowTiers.length >= 100, "skill rows rendered with tiers: " + rowTiers.length);
  assert.ok(!rowTiers.includes("uncategorized"), "no uncategorized skills");
  assert.match(skillsHtml, /https:\/\/github\.com\/The-Focus-AI\/artifacts\.thefocus\.ai\/tree\/8f52dcd/);
  assert.match(skillsHtml, /https:\/\/github\.com\/mattpocock\/skills\/tree\/a496f55/);
  assert.match(skillsHtml, /https:\/\/github\.com\/cursor\/plugins\/tree\/4dd1d05/);
  assert.match(skillsHtml, /https:\/\/github\.com\/The-Focus-AI\/session-spec-verify\/tree\//);
  assert.match(skillsHtml, /https:\/\/github\.com\/GoogleChrome\/modern-web-guidance\/tree\//);

  // Public GCP and Clerk recipes use generic placeholder project names
  const gcpMd = readFileSync(join(ROOT, "recipes/gcp.md"), "utf8");
  assert.match(gcpMd, /acme-api/);
  assert.match(gcpMd, /client-a-prod/);
  const clerkMd = readFileSync(join(ROOT, "recipes/clerk.md"), "utf8");
  assert.match(clerkMd, /client-a\.example\.com/);

  // Self-hosted WOFF2 fonts + license
  assert.ok(existsSync(join(OUT, "fonts/source-serif-4-latin-400-normal.woff2")));
  assert.ok(existsSync(join(OUT, "fonts/courier-prime-latin-400-normal.woff2")));
  assert.ok(existsSync(join(OUT, "fonts/OFL.txt")));

  // RSS feed + native XML CSS browser stylesheet + llms.txt index
  assert.ok(existsSync(join(OUT, "llms.txt")));
  const llmsTxt = readFileSync(join(OUT, "llms.txt"), "utf8");
  assert.match(llmsTxt, /https:\/\/standards\.thefocus\.ai\/handbook\.md/);
  assert.match(llmsTxt, /https:\/\/standards\.thefocus\.ai\/mcp/);
  assert.ok(existsSync(join(OUT, "feed.css")));
  assert.ok(existsSync(join(OUT, "feed-client.js")));
  const feed = readFileSync(join(OUT, "feed.xml"), "utf8");
  assert.match(feed, /<\?xml-stylesheet type="text\/css" href="\/feed\.css"\?>/);
  assert.match(feed, /<rss version="2\.0"/);
  assert.match(feed, /<item>/);
});
