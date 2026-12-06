// The repository files skills may reference by repo-relative path, such as
// handbook/project-setup.md or recipes/fnox.md. Skills are written
// to run inside a clone of The-Focus-AI/standards; read_standard serves these files
// to hosts that only received the skill.

import { readdirSync, statSync } from "node:fs";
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
