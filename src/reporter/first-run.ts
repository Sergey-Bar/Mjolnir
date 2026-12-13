/**
 * The v7 first-run surface.
 *
 * One command answers one question: which verification steps in this repository
 * cannot fail? The answer is a count and a short list, each item naming the
 * file, the measured false-positive rate and the command that fixes or explains
 * it. There is no logo, no gauge and no score by default.
 *
 * The score is not deleted. `--score`, `--format trust-report` and the release
 * trend still render it; it is simply not the first thing a new user sees.
 */

import type { Finding, ScanResult } from "../types.js";
import type { GateLevel } from "../claim-evidence.js";
import { gateEntry } from "../rules/gate-set.js";
import { getRule } from "../rules/index.js";
import { palette, shouldColorize } from "./theme.js";

export interface FirstRunOptions {
  gate?: GateLevel;
  width?: number;
  ascii?: boolean;
  isTTY?: boolean;
  /** `--all`: list every finding, not only the top three. */
  all?: boolean;
}

/** Findings that may block, in the order they are shown. */
/**
 * The findings the headline counts: gate-set findings, regardless of the
 * configured exit gate. The GATE LEVEL decides whether the process exits 1,
 * not whether the product shows the reader what it found — a local advisory
 * run that hid the gate findings would be the 6.x score-first surface again.
 */
export function gateFindings(result: ScanResult): Finding[] {
  return result.findings.filter(
    (f) =>
      f.gateEligible === true ||
      (f.gateEligible === undefined &&
        f.severity === "error" &&
        f.evidenceLevel !== "E0"),
  );
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

function measuredCell(f: Finding): string {
  const rate = f.measuredFp ?? f.measuredFpRate;
  const n = f.sampleSize ?? f.measuredFpN;
  if (rate === undefined || n === undefined) {
    return "measured FP unknown (no classified verdicts)";
  }
  const pct = (rate * 100).toFixed(1).replace(/\.0$/, "");
  return `measured FP ${pct}% (n=${n})`;
}

function fixCommand(f: Finding): string {
  // The CI rules v7 can repair in place; everything else is explained first.
  if (
    f.ruleId === "QA-CI-001" ||
    f.ruleId === "QA-CI-002" ||
    f.ruleId === "QA-CI-009"
  ) {
    return `mjolnir fix ${f.file}`;
  }
  return `mjolnir explain ${f.ruleId}`;
}

/**
 * Render the first-run report. Deterministic: no clock, no path outside the
 * result, no colour when the caller is not a TTY.
 */
export function renderFirstRun(
  result: ScanResult,
  options: FirstRunOptions = {},
): string {
  const p = palette(shouldColorize(options.isTTY === true));
  const gateList = gateFindings(result);
  const shown = options.all === true ? gateList : gateList.slice(0, 3);
  const lines: string[] = [];

  const headline =
    gateList.length === 0
      ? "No gate-set finding on this surface"
      : `${gateList.length} verification ${plural(gateList.length, "step", "steps")} in this repo cannot fail`;
  lines.push(p.accent(headline));
  lines.push("");

  if (gateList.length === 0) {
    lines.push(
      "  The analyzed surface is clean against the gate set. Advisory findings",
    );
    lines.push(
      "  may still exist; they are reported by `mjolnir --all` and never block.",
    );
    lines.push("");
  }

  shown.forEach((f, index) => {
    const rule = getRule(f.ruleId);
    const entry = gateEntry(f.ruleId);
    lines.push(`  ${index + 1}. ${f.file}:${f.line}  ${f.ruleId}`);
    lines.push(`     ${rule?.title ?? f.message}`);
    lines.push(`     ${f.message}`);
    lines.push(
      `     ${measuredCell(f)}${entry?.quadComplete === true ? "" : "  (quad incomplete)"}`,
    );
    lines.push(`     Fix: ${fixCommand(f)}`);
    lines.push("");
  });

  if (gateList.length > shown.length) {
    lines.push(
      p.dim(
        `  … ${gateList.length - shown.length} more gate finding(s) with --all`,
      ),
    );
    lines.push("");
  }

  lines.push("Next:");
  if (gateList.length > 0) {
    lines.push(`  Fix the first one:   ${fixCommand(gateList[0] as Finding)}`);
  }
  if (!result.partial) {
    lines.push("  Add the PR gate:     mjolnir ci install");
  }
  const total = result.findings.length;
  if (total > 0) {
    lines.push(
      `  See all ${total} finding${total === 1 ? "" : "s"}:   mjolnir --all`,
    );
  } else {
    lines.push("  See every rule:      mjolnir --all");
  }
  lines.push("");

  if (result.partial) {
    lines.push(
      p.dim(
        "  This scan is partial. No clean claim is made about the surface it did not reach.",
      ),
    );
    lines.push("");
  }

  return lines.join("\n");
}
