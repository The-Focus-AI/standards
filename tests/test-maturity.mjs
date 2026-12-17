// Keeps the maturity categories in sync: handbook/maturity.md must tag every skill
// (skills/ and skills-lock.json), recipe, and contract; the companion table in
// handbook.md must match it level by level; and the issue-dispatch stance must agree
// across the matrix, the catalog, and recipes/issue-dispatch.md.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  MATURITY_LEVELS,
  MATURITY_PATH,
  MATURITY_TIERS,
  parseMaturityCatalog,
  standardPath,
} from "../server/src/standards.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const codeSpans = (text) => [...text.matchAll(/\u0060([^\u0060]+)\u0060/g)].map((m) => m[1]);
const cells = (line) => line.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const items = parseMaturityCatalog(read(MATURITY_PATH));
const byKind = (kind) => items.filter((i) => i.kind === kind);
const handbook = read("handbook.md");

function tableAfter(markdown, heading) {
  const start = markdown.indexOf(heading);
  assert.notEqual(start, -1, "missing " + heading);
  const lines = markdown.slice(start).split("\n");
  const first = lines.findIndex((l) => l.startsWith("|"));
  const rows = [];
  for (const line of lines.slice(first + 2)) {
    if (!line.startsWith("|")) break;
    rows.push(cells(line));
  }
  return rows;
}

test("the maturity map is servable and uses only known tiers and levels", () => {
  assert.equal(standardPath(MATURITY_PATH), MATURITY_PATH);
  assert.deepEqual(MATURITY_LEVELS, ["prototype", "development", "alpha", "beta", "production"]);
  assert.ok(items.length > 0);
  const seen = new Set();
  for (const item of items) {
    const key = item.kind + ":" + item.name;
    assert.ok(!seen.has(key), "listed once: " + key);
    seen.add(key);
    assert.ok(MATURITY_TIERS.includes(item.tier), key + " tier " + item.tier);
    assert.ok(item.from === "any" || MATURITY_LEVELS.includes(item.from), key + " from " + item.from);
    assert.ok(item.when, key + " says when it applies");
    if (item.kind !== "skill") assert.ok(item.check, key + " says what to check");
  }
});

test("every skill in skills/ and skills-lock.json is categorized, and default means locked", () => {
  const dirs = readdirSync(join(ROOT, "skills")).filter((d) => statSync(join(ROOT, "skills", d)).isDirectory());
  const locked = Object.keys(JSON.parse(read("skills-lock.json")).skills);
  const expected = [...new Set([...dirs, ...locked])].sort();
  const skills = byKind("skill");
  assert.deepEqual(skills.map((s) => s.name).sort(), expected, "the Skills table lists exactly skills/ plus the lock");
  for (const s of skills) {
    assert.equal(s.tier === "default", locked.includes(s.name), s.name + ": tier default iff in skills-lock.json");
  }
  assert.equal(skills.find((s) => s.name === "triage-feedback")?.tier, "required");
  assert.equal(skills.find((s) => s.name === "triage-feedback")?.from, "beta");
});

test("every recipe and handbook contract is categorized", () => {
  const md = (dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".md")).map((f) => dir + "/" + f);
  assert.deepEqual(byKind("recipe").map((r) => r.name).sort(), md("recipes").sort());
  assert.deepEqual(
    byKind("contract").map((r) => r.name).sort(),
    md("handbook").filter((p) => p !== MATURITY_PATH).sort(),
  );
});

test("the handbook's 'What each maturity adds' table matches the maturity map level by level", () => {
  const rows = tableAfter(handbook, "### What each maturity adds");
  assert.deepEqual(rows.map((r) => codeSpans(r[0])[0]), MATURITY_LEVELS);
  const level = (i) => (i.from === "any" ? "prototype" : i.from);
  for (const row of rows) {
    const m = codeSpans(row[0])[0];
    const required = items.filter((i) => ["default", "required"].includes(i.tier) && level(i) === m).map((i) => i.name);
    const stack = items.filter((i) => i.tier === "stack" && i.from === m).map((i) => i.name);
    const optIn = items.filter((i) => i.tier === "opt-in" && level(i) === m).map((i) => i.name);
    assert.deepEqual(codeSpans(row[1]).sort(), required.sort(), m + " required");
    assert.deepEqual(codeSpans(row[2]).sort(), stack.sort(), m + " stack-specific");
    assert.deepEqual(codeSpans(row[3]).sort(), optIn.sort(), m + " opt-ins");
  }
  assert.ok(handbook.includes("](handbook/maturity.md)"));
});

test("issue dispatch agrees across the matrix, the maturity map, and recipes/issue-dispatch.md", () => {
  const recipe = read("recipes/issue-dispatch.md");
  const stance = {};
  for (const [levels, rule] of tableAfter(recipe, "## When to enable")) {
    const kind = /^Do not enable/.test(rule) ? "never" : /^Only with explicit owner approval/.test(rule) ? "approval" : /^Recommended/.test(rule) ? "eligible" : "?";
    for (const l of codeSpans(levels)) stance[l] = kind;
  }
  assert.deepEqual(stance, {
    unassessed: "never",
    prototype: "never",
    development: "never",
    alpha: "approval",
    beta: "eligible",
    production: "eligible",
  });
  const matrix = Object.fromEntries(
    tableAfter(handbook, "## Right-sized ceremony: project maturity").map((r) => [codeSpans(r[0])[0], r[3]]),
  );
  assert.deepEqual(Object.keys(matrix), MATURITY_LEVELS);
  for (const l of MATURITY_LEVELS) {
    const cell = matrix[l];
    if (stance[l] === "never") assert.match(cell, /no issue dispatch/i, l);
    if (stance[l] === "approval") assert.match(cell, /Issue dispatch only with owner approval recorded in \u0060AGENTS\.md\u0060/, l);
    if (stance[l] === "eligible") assert.ok(cell.includes("May opt into [issue dispatch](recipes/issue-dispatch.md)"), l);
  }
  const first = MATURITY_LEVELS.find((l) => stance[l] === "eligible");
  for (const name of ["issue-dispatch", "recipes/issue-dispatch.md"]) {
    const item = items.find((i) => i.name === name);
    assert.equal(item?.tier, "opt-in", name);
    assert.equal(item?.from, first, name);
  }
});

test("setup-project carries the maturity audit that reads this catalog", () => {
  const skill = read("skills/setup-project/SKILL.md");
  assert.ok(skill.includes("### Maturity audit"));
  assert.ok(skill.includes("are we doing the right thing for our current maturity level"));
  for (const needle of ["unassessed", MATURITY_PATH, "Missing required", "Eligible opt-in", "Ahead of stage"]) {
    assert.ok(skill.includes(needle), "setup-project mentions " + needle);
  }
});
