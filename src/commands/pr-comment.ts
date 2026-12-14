/**
 * the `--format pr-comment` render — Sprint 6 Task 25 (Master-Stabilization-Plan.md).
 *
 * Renders a Markdown PR comment body from a scan result, scoped to only
 * what a baseline diff says is new (built on Task 24), or to the
 * `--scope changed` finding set when no baseline exists. Findings must
 * arrive where the work happens — a PR thread — not just a terminal
 * nobody re-runs.
 *
 * Pure function over ScanResult (+ optional BaselineDiff) — no I/O, no
 * GitHub API calls. The actual posting is the CI workflow's job
 * (.github/workflows/mjolnir.yml), which pipes this render into
 * `actions/github-script`'s issue-comment API — keeping this command
 * testable without a real PR and honoring the zero-network constraint
 * for the CLI itself.
 */

import type { Finding, ScanResult } from "../types.js";
import { isGateRule } from "../rules/gate-set.js";
import { deriveEvidenceLevel } from "../types.js";
import { sanitizeData } from "../reporter/theme.js";
import {
  mdCodeSpan,
  renderUnifiedReport as _renderUnifiedReport,
  type UnifiedReportOptions,
} from "../reporter/pr-report-shared.js";

/**
 * Idempotency marker — used by the CI workflow to find and update
 * the existing comment rather than spawning a new one on every push.
 */
export const PR_COMMENT_MARKER = "<!-- mjolnir-report:v2 -->";

/**
 * Escape markdown-significant characters (markdown spec).
 * Kept exported for downstream consumer compatibility.
 */
export function escapeMarkdown(s: string): string {
  return sanitizeData(s).replace(/([\\`*_{}[\]()#+!|<>])/g, "\\$1");
}

/** True when a fix recommendation reads as code rather than prose —
 * those render as a code span, the rest stay italic. */
export function looksLikeCode(s: string): boolean {
  return /[(;={]|await |expect\(/.test(s);
}

/** Evidence tag per finding — Evidence > Assumption in the fabric: a
 * measured false-positive rate is shown right on the line when present. */
export function evidenceTag(f: Finding): string {
  const level =
    f.evidenceLevel ?? deriveEvidenceLevel(f.findingType, f.confidence);
  const kind =
    level === "E2"
      ? "deterministic"
      : level === "E1"
        ? "heuristic"
        : "observation";
  let tag = `${level} · ${kind}`;
  if (f.measuredFpRate !== undefined) {
    tag += ` · measured FP ${Math.round(f.measuredFpRate * 100)}%`;
    if (f.measuredFpN !== undefined) tag += ` · n=${f.measuredFpN}`;
  }
  return tag;
}

/** Build a single finding line with icon, ruleId, location, and message. */
export function findingLine(f: Finding): string {
  const icon =
    f.severity === "error" ? "🔴" : f.severity === "warning" ? "🟡" : "🔵";
  const fixBody = looksLikeCode(f.fix)
    ? mdCodeSpan(f.fix)
    : `_${escapeMarkdown(f.fix)}_`;
  return `${icon} **${escapeMarkdown(f.ruleId)}** ${mdCodeSpan(`${f.file}:${f.line}`)} — ${escapeMarkdown(f.message)} ${escapeMarkdown(`[${evidenceTag(f)}]`)}\n  Fix: ${fixBody}`;
}

/**
 * Render the full comment body (plan M5 redesign, now unified with
 * trust report). Idempotent by design — the leading HTML comment
 * marker lets the posting workflow find and update its own prior
 * comment instead of spawning a new one on every push.
 */
/** The PR's promise in one sentence: what this change adds, and what it removes. */
export function prDeltaHeadline(
  result: ScanResult,
  diff: UnifiedReportOptions["diff"],
): string {
  const gateOf = (f: { ruleId: string; gateEligible?: boolean }): boolean =>
    f.gateEligible !== undefined ? f.gateEligible : isGateRule(f.ruleId);
  const added = diff
    ? diff.newFindings.filter(gateOf).length
    : result.findings.filter(gateOf).length;
  const removed = diff ? diff.resolvedFindings.filter(gateOf).length : 0;
  const adds =
    added === 0
      ? "**This PR adds no verification step that cannot fail.**"
      : `**This PR adds ${added} verification step${added === 1 ? "" : "s"} that cannot fail${removed > 0 ? ` and removes ${removed}` : ""}.**`;
  return adds;
}

export function renderPrComment(
  result: ScanResult,
  options: UnifiedReportOptions = {},
): string {
  const body = _renderUnifiedReport(result, {
    ...(options.diff ? { diff: options.diff } : {}),
    ...(options.repoUrl ? { repoUrl: options.repoUrl } : {}),
    ...(options.version ? { version: options.version } : {}),
    ...(options.commit !== undefined ? { commit: options.commit } : {}),
  });
  return body.replace(
    PR_COMMENT_MARKER,
    `${PR_COMMENT_MARKER}\n\n${prDeltaHeadline(result, options.diff)}`,
  );
}
