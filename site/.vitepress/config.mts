import { defineConfig } from "vitepress";
import { SURFACE } from "../../src/brand/tokens.js";

// Project site served from https://sergey-bar.github.io/Mjolnir/
const BASE = "/Mjolnir/";
const ORIGIN = "https://sergey-bar.github.io";
const SITE_URL = ORIGIN + BASE;
const REPO_BLOB = "https://github.com/Sergey-Bar/Mjolnir/blob/main/";
const TAGLINE =
  "Find verification that cannot fail — CI gates, tests and assertions that stay green no matter what, with a measured false-positive rate.";

const SIDEBAR = [
  {
    text: "Get started",
    items: [
      { text: "Getting started", link: "/guide/getting-started" },
      { text: "CI Action", link: "/guide/ci" },
      { text: "Rules", link: "/rules/" },
      { text: "Trust model", link: "/guide/trust-model" },
      { text: "Fixes", link: "/guide/fixes" },
      { text: "Agents & MCP", link: "/guide/agents" },
      { text: "Reports", link: "/reference/reports" },
    ],
  },
  {
    text: "Reference",
    items: [
      { text: "CLI", link: "/reference/cli" },
      { text: "FAQ", link: "/guide/faq" },
      { text: "Troubleshooting", link: "/guide/troubleshooting" },
      { text: "Contributing", link: "/reference/contributing" },
      { text: "Security", link: "/reference/security" },
    ],
  },
];

// Docs that are @include'd from ../../docs and ../../CONTRIBUTING.md carry
// links written relative to the repo, not the site. Map the ones that have
// a page here to that page; send the rest to GitHub so nothing dead-ends.
const DOC_ROUTES: Record<string, string> = {
  "RULE-LIFECYCLE": "reference/rule-lifecycle",
  SCORING: "guide/scoring",
  "FP-AUDIT": "reference/fp-audit",
  "SARIF-INTEGRATION": "reference/sarif",
  CONTRIBUTING: "reference/contributing",
};

export default defineConfig({
  title: "Mjölnir",
  titleTemplate: ":title · Mjölnir",
  description: TAGLINE,
  base: BASE,
  lang: "en-US",
  cleanUrls: true,
  lastUpdated: true,
  // Dark-only. "dark" merely defaulted to dark and still shipped a light
  // ramp behind a toggle — a second theme nobody designed against, which
  // is where the unreadable light-mode navbar wordmark came from (D12).
  // "force-dark" also removes the appearance switch from the navbar.
  appearance: "force-dark",
  sitemap: {
    hostname: SITE_URL,
    // v7's public site is twelve pages. Older guides stay on disk for deep
    // links, but they are not part of the index a crawler is handed.
    transformItems(items) {
      const publicPages = new Set([
        "",
        "index",
        "guide/getting-started",
        "guide/ci",
        "rules",
        "rules/index",
        "guide/trust-model",
        "guide/fixes",
        "guide/agents",
        "reference/reports",
        "reference/cli",
        "guide/faq",
        "guide/troubleshooting",
        "reference/contributing",
        "reference/security",
      ]);
      return items.filter((item) =>
        publicPages.has(item.url.replace(/\.html$/, "").replace(/\/$/, "")),
      );
    },
  },
  // Included docs (docs/*.md) carry links relative to the repo, not the
  // site; markdown.config below rewrites them, this silences the checker.
  ignoreDeadLinks: true,
  markdown: {
    config(md) {
      md.renderer.rules.table_open = () =>
        '<div class="doc-table-scroll" role="region" aria-label="Scrollable data table" tabindex="0"><table>';
      md.renderer.rules.table_close = () => "</table></div>";
      const orig = md.renderer.rules.link_open;
      md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
        const tok = tokens[idx];
        const attrs = tok.attrs;
        const ai = tok.attrIndex("href");
        if (attrs && ai >= 0) {
          const href = attrs[ai][1];
          if (!/^(https?:|\/|#|mailto:)/.test(href)) {
            const [rawPath, hash] = href.replace(/^\.\//, "").split("#");
            const suffix = hash ? "#" + hash : "";
            const key = rawPath
              .replace(/^docs\//, "")
              .replace(/\.md$/i, "")
              .toUpperCase();
            const route = DOC_ROUTES[key];
            if (route) {
              // root-relative — VitePress prepends the base itself
              attrs[ai][1] = "/" + route + suffix;
            } else {
              const repoPath = rawPath.startsWith("docs/")
                ? rawPath
                : "docs/" + rawPath;
              attrs[ai][1] = REPO_BLOB + repoPath + suffix;
              tok.attrPush(["target", "_blank"]);
              tok.attrPush(["rel", "noreferrer"]);
            }
          }
        }
        return orig
          ? orig(tokens, idx, options, env, self)
          : self.renderToken(tokens, idx, options);
      };
    },
  },
  head: [
    // Marks the document as "scripting is live", before the body paints.
    // The landing page's reveal-on-scroll animation starts its elements at
    // opacity 0, and only JS ever brought them back — so with scripting off
    // every section below the hero was invisible (plan §2, D4). Gating that
    // starting state on this class makes the animation an enhancement: no
    // script, no class, nothing hidden. Inline and in <head> so there is no
    // flash of the hidden state on the way in.
    ["script", {}, `document.documentElement.classList.add("mj-anim")`],
    ["meta", { name: "theme-color", content: SURFACE.ink900 }],
    [
      "link",
      {
        rel: "icon",
        type: "image/png",
        sizes: "32x32",
        href: BASE + "favicon-32.png",
      },
    ],
    [
      "link",
      {
        rel: "icon",
        type: "image/png",
        sizes: "16x16",
        href: BASE + "favicon-16.png",
      },
    ],
    ["link", { rel: "apple-touch-icon", href: BASE + "apple-touch-icon.png" }],
    // Website typography POC: preload the self-hosted variable Latin
    // faces used by the body, headings and code. Subsets load on demand.
    // Sources, hashes and OFL licenses live in public/fonts/nordic.
    ...["nordic/space-grotesk-latin", "cascadia/cascadia-mono"].map(
      (f) =>
        [
          "link",
          {
            rel: "preload",
            as: "font",
            type: "font/woff2",
            href: `${BASE}fonts/${f}.woff2`,
            crossorigin: "",
          },
        ] as [string, Record<string, string>],
    ),
    // Link previews (Slack, X, LinkedIn, Discord) — without these a
    // shared link renders as a bare URL.
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:site_name", content: "Mjölnir" }],
    [
      "meta",
      { property: "og:title", content: "Mjölnir — Verification Trust Engine" },
    ],
    ["meta", { property: "og:description", content: TAGLINE }],
    ["meta", { property: "og:url", content: SITE_URL }],
    ["meta", { property: "og:image", content: SITE_URL + "social-card.jpg" }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
    [
      "meta",
      { name: "twitter:title", content: "Mjölnir — Verification Trust Engine" },
    ],
    ["meta", { name: "twitter:description", content: TAGLINE }],
    ["meta", { name: "twitter:image", content: SITE_URL + "social-card.jpg" }],
  ],
  themeConfig: {
    nav: [
      {
        text: "Features",
        items: [
          { text: "What it checks", link: "/guide/what-it-checks" },
          { text: "Worthiness score", link: "/guide/scoring" },
          { text: "CI integrity", link: "/guide/ci" },
          { text: "Runtime forensics", link: "/guide/forensics" },
          { text: "AI agents", link: "/guide/agents" },
        ],
      },
      { text: "Docs", link: "/guide/getting-started", activeMatch: "^/guide/" },
      { text: "Rules", link: "/rules/", activeMatch: "^/rules/" },
      {
        text: "Changelog",
        link: "https://github.com/Sergey-Bar/Mjolnir/blob/main/CHANGELOG.md",
      },
    ],
    // One sidebar for every docs section (the landing page opts out via
    // `sidebar: false` in its frontmatter).
    sidebar: {
      "/guide/": SIDEBAR,
      "/reference/": SIDEBAR,
      "/rules/": SIDEBAR,
    },
    socialLinks: [
      { icon: "github", link: "https://github.com/Sergey-Bar/Mjolnir" },
      { icon: "npm", link: "https://www.npmjs.com/package/mjolnir-qa" },
    ],
    search: { provider: "local" },
    // A few Reference pages are mostly `@include`d from ../../docs — send
    // "edit" to the real source there. Pages that opt out entirely
    // (generated rule pages, the FP-audit table) set `editLink: false`.
    //
    // NOTE: VitePress serializes this function and re-evaluates it in the
    // client bundle, so it cannot close over module scope — the map is
    // declared inside the body on purpose.
    editLink: {
      pattern: ({ filePath }: { filePath: string }) => {
        const edit = "https://github.com/Sergey-Bar/Mjolnir/edit/main/";
        const includedFrom: Record<string, string> = {
          "reference/rule-lifecycle.md": "docs/RULE-LIFECYCLE.md",
          "reference/sarif.md": "docs/SARIF-INTEGRATION.md",
          "reference/contributing.md": "CONTRIBUTING.md",
        };
        return edit + (includedFrom[filePath] ?? `site/${filePath}`);
      },
      text: "Edit this page on GitHub",
    },
    footer: {
      message: "Released under the MIT License.",
      copyright:
        'Built by <a href="https://www.linkedin.com/in/sergeybar/" target="_blank" rel="noreferrer">Sergey Bar</a>',
    },
  },
});
