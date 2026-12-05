import { createMarkdownProcessor, createShikiHighlighter, rehypeHeadingIds } from "@astrojs/markdown-remark";
import { rehypeStandards } from "../../astro.config.mjs";

const processors = new Map();
let highlighterPromise;

export async function renderMarkdown(markdown, sourcePath = "handbook.md") {
  if (!highlighterPromise) {
    highlighterPromise = createShikiHighlighter({ langs: [], theme: "github-light" });
  }
  if (!processors.has(sourcePath)) {
    processors.set(
      sourcePath,
      (async () => {
        await highlighterPromise;
        return createMarkdownProcessor({
          syntaxHighlight: "prism",
          rehypePlugins: [rehypeHeadingIds, rehypeStandards(sourcePath)],
        });
      })(),
    );
  }
  const processor = await processors.get(sourcePath);
  const { code, metadata } = await processor.render(markdown);
  const headings = (metadata?.headings ?? []).filter((h) => h.depth === 2 || h.depth === 3);
  return { html: code, headings };
}
