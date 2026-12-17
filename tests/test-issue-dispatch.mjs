// Contract test for label-gated issue dispatch (recipes/issue-dispatch.md): the
// recipe, the WORKFLOW.md template, the workflow template, and the skills must agree,
// and the MCP server must be able to serve all three files.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { listStandardFiles, standardPath } from "../server/src/standards.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const BT = "\u0060";
const RECIPE = "recipes/issue-dispatch.md";
const POLICY = "templates/WORKFLOW.example.md";
const WORKFLOW = "templates/dispatch-ready-issues.example.yml";

function section(markdown, heading) {
  const start = markdown.indexOf("\n## " + heading);
  assert.notEqual(start, -1, "missing section: " + heading);
  const next = markdown.indexOf("\n## ", start + 4);
  return markdown.slice(start, next === -1 ? undefined : next);
}

// The flat front matter the template uses: scalar keys and one-level lists.
function frontMatter(markdown) {
  const m = markdown.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  assert.ok(m, "front matter fenced by --- lines");
  const out = {};
  let list = null;
  for (const line of m[1].split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const item = line.match(/^\s+-\s+(.+)$/);
    if (item) {
      assert.ok(list, "list item without a key: " + line);
      out[list].push(item[1].trim());
      continue;
    }
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    assert.ok(kv, "unexpected front matter line: " + line);
    if (kv[2] === "") {
      list = kv[1];
      out[list] = [];
    } else {
      list = null;
      out[kv[1]] = /^\d+$/.test(kv[2]) ? Number(kv[2]) : kv[2] === "true" ? true : kv[2] === "false" ? false : kv[2];
    }
  }
  return { config: out, body: m[2] };
}

const recipe = read(RECIPE);
const contract = section(recipe, "The " + BT + "WORKFLOW.md" + BT + " contract");
const keyRows = [...contract.matchAll(new RegExp("^\\| " + BT + "([a-z_]+)" + BT + " \\| ([^|]+) \\| ([^|]+) \\|", "gm"))];
const allowed = [...contract.matchAll(/\{\{ ([a-z_.]+) \}\}/g)].map((m) => m[1]);

test("the MCP server serves the recipe and both templates", () => {
  const served = listStandardFiles(ROOT);
  for (const path of [RECIPE, POLICY, WORKFLOW]) {
    assert.equal(standardPath(path), path, path + " is servable by read_standard");
    assert.ok(served.includes(path), path + " is listed for the static site and MCP");
  }
});

test("WORKFLOW.example.md matches the documented keys, ranges, and placeholders", () => {
  assert.deepEqual(keyRows.map((r) => r[1]).sort(), ["enabled", "handoff", "max_attempts", "max_concurrent_agents", "required_labels", "stall_timeout"]);
  const { config, body } = frontMatter(read(POLICY));
  assert.deepEqual(Object.keys(config).sort(), keyRows.map((r) => r[1]).sort());
  assert.equal(config.enabled, false, "the template ships disabled");
  assert.ok(config.required_labels.includes("ready"));
  assert.equal(config.handoff, "draft-pr-with-preview");
  for (const [, key, , range] of keyRows) {
    const bounds = range.match(/(\d+)\D+(\d+)/);
    if (!bounds) continue;
    assert.ok(Number.isInteger(config[key]) && config[key] >= Number(bounds[1]) && config[key] <= Number(bounds[2]), key + " within " + range.trim());
  }
  assert.deepEqual([...new Set(allowed)].sort(), ["attempt", "issue.number", "issue.url", "max_attempts", "repo"]);
  const used = [...body.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)].map((m) => m[1]);
  assert.ok(used.includes("issue.number"));
  for (const p of used) assert.ok(allowed.includes(p), "placeholder {{ " + p + " }} is allowed by the recipe");
  assert.ok(body.includes("<!-- workpad:issue-{{ issue.number }} -->"));
});

test("the workflow template enforces the recipe's triggers, gates, and markers", () => {
  const yml = read(WORKFLOW);
  for (const needle of [
    "types: [labeled, unlabeled, closed]",
    "schedule:",
    "group: issue-dispatch",
    "cancel-in-progress: false",
    "issues: write",
    "pull-requests: read",
    "contents: read",
    "environment: issue-dispatch",
    "mise run issue:dispatch",
    "issue:dispatch-stop",
    "collaborators/$1/permission",
    "/timeline",
    "lastEditedAt",
    "issue_dependencies_summary.blocked_by",
    "<!-- dispatch:issue=",
    "<!-- workpad:issue-",
    "--remove-label ready --add-label active",
  ]) assert.ok(yml.includes(needle), "workflow template contains " + needle);
  assert.ok(!/gh pr merge|--add-label ready\b/.test(yml), "the workflow never merges or re-applies ready");
  // Same placeholder allowlist as the recipe.
  assert.ok(yml.includes("grep -vxE 'issue\\.number|issue\\.url|repo|attempt|max_attempts'"));
  // Same planning containers excluded by gate 2.
  for (const label of ["active", "blocked", "type:spec", "type:epic", "wayfinder:map"]) {
    assert.ok(recipe.includes(BT + label + BT), "recipe names " + label);
    assert.ok(yml.includes('"' + label + '"'), "workflow excludes " + label);
  }
  assert.ok(recipe.includes("<!-- dispatch:issue=<N>;attempt=<k>;approved_by=<login>;status=<status>;updated=<ISO-8601 UTC> -->"));
  assert.ok(yml.includes("<!-- dispatch:issue=$1;attempt=$2;approved_by=$3;status=$4;updated=$(now_iso) -->"));
});

test("handbook and skills point to the recipe, and dispatched mode keeps the merge gate", () => {
  assert.ok(read("handbook.md").includes("](recipes/issue-dispatch.md)"));
  const work = read("skills/work-next-issue/SKILL.md");
  assert.ok(work.includes("## Dispatched mode"));
  assert.ok(work.includes(RECIPE));
  assert.ok(work.includes("<!-- workpad:issue-N -->"));
  assert.match(section(work, "Dispatched mode"), /Never mark the PR ready for review on a person's behalf,\s+approve, merge/);
  assert.ok(work.includes("## 1. Read the frontier"), "interactive mode is still there");
  assert.ok(read("skills/setup-project/SKILL.md").includes("### Issue dispatch (opt-in)"));
  assert.ok(read("skills/triage-feedback/SKILL.md").includes("A person applies " + BT + "ready" + BT));
});
