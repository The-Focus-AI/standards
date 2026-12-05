import { loadChangelog, SITE_URL } from "../lib/corpus.mjs";
import { renderMarkdown } from "../lib/render.mjs";

const xmlEsc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const cdata = (s) => `<![CDATA[${String(s).replaceAll("]]>", "]]]]><![CDATA[>")}]]>`;

export async function GET() {
  const changelog = loadChangelog();
  const items = await Promise.all(
    changelog.entries.map(async (e) => {
      const permalink = `${SITE_URL}/changelog.html#${e.id}`;
      const { html } = await renderMarkdown(e.content, "CHANGELOG.md");
      return [
        "    <item>",
        `      <title>${xmlEsc(e.title)}</title>`,
        `      <link>${xmlEsc(permalink)}</link>`,
        `      <guid isPermaLink="true">${xmlEsc(permalink)}</guid>`,
        e.pubDate ? `      <pubDate>${xmlEsc(e.pubDate)}</pubDate>` : "",
        `      <description>${xmlEsc(e.summary)}</description>`,
        `      <content:encoded>${cdata(html)}</content:encoded>`,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    }),
  );

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    "  <channel>",
    `    <title>${xmlEsc(changelog.title)} | TheFocus.AI engineering handbook</title>`,
    `    <link>${SITE_URL}/changelog.html</link>`,
    `    <description>${xmlEsc(changelog.summary)}</description>`,
    "    <language>en-us</language>",
    `    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />`,
    items[0] && changelog.entries[0]?.pubDate
      ? `    <lastBuildDate>${xmlEsc(changelog.entries[0].pubDate)}</lastBuildDate>`
      : "",
    ...items,
    "  </channel>",
    "</rss>",
    "",
  ]
    .filter(Boolean)
    .join("\n");

  return new Response(body, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
