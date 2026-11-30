// Fallback tools for MCP hosts without the Skills extension (pi, Claude Code,
// Cursor, Claude desktop). They serve the same files as skills/list and
// resources/read, restricted to each skill's manifest.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { standardPath } from "./standards.mjs";

export const LIST_SKILLS = "list_skills";
export const READ_SKILL = "read_skill";
export const READ_STANDARD = "read_standard";
export const INSTALL_SKILL = "install_skill";

/** The skills CLI version the standards pin in mise.toml. */
const SKILLS_CLI = "skills@1.7.4";

const REPO_NOTE =
  `Paths in this skill outside its own files, such as handbook/project-setup.md, recipes/fnox.md, ` +
  `scripts/setup-default-project.sh, or templates/default-project/AGENTS.md, are files of ` +
  `The-Focus-AI/standards: read them with ${READ_STANDARD}({ path }), or fetch https://standards.thefocus.ai/<path>. ` +
  `Other paths, such as package.json, ` +
  `refer to the project you are working on.`;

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
        return `- ${entry.frontmatter.name}: ${entry.frontmatter.description} (${files} file${files === 1 ? "" : "s"})`;
      });
      return text(
        `${lines.length} skills from standards.thefocus.ai. Read one with ${READ_SKILL}({ skill: "<name>" }); ` +
          `a skill's SKILL.md names any supporting files, which ${READ_SKILL} reads with { skill, path }.\n\n${lines.join("\n")}`,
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
      return text(`<skill-file source="standards.thefocus.ai" uri="${uri}">\n${body}\n</skill-file>\n\n${REPO_NOTE}`);
    },
  );

  server.registerTool(
    READ_STANDARD,
    {
      title: "Read a TheFocus.AI standards file",
      description:
        "Read a file of The-Focus-AI/standards that a skill references by repository path: handbook/, recipes/, " +
        "evidence/, templates/, scripts/, docs/, or AGENTS.md, DESIGN.md, mise.toml, skills-lock.json, and similar " +
        "root files. Serves the same commit as the skills.",
      inputSchema: z.object({
        path: z.string().describe("Repository-relative path, such as handbook/project-setup.md"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      const path = standardPath(args.path);
      const body = path && (await readFile(join(standardsDir, path), "utf8").catch(() => null));
      if (body == null) {
        return text(
          `"${args.path}" is not a file of The-Focus-AI/standards that this server serves. It serves text files under ` +
            `handbook/, recipes/, evidence/, templates/, scripts/, docs/, and .github/workflows/, plus AGENTS.md, ` +
            `README.md, DESIGN.md, CHANGELOG.md, mise.toml, fnox.toml, skills-lock.json, .pi/settings.json, and ` +
            `skills/VENDORED.md. A path such as package.json refers to the project you are working on.`,
          true,
        );
      }
      return text(`<standards-file source="standards.thefocus.ai" path="${path}">\n${body}\n</standards-file>`);
    },
  );

  server.registerTool(
    INSTALL_SKILL,
    {
      title: "Install a TheFocus.AI skill",
      description:
        "Get the command that installs a skill into the current project with the skills CLI, pinned to the commit " +
        "this server serves, so the project's skills-lock.json records it. Run the command it returns in the project " +
        "root. Use this when the user wants the skill kept in the project; use read_skill to only follow it now.",
      inputSchema: z.object({
        skill: z.string().describe("Skill name from list_skills, such as setup-project"),
        agent: z
          .string()
          .optional()
          .describe("skills CLI agent to install for, such as pi, claude-code, amp, cursor, codex, opencode, github-copilot, gemini-cli"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      if (!byName.has(args.skill)) return text(`Unknown skill "${args.skill}". Available: ${[...byName.keys()].join(", ")}.`, true);
      if (!ref) {
        return text(
          `This server does not know which commit it serves, so it cannot give a pinned install command. ` +
            `Follow handbook/skills.md (read_standard) to install ${args.skill} from a reviewed full commit SHA.`,
          true,
        );
      }
      const agent = args.agent?.trim() || "<agent>";
      const command = `npx -y ${SKILLS_CLI} add https://github.com/The-Focus-AI/standards/tree/${ref}/skills --skill ${args.skill} --agent ${agent} -y`;
      return text(
        `Run in the project root:\n\n${command}\n\n` +
          (agent === "<agent>" ? `Replace <agent> with this host's skills CLI agent name, such as pi, claude-code, or amp.\n` : "") +
          `In a project with mise, run the pinned CLI instead: replace "npx -y ${SKILLS_CLI}" with "mise exec -- skills". ` +
          `The command copies the skill into the agent's skills directory and records source The-Focus-AI/standards at ` +
          `ref ${ref} in skills-lock.json; review and commit both. Do not copy the files by hand.`,
      );
    },
  );
}
