/**
 * v7 help surface.
 *
 * The root page is a command list a person can read in one screen: six verbs,
 * one finding list, one next action. The 6.x grouped catalogue, the 29-verb
 * graveyard and the per-flag wall are gone from the root page; `scan --help` is
 * the single flag reference, and `mjolnir internal <verb>` is how a maintainer
 * reaches the rest.
 */

export interface HelpEntry {
  /** Canonical verb as typed (`mjolnir <verb>`). */
  verb: string;
  /** One-line description. */
  summary: string;
  /** Full usage line including arguments. */
  usage: string;
  /** Copy-pasteable examples. */
  examples: string[];
  /** Where to go next. */
  next?: string;
}

/** The public verbs, in the order a new user meets them. */
export const HELP_ENTRIES: HelpEntry[] = [
  {
    verb: "scan",
    summary: "find verification that cannot fail (the default command)",
    usage:
      "mjolnir [path] [--all] [--json] [--gate error|warning|advisory|none]",
    examples: ["mjolnir", "mjolnir --demo", "mjolnir --scope changed --json"],
    next: "mjolnir ci install",
  },
  {
    verb: "ci install",
    summary: "add the PR gate: blocks only NEW gate findings on changed lines",
    usage: "mjolnir ci install [--gate ci|error|warning|advisory|none]",
    examples: ["mjolnir ci install", "mjolnir ci install --gate ci"],
    next: "mjolnir ci verify",
  },
  {
    verb: "fix",
    summary: "apply a safe fix and re-scan to prove it landed",
    usage: "mjolnir fix <file> [--dry-run]",
    examples: ["mjolnir fix .github/workflows/ci.yml", "mjolnir fix --dry-run"],
  },
  {
    verb: "explain",
    summary: "why a rule fires, its measured FP rate, and the fix",
    usage: "mjolnir explain <RULE-ID>",
    examples: ["mjolnir explain QA-CI-009"],
  },
  {
    verb: "handoff",
    summary: "a deterministic remediation artifact for an agent",
    usage: "mjolnir handoff <mjolnir.json>",
    examples: ["mjolnir --json > mjolnir.json && mjolnir handoff mjolnir.json"],
  },
  {
    verb: "mcp",
    summary:
      "read-only MCP server over stdio (scan / verify / explain / handoff)",
    usage: "mjolnir mcp",
    examples: ["mjolnir mcp"],
  },
  {
    verb: "internal",
    summary: "maintainer commands, hidden from the public surface",
    usage: "mjolnir internal <verb> [args]",
    examples: [
      "mjolnir internal doctor",
      "mjolnir internal share --out trust.html",
    ],
  },
];

/** The scan flags, documented once — `mjolnir scan --help` is the reference. */
export const HELP_FLAGS: Array<{ flag: string; summary: string }> = [
  { flag: "--all", summary: "run every rule and show every finding" },
  { flag: "--demo", summary: "scan the bundled examples/demo-repo" },
  {
    flag: "--gate <level>",
    summary:
      "error | warning | advisory | none (default: advisory locally, error in CI)",
  },
  {
    flag: "--scope <mode>",
    summary: "changed (CI default) | all (local default)",
  },
  { flag: "--ci", summary: "force CI defaults: changed scope + blocking gate" },
  { flag: "--json", summary: "machine-readable report (contract v2)" },
  { flag: "--score", summary: "print only the numeric score (or `unknown`)" },
  {
    flag: "--format <fmt>",
    summary:
      "sarif | codequality | mermaid | html | trust-report | pr-comment | github-summary (--format html, --format trust-report, --format pr-comment, --format github-summary)",
  },
  { flag: "--base <ref>", summary: "base ref for --scope changed" },
  { flag: "--verbose", summary: "show every finding, not the top three" },
  { flag: "--max-duration <sec>", summary: "analysis time budget" },
  { flag: "--width <cols>", summary: "override terminal width" },
  { flag: "--staged", summary: "scan only git staged files" },
  { flag: "--suppressions", summary: "path to the suppression file" },
  {
    flag: "--suppression-gate",
    summary: "gate on expired or unowned suppressions",
  },
  { flag: "--policy", summary: "path to a maturity policy file" },
  { flag: "--debug", summary: "print swallowed rule crashes" },
];

export const EXIT_CODE_TABLE: Array<[string, string]> = [
  ["0", "clean — no gate-set findings (advisory locally)"],
  ["1", "gate-set findings at the configured gate"],
  ["2", "partial — the scan ran but was truncated, or input was unreadable"],
  ["10", "usage — bad flags or arguments"],
  ["20", "crash — internal error; rerun with --debug"],
];

function findEntry(verb: string): HelpEntry | undefined {
  return HELP_ENTRIES.find((e) => e.verb === verb);
}

export function hasVerbHelp(verb: string): boolean {
  return findEntry(verb) !== undefined;
}

function wrapWords(text: string, width: number): string[] {
  if (text.length <= width) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (current.length === 0) {
      current = word;
      continue;
    }
    if (current.length + 1 + word.length <= width) {
      current += ` ${word}`;
      continue;
    }
    lines.push(current);
    current = word;
  }
  if (current.length > 0) lines.push(current);
  return lines.length > 0 ? lines : [text];
}

function row(
  lines: string[],
  label: string,
  summary: string,
  width: number,
  labelWidth: number,
): void {
  const indent = "  ";
  const summaryIndent = `${indent}${" ".repeat(labelWidth)}  `;
  const summaryWidth = Math.max(16, width - summaryIndent.length);
  const wrapped = wrapWords(summary, summaryWidth);
  lines.push(`${indent}${label.padEnd(labelWidth)}  ${wrapped[0] ?? ""}`);
  for (const line of wrapped.slice(1)) lines.push(`${summaryIndent}${line}`);
}

const DEFAULT_HELP_WIDTH = 88;
const DOCS_URL = "https://github.com/Sergey-Bar/Mjolnir#readme";

export interface RootHelpOptions {
  width?: number;
}

function normalizeHelpWidth(width: number | undefined): number {
  if (width === undefined || !Number.isFinite(width)) return DEFAULT_HELP_WIDTH;
  return Math.max(48, Math.floor(width));
}

export function renderRootHelp(
  schemaVersion = 1,
  options: RootHelpOptions = {},
): string {
  const width = normalizeHelpWidth(options.width);
  const lines: string[] = [];
  lines.push("🔨 mjölnir — find verification that cannot fail");
  lines.push("");
  lines.push("Usage: mjolnir [path] [options] · mjolnir <verb> [args]");
  lines.push("");
  lines.push("  mjolnir                     scan this repo; local runs advise");
  lines.push("  mjolnir --demo              scan the bundled demo repository");
  lines.push("  mjolnir ci install          add the PR gate for new findings");
  lines.push(
    "  mjolnir fix <file>          apply a safe fix and re-scan to prove it",
  );
  lines.push(
    "  mjolnir explain <RULE-ID>   why a rule fires, measured FP, fix",
  );
  lines.push("  mjolnir handoff <report>    remediation artifact for an agent");
  lines.push("  mjolnir mcp                 read-only MCP server over stdio");
  lines.push(
    "  mjolnir internal <verb>     maintainer commands (hidden from this page)",
  );
  lines.push("");
  lines.push("Options (full reference: mjolnir scan --help)");
  row(lines, "--all", "run every rule and show every finding", width, 20);
  row(lines, "--gate <level>", "error | warning | advisory | none", width, 20);
  row(
    lines,
    "--scope <mode>",
    "changed (CI default) | all (local default)",
    width,
    20,
  );
  row(lines, "--json", "machine-readable report (contract v2)", width, 20);
  row(lines, "--score", "print only the numeric score", width, 20);
  row(lines, "-h, --help", "show this help", width, 20);
  row(lines, "-v, --version", "print the installed version", width, 20);
  lines.push("");
  lines.push(
    "Exit codes: 0 clean · 1 gate findings · 2 partial · 10 usage · 20 internal",
  );
  lines.push(
    `Docs: ${DOCS_URL}   (JSON schemaVersion ${schemaVersion}, additive)`,
  );
  return lines.join("\n");
}

export function renderVerbHelp(
  verb: string,
  options: { width?: number } = {},
): string {
  if (verb === "scan" || verb === "help") return renderRootHelp(1, options);
  if (verb === "ci") {
    return [
      "ci — the checks a pipeline runs",
      "",
      "Usage:",
      "  mjolnir ci install [--gate ci|error|warning|advisory|none]",
      "  mjolnir ci verify",
      "  mjolnir ci adapters",
      "  mjolnir ci integrity",
      "  mjolnir ci release-trust",
      "  mjolnir ci release-trend",
      "",
    ].join("\n");
  }
  const e = findEntry(verb);
  if (!e) {
    return [
      `  No detailed help for "${verb}".`,
      "",
      "  $ mjolnir --help",
      "",
    ].join("\n");
  }
  const lines: string[] = [];
  lines.push(`  ${e.verb} — ${e.summary}`);
  lines.push("");
  lines.push("  Usage:");
  lines.push(`    ${e.usage}`);
  lines.push("");
  lines.push("  Examples:");
  for (const ex of e.examples) lines.push(`    $ ${ex}`);
  if (e.next) {
    lines.push("");
    lines.push("  Next step:");
    lines.push(`    $ ${e.next}`);
  }
  lines.push("");
  return lines.join("\n");
}
