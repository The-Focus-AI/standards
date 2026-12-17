// Fallback tools for MCP hosts without the Skills extension (pi, Claude Code,
// Cursor, Claude desktop). They serve the same files as skills/list and
// resources/read, restricted to each skill's manifest.

import { readFile } from "node:fs/promises";
import { join, posix } from "node:path";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { listStandardFiles, MATURITY_PATH, skillMaturity, standardPath } from "./standards.mjs";

export const LIST_SKILLS = "list_skills";
export const READ_SKILL = "read_skill";
export const READ_STANDARD = "read_standard";
export const INSTALL_SKILL = "install_skill";

/**
 * The server's MCP instructions. Hosts such as pi show only the first line before the
 * model goes looking for tools, so it says what the server offers and where to start.
 */
export const INSTRUCTIONS = [
  `TheFocus.AI engineering skills (project setup, standards, research, reports, decks, design): call list_skills, then read_skill and follow the skill it returns.`,
  `Files a skill names under handbook/, recipes/, templates/, or scripts/ belong to The-Focus-AI/standards and are not on the user's machine. ` +
    `read_skill lists them first with how to fetch them, over read_standard or https://standards.thefocus.ai/<path>; never search the local disk for a clone.`,
  `To check a project against its maturity level, read_skill setup-project (Maturity audit) and read_standard handbook/maturity.md.`,
  `To keep skills in the user's project, call install_skill ("defaults" for the default project set, or a skill name), run the commands it returns, and commit the result.`,
].join("\n");

/** The skills CLI version the standards pin in mise.toml. */
const SKILLS_CLI = "skills@1.7.4";

const SITE = "https://standards.thefocus.ai";

/**
 * The served standards files a text names: exact file paths, plus every file under a
 * named directory of two or more segments, such as templates/access-map. Scripts
 * named are scanned once more, so the files they read come along. Only directories
 * that exist solely in the standards count; names such as AGENTS.md, mise.toml, or
 * docs/testing.md usually mean the caller's own project.
 */
export function referencedStandards(body, allServed, readServed) {
  const served = allServed.filter((p) => p === "handbook.md" || /^(handbook|recipes|evidence|templates|scripts)\//.test(p));
  const found = new Set();
  const scan = (text) => {
    for (let token of text.split(/[^\w./-]+/)) {
      token = token.replace(/^(\.\/)+/, "").replace(/[./]+$/, "");
      if (served.includes(token)) found.add(token);
      else if (token.split("/").length >= 2) {
        for (const file of served) if (file.startsWith(`${token}/`)) found.add(file);
      }
    }
  };
  scan(body);
  for (const script of [...found].filter((p) => p.startsWith("scripts/"))) scan(readServed(script));
  return [...found].sort();
}

/** The instruction that heads a file whose text names standards files. */
function sourcesNote(paths) {
  if (!paths.length) return "";
  const scripts = paths.filter((p) => p.startsWith("scripts/"));
  const local = `Other paths in the text, such as package.json, refer to the project you are working on.\n\n`;
  const head =
    `This text names files of The-Focus-AI/standards. They are not on this machine, and there is no local ` +
    `clone to find: do not search the filesystem or home directory for them, and keep working in the current ` +
    `directory.`;
  if (!scripts.length) {
    return `${head} Read each one you need with ${READ_STANDARD}({ path }):\n${paths.map((p) => `- ${p}`).join("\n")}\n\n${local}`;
  }
  // A script reads files beside it, so one download serves both reading and running; reading them
  // with read_standard as well would fetch everything twice.
  const run = (p) => `${p.endsWith(".sh") ? "bash" : "node"} "$STANDARDS/${p}"`;
  const example = scripts.find((p) => p.endsWith(".sh")) ?? scripts[0];
  return (
    `${head} It runs ${scripts.join(" and ")}, which expect the repository layout beside them, so download ` +
    `every file it needs into one temporary directory with this command, then read them there (cat, or ` +
    `your read tool) and run scripts from there. Do not also fetch them with ${READ_STANDARD}.\n\n` +
    `STANDARDS=$(mktemp -d) && for p in ${paths.join(" ")}; do curl -fsSL --create-dirs -o "$STANDARDS/$p" "${SITE}/$p" || break; done && echo "$STANDARDS"\n\n` +
    `Run a script as ${run(example)} <args>, with <args> naming the current directory or a path under it. ` +
    `Where the text says to run a script in the standards repository, run it this way instead.\n\n` +
    local
  );
}

/** The skill:// URI a read_skill call names, or null when it names none. */
export function readSkillUri(args) {
  if (typeof args?.skill !== "string" || !args.skill) return null;
  const path = typeof args.path === "string" && args.path ? args.path.replace(/^\.?\//, "") : "SKILL.md";
  return `skill://${args.skill}/${path}`;
}

const text = (value, isError = false) => ({ content: [{ type: "text", text: value }], ...(isError ? { isError } : {}) });

/**
 * @param {import("@modelcontextprotocol/server").McpServer} server
 * @param {{ entries: readonly { uri: string, frontmatter: Record<string, unknown>, resources: { uri: string }[] | "dynamic" }[] }} catalog
 * @param {string} skillsDir
 */
export function registerSkillTools(server, catalog, skillsDir, standardsDir, ref) {
  const byName = new Map(catalog.entries.map((entry) => [String(entry.frontmatter.name), entry]));
  // umwelten 0.7.2's createMcpServeMount builds the McpServer without options, and the SDK
  // takes instructions only in its constructor; set the field initialize and discover read.
  server.server._instructions = INSTRUCTIONS;
  const served = listStandardFiles(standardsDir);
  // The default skill set is the standards repository's root lock. Owned skills install
  // from the commit this server serves; external ones from their locked source and ref.
  const OWN = "The-Focus-AI/standards";
  const locked = Object.entries(JSON.parse(readFileSync(join(standardsDir, "skills-lock.json"), "utf8")).skills);
  const defaults = locked.map(([name]) => name).sort();
  const installSource = (name) => {
    const entry = locked.find(([n]) => n === name)?.[1];
    if (byName.has(name) && ref) return { source: OWN, ref, dir: "skills" };
    if (entry && entry.source !== OWN) return { source: entry.source, ref: entry.ref, dir: posix.dirname(posix.dirname(entry.skillPath)) };
    return null;
  };
  const maturity = skillMaturity(standardsDir);
  const note = (body) =>
    sourcesNote(referencedStandards(body, served, (path) => readFileSync(join(standardsDir, path), "utf8")));

  server.registerTool(
    LIST_SKILLS,
    {
      title: "List TheFocus.AI skills",
      description:
        "List TheFocus.AI engineering skills: reusable workflow instructions for project setup, research, reports, decks, " +
        "design, and more. Call this to find a skill that fits the task, then read it with read_skill.",
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const lines = [...byName.values()].map((entry) => {
        const files = Array.isArray(entry.resources) ? entry.resources.length : 0;
        const mark = defaults.includes(entry.frontmatter.name) ? " [default]" : "";
        const level = maturity.get(entry.frontmatter.name);
        const tag = level ? ` {maturity: ${level.tier}, from ${level.from}}` : "";
        return `- ${entry.frontmatter.name}${mark}${tag}: ${entry.frontmatter.description} (${files} file${files === 1 ? "" : "s"})`;
      });
      const external = locked.filter(([name, entry]) => entry.source !== OWN && !byName.has(name));
      return text(
        `${lines.length} skills from standards.thefocus.ai. Read one with ${READ_SKILL}({ skill: "<name>" }); ` +
          `a skill's SKILL.md names any supporting files, which ${READ_SKILL} reads with { skill, path }.\n\n${lines.join("\n")}\n\n` +
          `Default set for a project: ${defaults.join(", ")}. Install it all with ${INSTALL_SKILL}({ skill: "defaults" }). ` +
          `The external defaults are not readable here; install them: ` +
          external.map(([name, entry]) => `${name} (${entry.source})`).join(", ") +
          ". {maturity: tier, from level} tags each skill by project maturity; " +
          `read_standard({ path: "${MATURITY_PATH}" }) explains the tiers and lists every recipe and automation, `+
          `and setup-project audits a project against them.`,
      );
    },
  );

  server.registerTool(
    READ_SKILL,
    {
      title: "Read a TheFocus.AI skill",
      description:
        "Read a skill's instructions (SKILL.md, the default) or one of its supporting files by its path relative to the " +
        "skill directory, such as references/checklist.md. Follow the instructions it returns.",
      inputSchema: z.object({
        skill: z.string().describe("Skill name from list_skills, such as setup-project"),
        path: z.string().optional().describe("File relative to the skill directory; default SKILL.md"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      const entry = byName.get(args.skill);
      if (!entry) return text(`Unknown skill "${args.skill}". Available: ${[...byName.keys()].join(", ")}.`, true);
      const uri = readSkillUri(args);
      const files = Array.isArray(entry.resources) ? entry.resources.map((r) => r.uri) : [];
      if (!files.includes(uri)) {
        const listed = files.map((f) => f.slice(`skill://${args.skill}/`.length)).join(", ");
        return text(`"${args.path}" is not a file of ${args.skill}. Its files: ${listed}.`, true);
      }
      // A manifest URI names a file inside the skill directory, so this path cannot leave it.
      const relative = decodeURIComponent(uri.slice(`skill://${args.skill}/`.length));
      const body = await readFile(join(skillsDir, args.skill, relative), "utf8");
      return text(`${note(body)}<skill-file source="standards.thefocus.ai" uri="${uri}">\n${body}\n</skill-file>`);
    },
  );

  server.registerTool(
    READ_STANDARD,
    {
      title: "Read a TheFocus.AI standards file",
      description:
        "Read a file of The-Focus-AI/standards that a skill references by repository path: handbook.md, handbook/, recipes/, " +
        "evidence/, templates/, scripts/, docs/, or AGENTS.md, DESIGN.md, mise.toml, skills-lock.json, and similar " +
        "root files. Serves the same commit as the skills.",
      inputSchema: z.object({
        path: z.string().describe("Repository-relative path, such as handbook.md or recipes/gcp.md"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      const path = standardPath(args.path);
      const body = path && (await readFile(join(standardsDir, path), "utf8").catch(() => null));
      if (body == null) {
        return text(
          `"${args.path}" is not a file of The-Focus-AI/standards that this server serves. It serves handbook.md and text files ` +
            `under handbook/, recipes/, evidence/, templates/, scripts/, docs/, and .github/workflows/, plus AGENTS.md, ` +
            `README.md, DESIGN.md, CHANGELOG.md, mise.toml, fnox.toml, skills-lock.json, .pi/settings.json, and ` +
            `skills/VENDORED.md. A path such as package.json refers to the project you are working on.`,
          true,
        );
      }
      return text(`${note(body)}<standards-file source="standards.thefocus.ai" path="${path}">\n${body}\n</standards-file>`);
    },
  );

  server.registerTool(
    INSTALL_SKILL,
    {
      title: "Install a TheFocus.AI skill",
      description:
        "Get the commands that install skills into the current project with the skills CLI, pinned to reviewed " +
        "commits, so the project's skills-lock.json records them. Pass \"defaults\" for the default project set, or one " +
        "skill's name. Run the commands it returns in the project root and commit the result. Use this when the user " +
        "wants skills kept in the project; use read_skill to only follow one now.",
      inputSchema: z.object({
        skill: z.string().describe('"defaults", or a skill name from list_skills, such as setup-project'),
        agent: z
          .string()
          .optional()
          .describe("skills CLI agent to install for, such as pi, claude-code, amp, cursor, codex, opencode, github-copilot, gemini-cli"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      const names = args.skill === "defaults" ? defaults : [args.skill];
      const known = new Set([...byName.keys(), ...defaults]);
      if (!names.every((name) => known.has(name))) {
        return text(`Unknown skill "${args.skill}". Available: defaults, ${[...known].sort().join(", ")}.`, true);
      }
      const sources = names.map((name) => [name, installSource(name)]);
      if (sources.some(([, source]) => !source)) {
        return text(
          `This server does not know which commit it serves, so it cannot give a pinned install command. ` +
            `Follow handbook.md (read_standard) to install ${args.skill} from a reviewed full commit SHA.`,
          true,
        );
      }
      // One command per source tree, so the CLI fetches each repository once.
      const groups = new Map();
      for (const [name, { source, ref: at, dir }] of sources) {
        const url = `https://github.com/${source}/tree/${at}/${dir}`;
        groups.set(url, [...(groups.get(url) ?? []), name]);
      }
      const agent = args.agent?.trim() || "<agent>";
      const adds = [...groups].map(
        ([url, skills]) => `add ${url} ${skills.map((n) => `--skill ${n}`).join(" ")} --agent ${agent} -y`,
      );
      // mise first: the project pins the skills CLI like every other tool (handbook.md).
      const [cli, version] = SKILLS_CLI.split("@");
      return text(
        `Run in the project root, with mise (install it with "curl https://mise.run | sh" if "command -v mise" finds nothing):\n\n` +
          `mise use --pin npm:${cli}@${version}\n` +
          adds.map((a) => `mise exec -- ${cli} ${a}`).join("\n") +
          `\n\n` +
          (agent === "<agent>" ? `Replace <agent> with this host's skills CLI agent name, such as pi, claude-code, or amp.\n` : "") +
          `Only where mise cannot be used, run "npx -y ${SKILLS_CLI}" in place of "mise exec -- ${cli}". ` +
          `The commands copy the skills into the agent's skills directory and record each source and full commit ref in ` +
          `skills-lock.json. Review and commit skills-lock.json, .agents/skills/, and any agent skill directory they wrote; ` +
          `do not gitignore them, and do not copy skill files by hand.` +
          (ref ? ` TheFocus.AI skills are pinned to the standards commit this server serves, ${ref}.` : ""),
      );
    },
  );
}
