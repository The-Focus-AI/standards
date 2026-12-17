import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { skillMaturity } from "../../../server/src/standards.mjs";

export const REPO_ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)), "..");
export const SITE_URL = "https://standards.thefocus.ai";

export function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function parseFrontmatter(raw) {
  if (!raw.startsWith("---\n")) return { data: {}, body: raw };
  const end = raw.indexOf("\n---", 3);
  if (end === -1) return { data: {}, body: raw };
  const fmBlock = raw.slice(4, end);
  const body = raw.slice(end + 4).replace(/^\r?\n/, "");
  const data = {};
  let currentKey = null;
  for (const line of fmBlock.split("\n")) {
    const match = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (match) {
      currentKey = match[1];
      let val = match[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      } else if (val === ">" || val === "|") {
        val = "";
      }
      data[currentKey] = val;
    } else if (currentKey && line.startsWith("  ")) {
      data[currentKey] = `${data[currentKey]} ${line.trim()}`.trim();
    }
  }
  return { data, body };
}

export function extractHeadings(markdown) {
  const headings = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (/^(`{3,}|~{3,})/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(#{2,3})\s+(.+)$/);
    if (m) {
      const clean = m[2]
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .trim();
      headings.push({ level: m[1].length, text: clean, id: slugify(m[2]) });
    }
  }
  return headings;
}

export function loadMasterHandbook() {
  const raw = readFileSync(join(REPO_ROOT, "handbook.md"), "utf8");
  const promptMatch = raw.match(/```text\n([\s\S]*?)\n```/);
  const prompt = promptMatch ? promptMatch[1].trim() : "";
  // Strip the top H1, intro paragraph, and "## Connect your project" section since index.astro
  // renders the interactive MCP / Prompt QuickStart switcher directly above "## Core principles".
  const coreIdx = raw.indexOf("\n## Core principles");
  const mainBody = coreIdx !== -1 ? raw.slice(coreIdx + 1) : raw;
  return {
    raw,
    prompt,
    mainBody,
    headings: extractHeadings(mainBody),
  };
}

export function loadReferenceDocs() {
  const groups = [
    { dir: "recipes", label: "Platform recipes" },
    { dir: "handbook", label: "Access & agent contracts" },
    { dir: "evidence", label: "Implementation evidence" },
  ];
  const docs = [];
  for (const { dir, label } of groups) {
    const absDir = join(REPO_ROOT, dir);
    if (!existsSync(absDir)) continue;
    for (const file of readdirSync(absDir).sort()) {
      if (!file.endsWith(".md")) continue;
      const relPath = `${dir}/${file}`;
      const raw = readFileSync(join(REPO_ROOT, relPath), "utf8");
      const { data, body } = parseFrontmatter(raw);
      const slug = file.replace(/\.md$/, "");
      docs.push({
        group: dir,
        groupLabel: label,
        slug,
        path: relPath,
        url: `/${dir}/${slug}.html`,
        title: data.title || slug,
        summary: data.summary || "",
        checked: data.checked || "",
        body,
        headings: extractHeadings(body),
      });
    }
  }
  return docs;
}

export function loadChangelog() {
  const raw = readFileSync(join(REPO_ROOT, "CHANGELOG.md"), "utf8");
  const { data, body } = parseFrontmatter(raw);
  const parts = body.split(/^## /m);
  const intro = parts[0].trim();
  const entries = parts.slice(1).map((chunk) => {
    const [firstLine, ...rest] = chunk.split("\n");
    const m = firstLine.trim().match(/^(\d{4}-\d{2}-\d{2})\s+[—–-]\s+(.+)$/);
    const date = m ? m[1] : "";
    const title = m ? m[2].trim() : firstLine.trim();
    const id = slugify(`${date}-${title}`);
    const content = rest.join("\n").trim();
    const rawPara =
      content
        .split(/\n\n+/)[0]
        ?.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\s+/g, " ")
        .trim() || "";
    const firstPara = rawPara.length > 165 ? `${rawPara.slice(0, 162).replace(/\s+\S*$/, "")}…` : rawPara;
    const pubDate = date ? new Date(`${date}T00:00:00Z`).toUTCString() : "";
    return { date, title, id, content, summary: firstPara, feedSummary: rawPara, pubDate };
  });
  return {
    title: data.title || "Changelog",
    summary: data.summary || "",
    intro,
    entries,
  };
}

function parseVendoredProvenance() {
  const vendoredPath = join(REPO_ROOT, "skills/VENDORED.md");
  const map = new Map();
  if (!existsSync(vendoredPath)) return map;
  const raw = readFileSync(vendoredPath, "utf8");
  const vendoredSection = raw.split(/^## Vendored\s*$/m)[1]?.split(/^## /m)[0] ?? "";
  for (const m of vendoredSection.matchAll(/^\|\s*`([a-z0-9-]+)`\s*\|\s*([^\s|]+)\s*\|\s*`([0-9a-f]+)`\s*\|/gm)) {
    map.set(m[1], { upstreamRepo: m[2], upstreamRef: m[3] });
  }
  return map;
}

export function loadSkillsCatalog() {
  const lockPath = join(REPO_ROOT, "skills-lock.json");
  const lock = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, "utf8")).skills ?? {} : {};
  const vendoredMap = parseVendoredProvenance();
  const maturity = skillMaturity(REPO_ROOT);
  const skillsDir = join(REPO_ROOT, "skills");
  const ownedDirs = existsSync(skillsDir)
    ? readdirSync(skillsDir).filter((d) => statSync(join(skillsDir, d)).isDirectory()).sort()
    : [];

  const entries = [];
  const seenOwned = new Set();

  for (const [name, meta] of Object.entries(lock)) {
    const isOwned = meta.source === "The-Focus-AI/standards" && ownedDirs.includes(name);
    let description = "";
    if (isOwned) {
      seenOwned.add(name);
      const { data } = parseFrontmatter(readFileSync(join(skillsDir, name, "SKILL.md"), "utf8"));
      description = data.description || "";
    } else {
      const installedMd = join(REPO_ROOT, ".agents/skills", name, "SKILL.md");
      if (existsSync(installedMd)) {
        const { data } = parseFrontmatter(readFileSync(installedMd, "utf8"));
        description = data.description || "";
      }
    }
    const vendored = vendoredMap.get(name);
    const upstreamSource = vendored ? vendored.upstreamRepo : meta.source;
    const upstreamRef = vendored ? vendored.upstreamRef : (meta.ref || "");
    const upstreamUrl = upstreamRef
      ? `https://github.com/${upstreamSource}/tree/${upstreamRef}`
      : `https://github.com/${upstreamSource}`;

    entries.push({
      name,
      source: meta.source,
      upstreamSource,
      upstreamRef,
      upstreamUrl,
      path: meta.skillPath,
      ref: meta.ref || "",
      selection: "Default",
      recommended: true,
      description,
      url: isOwned
        ? `https://github.com/The-Focus-AI/standards/blob/main/skills/${name}/SKILL.md`
        : `https://github.com/${meta.source}/blob/${meta.ref || "main"}/${meta.skillPath}`,
    });
  }

  for (const name of ownedDirs) {
    if (seenOwned.has(name)) continue;
    const { data } = parseFrontmatter(readFileSync(join(skillsDir, name, "SKILL.md"), "utf8"));
    const vendored = vendoredMap.get(name);
    const upstreamSource = vendored ? vendored.upstreamRepo : "The-Focus-AI/standards";
    const upstreamRef = vendored ? vendored.upstreamRef : "";
    const upstreamUrl = upstreamRef
      ? `https://github.com/${upstreamSource}/tree/${upstreamRef}`
      : `https://github.com/${upstreamSource}/blob/main/skills/${name}/SKILL.md`;
    const recommended = name === "triage-feedback";

    entries.push({
      name,
      source: "The-Focus-AI/standards",
      upstreamSource,
      upstreamRef,
      upstreamUrl,
      path: `skills/${name}/SKILL.md`,
      ref: "",
      selection: "Optional",
      recommended,
      description: data.description || "",
      url: `https://github.com/The-Focus-AI/standards/blob/main/skills/${name}/SKILL.md`,
    });
  }

  for (const entry of entries) {
    const level = maturity.get(entry.name);
    entry.tier = level?.tier ?? "uncategorized";
    entry.from = level?.from ?? "";
    entry.when = level?.when ?? "";
  }

  return entries.sort((a, b) => {
    if (a.selection !== b.selection) return a.selection === "Default" ? -1 : 1;
    if (a.recommended !== b.recommended) return a.recommended ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

let cachedSearchIndex = null;

export function loadSearchIndex() {
  if (cachedSearchIndex) return cachedSearchIndex;
  const master = loadMasterHandbook();
  const docs = loadReferenceDocs();
  const stripMd = (s) =>
    String(s)
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[#>*`|[\]()_-]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  cachedSearchIndex = [
    {
      title: "TheFocus.AI engineering handbook",
      path: "/",
      meta: "handbook.md",
      summary: "Principles, closed-loop feedback, five-stage maturity, stack embodiments, and agent setup.",
      text: `engineering handbook overview mcp prompt freshware umwelten maturity ${stripMd(master.raw)}`,
    },
    ...docs.map((d) => ({
      title: d.title,
      path: d.url,
      meta: d.path,
      summary: d.summary,
      text: `${d.title.toLowerCase()} ${d.path.toLowerCase()} ${d.summary.toLowerCase()} ${stripMd(d.body)}`,
    })),
  ];
  return cachedSearchIndex;
}

