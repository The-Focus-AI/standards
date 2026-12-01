// Reads and validates skills-lock.json: GitHub sources pinned to full commit SHAs,
// canonical SKILL.md paths, and recorded content hashes. The handbook catalog is
// built from it, so lint fails on a malformed lock.
import { readFileSync } from "node:fs";

export function readLock(path) {
  const lock = JSON.parse(readFileSync(path, "utf8"));
  if (lock.version !== 1 || !lock.skills || Array.isArray(lock.skills) || typeof lock.skills !== "object") {
    throw new Error("Expected a version 1 skills-lock.json with a skills object");
  }
  for (const [name, entry] of Object.entries(lock.skills)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || !entry ||
        entry.sourceType !== "github" || !/^[\w.-]+\/[\w.-]+$/.test(entry.source) ||
        entry.sourceUrl || !/^[0-9a-f]{40}$/.test(entry.ref) ||
        !/^[0-9a-f]{64}$/.test(entry.computedHash) || typeof entry.skillPath !== "string" ||
        entry.skillPath.split("/").at(-1) !== "SKILL.md" ||
        entry.skillPath.split("/").some((part) => !part || part === "." || part === ".." || part.includes("\\"))) {
      throw new Error(`${name}: require GitHub owner/repo, immutable commit ref, canonical skillPath and SHA-256 hash`);
    }
    if (entry.source === "cursor/plugins" && !entry.skillPath.startsWith("pstack/skills/")) {
      throw new Error(`${name}: expected canonical pstack/skills path, not a generated adapter`);
    }
  }
  return lock;
}
