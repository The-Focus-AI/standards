// Fallback tools for MCP hosts without the Skills extension (pi, Claude Code,
// Cursor, Claude desktop). They serve the same files as skills/list and
// resources/read, restricted to each skill's manifest.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

export const LIST_SKILLS = "list_skills";
export const READ_SKILL = "read_skill";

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
export function registerSkillTools(server, catalog, skillsDir) {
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
      return text(`<skill-file source="standards.thefocus.ai" uri="${uri}">\n${body}\n</skill-file>`);
    },
  );
}
