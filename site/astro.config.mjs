import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

const SITE_DIR = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = resolve(SITE_DIR, "..");
const OUT_DIR = resolve(REPO_ROOT, "out/handbook");

/** Rewrite repo-relative .md links to clean site HTML routes and wrap tables for accessible scrolling. */
export function rehypeStandards(sourcePath = "handbook.md") {
  const baseDir = posix.dirname(sourcePath);
  const mapHref = (href) => {
    if (!href || /^(https?:|mailto:|#)/.test(href)) return href;
    const [rawPath, hash = ""] = href.split("#");
    const suffix = hash ? `#${hash}` : "";
    const resolved = posix.normalize(baseDir === "." ? rawPath : posix.join(baseDir, rawPath));
    if (resolved === "handbook.md") return `/${suffix}`;
    if (resolved === "CHANGELOG.md") return `/changelog.html${suffix}`;
    if (resolved === "skills.html" || resolved === "/skills.html") return `/skills.html${suffix}`;
    if (/^(recipes|handbook|evidence)\/[a-z0-9-]+\.md$/.test(resolved)) {
      return `/${resolved.replace(/\.md$/, ".html")}${suffix}`;
    }
    if (!resolved.startsWith("..")) {
      return `https://github.com/The-Focus-AI/standards/blob/main/${resolved}${suffix}`;
    }
    return href;
  };

  const inlineDocHref = (token) => {
    const [rawPath, hash = ""] = String(token).trim().split("#");
    const suffix = hash ? `#${hash}` : "";
    if (rawPath === "handbook.md") return `/${suffix}`;
    if (rawPath === "CHANGELOG.md") return `/changelog.html${suffix}`;
    if (/^(recipes|handbook|evidence)\/[a-z0-9-]+\.md$/.test(rawPath)) {
      return `/${rawPath.replace(/\.md$/, ".html")}${suffix}`;
    }
    return null;
  };

  const walk = (node, insideLinkOrPre = false) => {
    if (!node || typeof node !== "object") return;
    if (node.type === "element" && node.tagName === "a" && node.properties?.href) {
      node.properties.href = mapHref(String(node.properties.href));
      if (node.children?.length === 1 && node.children[0]?.type === "element" && node.children[0].tagName === "code") {
        node.properties.className = [...(node.properties.className || []), "code-link"];
      }
    }
    const childContext =
      insideLinkOrPre || (node.type === "element" && (node.tagName === "a" || node.tagName === "pre"));
    if (Array.isArray(node.children)) {
      node.children = node.children.map((child) => {
        walk(child, childContext);
        if (child?.type === "element" && child.tagName === "table") {
          return {
            type: "element",
            tagName: "div",
            properties: {
              className: ["table-scroll"],
              tabIndex: 0,
              role: "region",
              "aria-label": "Reference table",
            },
            children: [child],
          };
        }
        if (
          !childContext &&
          child?.type === "element" &&
          child.tagName === "code" &&
          child.children?.length === 1 &&
          child.children[0]?.type === "text"
        ) {
          const linked = inlineDocHref(child.children[0].value);
          if (linked) {
            return {
              type: "element",
              tagName: "a",
              properties: { className: ["code-link"], href: linked },
              children: [child],
            };
          }
        }
        return child;
      });
    }
  };

  return () => (tree) => walk(tree, false);
}

function copyRawCorpusAssets() {
  return {
    name: "copy-raw-corpus-assets",
    hooks: {
      "astro:build:done": () => {
        for (const rootFile of ["handbook.md", "CHANGELOG.md", "DESIGN.md"]) {
          const src = join(REPO_ROOT, rootFile);
          if (existsSync(src)) cpSync(src, join(OUT_DIR, rootFile));
        }
        for (const dir of ["recipes", "handbook", "evidence"]) {
          const dirPath = join(REPO_ROOT, dir);
          if (!existsSync(dirPath)) continue;
          mkdirSync(join(OUT_DIR, dir), { recursive: true });
          for (const entry of readdirSync(dirPath)) {
            if (entry.endsWith(".md")) {
              cpSync(join(dirPath, entry), join(OUT_DIR, dir, entry));
            }
          }
        }
      },
    },
  };
}

export default defineConfig({
  site: "https://standards.thefocus.ai",
  outDir: "../out/handbook",
  build: {
    format: "file",
  },
  integrations: [mdx(), copyRawCorpusAssets()],
  markdown: {
    shikiConfig: {
      theme: "github-light",
    },
  },
});
