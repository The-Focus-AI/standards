// The repository files skills may reference by repo-relative path, such as
// handbook/project-setup.md or recipes/fnox.md. Skills are written
// to run inside a clone of The-Focus-AI/standards; read_standard serves these files
// to hosts that only received the skill.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";

const DIRECTORIES = ["handbook/", "recipes/", "evidence/", "templates/", "scripts/", "docs/", ".github/workflows/"];
const FILES = [
  "handbook.md",
  "AGENTS.md",
  "README.md",
  "DESIGN.md",
  "CHANGELOG.md",
  "mise.toml",
  "fnox.toml",
  "skills-lock.json",
  ".pi/settings.json",
  "skills/VENDORED.md",
];
const TEXT = /\.(md|mjs|js|sh|json|jsonc|toml|ya?ml|css|txt|html)$|(^|\/)\.gitignore$/;

/** The normalized repo-relative path if it may be served, otherwise null. */
export function standardPath(input) {
  if (typeof input !== "string" || !input || input.startsWith("/") || input.includes("\\")) return null;
  const path = posix.normalize(input.replace(/^\.\//, ""));
  if (path.startsWith("../") || path === ".." || path.split("/").some((part) => part === ".." || /^\.env/.test(part))) return null;
  if (!TEXT.test(path)) return null;
  return FILES.includes(path) || DIRECTORIES.some((dir) => path.startsWith(dir)) ? path : null;
}

/** Every servable file under `root`, as repo-relative paths. */
export function listStandardFiles(root) {
  const out = [];
  const walk = (relative) => {
    let entries;
    try {
      entries = readdirSync(join(root, relative));
    } catch {
      return;
    }
    for (const name of entries) {
      const path = relative ? `${relative}/${name}` : name;
      if (statSync(join(root, path)).isDirectory()) walk(path);
      else if (standardPath(path)) out.push(path);
    }
  };
  for (const dir of DIRECTORIES) walk(dir.slice(0, -1));
  for (const file of FILES) {
    try {
      if (statSync(join(root, file)).isFile()) out.push(file);
    } catch {}
  }
  return out.sort();
}

export const MATURITY_PATH = "handbook/maturity.md";
export const MATURITY_LEVELS = ["prototype", "development", "alpha", "beta", "production"];
export const MATURITY_TIERS = ["default", "required", "stack", "opt-in", "on-demand"];
const MATURITY_KINDS = { "Automations and checks": "automation", Recipes: "recipe", Contracts: "contract", Skills: "skill" };

/**
 * Rows of the handbook/maturity.md tables whose first column is "Item", as
 * { kind, name, tier, from, when, check }. The name is the first code span in the cell.
 */
export function parseMaturityCatalog(markdown) {
  const items = [];
  let kind = null;
  let header = null;
  for (const line of markdown.split("\n")) {
    const heading = line.match(/^## (.+)$/);
    if (heading) {
      kind = MATURITY_KINDS[heading[1].trim()] ?? null;
      header = null;
      continue;
    }
    if (!line.startsWith("|")) {
      header = null;
      continue;
    }
    const cells = line.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    if (!header) {
      header = cells.map((c) => c.toLowerCase());
      continue;
    }
    if (!kind || header[0] !== "item" || cells.every((c) => /^:?-+:?$/.test(c))) continue;
    const row = Object.fromEntries(header.map((key, i) => [key, cells[i] ?? ""]));
    const code = (cell) => (cell.match(/`([^`]+)`/) ?? [])[1] ?? cell;
    items.push({
      kind,
      name: code(row.item),
      tier: code(row.tier),
      from: code(row.from),
      when: row["applies when"] ?? "",
      check: row.check ?? "",
    });
  }
  return items;
}

/** Tier and level per skill name, from handbook/maturity.md under root; empty if absent. */
export function skillMaturity(root) {
  let markdown;
  try {
    markdown = readFileSync(join(root, MATURITY_PATH), "utf8");
  } catch {
    return new Map();
  }
  return new Map(parseMaturityCatalog(markdown).filter((i) => i.kind === "skill").map((i) => [i.name, i]));
}
