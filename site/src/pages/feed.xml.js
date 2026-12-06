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
  const feedUrl = `${SITE_URL}/feed.xml`;
  const latestDate = changelog.entries[0]?.date || "";

  const items = await Promise.all(
    changelog.entries.map(async (e) => {
      const permalink = `${SITE_URL}/changelog.html#${e.id}`;
      const localLink = `/changelog.html#${e.id}`;
      const summaryText = e.feedSummary || e.summary;
      const { html } = await renderMarkdown(e.content, "CHANGELOG.md");
      return [
        "    <item>",
        `      <title>${xmlEsc(e.title)}</title>`,
        `      <link>${xmlEsc(permalink)}</link>`,
        `      <guid isPermaLink="true">${xmlEsc(permalink)}</guid>`,
        e.pubDate ? `      <pubDate>${xmlEsc(e.pubDate)}</pubDate>` : "",
        `      <description>${xmlEsc(summaryText)}</description>`,
        `      <content:encoded>${cdata(html)}</content:encoded>`,
        '      <xhtml:article class="item-card">',
        e.date ? `        <xhtml:p class="item-date">${xmlEsc(e.date)}</xhtml:p>` : "",
        `        <xhtml:h2 class="item-heading"><xhtml:a href="${xmlEsc(localLink)}">${xmlEsc(e.title)}</xhtml:a></xhtml:h2>`,
        `        <xhtml:p class="item-summary">${xmlEsc(summaryText)}</xhtml:p>`,
        `        <xhtml:a class="item-more" href="${xmlEsc(localLink)}">Read full entry in changelog →</xhtml:a>`,
        "      </xhtml:article>",
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    }),
  );

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?xml-stylesheet type="text/css" href="/feed.css"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    "  <channel>",
    `    <title>${xmlEsc(changelog.title)} | TheFocus.AI engineering handbook</title>`,
    `    <link>${SITE_URL}/changelog.html</link>`,
    `    <description>${xmlEsc(changelog.summary)}</description>`,
    "    <language>en-us</language>",
    `    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />`,
    items[0] && changelog.entries[0]?.pubDate
      ? `    <lastBuildDate>${xmlEsc(changelog.entries[0].pubDate)}</lastBuildDate>`
      : "",
    '    <xhtml:header class="topbar">',
    '      <xhtml:div class="topbar-inner">',
    '        <xhtml:a class="brand" href="/">',
    '          <xhtml:span class="brand-mark" aria-hidden="true"></xhtml:span>TheFocus.AI <xhtml:span class="brand-sub">Engineering handbook</xhtml:span>',
    "        </xhtml:a>",
    '        <xhtml:nav class="topbar-nav" aria-label="Site">',
    '          <xhtml:a href="/">Handbook</xhtml:a>',
    '          <xhtml:a href="/skills.html">Skills</xhtml:a>',
    '          <xhtml:a href="/changelog.html">Changelog</xhtml:a>',
    '          <xhtml:a class="rss-pill" href="/feed.xml" aria-current="page"><xhtml:span class="rss-dot" aria-hidden="true"></xhtml:span>RSS</xhtml:a>',
    '          <xhtml:a class="source-ext" href="https://github.com/The-Focus-AI/standards">Source ↗</xhtml:a>',
    "        </xhtml:nav>",
    "      </xhtml:div>",
    "    </xhtml:header>",
    '    <xhtml:section class="feed-hero">',
    '      <xhtml:p class="eyebrow">Syndication / <xhtml:span class="status-pill">RSS 2.0 Web Feed</xhtml:span></xhtml:p>',
    '      <xhtml:h1 class="feed-title">Engineering handbook <xhtml:em>updates</xhtml:em>.</xhtml:h1>',
    `      <xhtml:p class="lede">${xmlEsc(changelog.summary)}</xhtml:p>`,
    '      <xhtml:div class="subscribe-box">',
    '        <xhtml:div class="subscribe-head">',
    "          <xhtml:div>",
    '            <xhtml:p class="subscribe-title">Subscribe in your feed reader or Slack</xhtml:p>',
    '            <xhtml:p class="subscribe-sub">This URL is a live RSS 2.0 XML feed. Paste it into NetNewsWire, Feedbin, Readwise Reader, or run <xhtml:code>/feed subscribe</xhtml:code> in Slack to get new handbook updates automatically.</xhtml:p>',
    "          </xhtml:div>",
    '          <xhtml:span class="copy-wrap">',
    '            <xhtml:button type="button" class="copy-button" command="--copy" commandfor="feed-url">Copy feed URL</xhtml:button>',
    '            <xhtml:span class="copy-tip" role="status"></xhtml:span>',
    "          </xhtml:span>",
    "        </xhtml:div>",
    `        <xhtml:div id="feed-url" class="feed-url-box">${xmlEsc(feedUrl)}</xhtml:div>`,
    "      </xhtml:div>",
    '      <xhtml:div class="feed-meta-bar">',
    `        <xhtml:span>${items.length} PUBLISHED ENTRIES</xhtml:span>`,
    latestDate ? `        <xhtml:span>UPDATED ${xmlEsc(latestDate)}</xhtml:span>` : "",
    "      </xhtml:div>",
    "    </xhtml:section>",
    ...items,
    '    <xhtml:footer class="site-footer">',
    "      <xhtml:span>TheFocus.AI · Engineering handbook</xhtml:span>",
    '      <xhtml:span><xhtml:a href="/">Master handbook</xhtml:a> · <xhtml:a href="/skills.html">Skills catalog</xhtml:a> · <xhtml:a href="/changelog.html">HTML changelog</xhtml:a> · <xhtml:a href="/handbook.md" download="">Download handbook.md ↓</xhtml:a></xhtml:span>',
    "    </xhtml:footer>",
    '    <xhtml:script src="/feed-client.js"></xhtml:script>',
    "  </channel>",
    "</rss>",
    "",
  ]
    .filter(Boolean)
    .join("\n");

  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
