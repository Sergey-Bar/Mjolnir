/**
 * `npm run gate:precision` — the gate set's own release gate.
 *
 * The gate predicate (ADR 0017) says a rule may block only when it is E2/high,
 * measured at <=10% FP with n >= 10, outside quarantine, and carries a complete
 * fixture quad. This script is the executable version of that sentence plus two
 * things a point estimate cannot say:
 *
 *  - the Wilson upper bound may not REGRESS between releases. A rule can stay
 *    under 10% and still get less certain; that is not a pass.
 *  - every gate rule must have an independent holdout fixture pair
 *    (`tests/fixtures/<id>/must-fire` + `must-not-fire`), so its precision is
 *    not measured on the same rows used to tune its detector.
 *
 * `--update-baseline` is the ONLY way to move the Wilson baseline, and it must
 * be a reviewed commit that shows the interval improving or the rule being
 * added. Everything else fails closed.
 */

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  GATE_FP_CEILING,
  GATE_MIN_SAMPLES,
  isGateEligible,
  evidenceLevelFor,
  type GateCandidate,
} from "../src/rules/gate-set.js";
import {
  GATE_RULE_IDS,
  GATE_SET,
  GATE_SET_VERSION,
  DEFAULT_SCAN_RULE_IDS,
} from "../src/rules/gate-set.generated.js";
import { MEASURED_FP } from "../src/rules/measured-fp.generated.js";
import { RULES } from "../src/rules/index.js";
import { effectiveTier } from "../src/rules/measurement.js";
import { quadFor } from "../src/v6/fixture-quad-probe.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BASELINE = join(ROOT, "docs", "gate-precision-baseline.json");
const UPDATE = process.argv.includes("--update-baseline");
const JSON_OUT = process.argv.includes("--json");

export interface BaselineEntry {
  fpRate: number;
  n: number;
  ciHigh: number;
  detectorRevision: number;
}
export interface Baseline {
  schemaVersion: 1;
  gateSetVersion: string;
  entries: Record<string, BaselineEntry>;
}

export interface GatePrecisionRow {
  ruleId: string;
  fpRate: number;
  n: number;
  ciLow: number;
  ciHigh: number;
  detectorRevision: number;
  quadComplete: boolean;
  holdoutComplete: boolean;
  disposition: string;
}

export interface GatePrecisionResult {
  status: "PASS" | "FAIL";
  gateSetVersion: string;
  gateRules: number;
  defaultScanRules: number;
  rows: GatePrecisionRow[];
  violations: string[];
}

function hasFiles(dir: string): boolean {
  if (!existsSync(dir)) return false;
  try {
    return readdirSync(dir, { withFileTypes: true }).some((entry) =>
      entry.isDirectory() ? hasFiles(join(dir, entry.name)) : true,
    );
  } catch {
    return false;
  }
}

export function holdoutComplete(ruleId: string, root = ROOT): boolean {
  const base = join(root, "tests", "fixtures", ruleId);
  return (
    hasFiles(join(base, "must-fire")) && hasFiles(join(base, "must-not-fire"))
  );
}

export function evaluateGatePrecision(
  root = ROOT,
  baseline?: Baseline,
): GatePrecisionResult {
  const violations: string[] = [];
  const rows: GatePrecisionRow[] = [];
  const byId = new Map(RULES.map((rule) => [rule.id, rule]));

  if (GATE_RULE_IDS.length < 12 || GATE_RULE_IDS.length > 20) {
    violations.push(
      `gate set size ${GATE_RULE_IDS.length} is outside the 12–20 target`,
    );
  }

  for (const id of GATE_RULE_IDS) {
    const rule = byId.get(id);
    const entry = GATE_SET[id];
    const measurement = MEASURED_FP[id];
    if (!rule || !entry || !measurement) {
      violations.push(`${id}: missing rule, gate entry or measurement`);
      continue;
    }
    const candidate: GateCandidate = {
      confidence: rule.confidence,
      tier: effectiveTier(rule),
      evidenceLevel: evidenceLevelFor(rule),
      detectorRevision: rule.detectorRevision ?? 1,
    };
    const quad = quadFor(id, root);
    const holdout = holdoutComplete(id, root);
    const row: GatePrecisionRow = {
      ruleId: id,
      fpRate: measurement.fpRate,
      n: measurement.n,
      ciLow: measurement.ciLow,
      ciHigh: measurement.ciHigh,
      detectorRevision: measurement.detectorRevision,
      quadComplete: quad.complete,
      holdoutComplete: holdout,
      disposition: entry.disposition,
    };
    rows.push(row);

    if (entry.disposition !== "gate") {
      violations.push(`${id}: disposition is ${entry.disposition}, not gate`);
    }
    if (measurement.fpRate > GATE_FP_CEILING) {
      violations.push(
        `${id}: measured FP ${(measurement.fpRate * 100).toFixed(1)}% exceeds ${GATE_FP_CEILING * 100}%`,
      );
    }
    if (measurement.n < GATE_MIN_SAMPLES) {
      violations.push(
        `${id}: n=${measurement.n} is below the ${GATE_MIN_SAMPLES} gate floor`,
      );
    }
    if (!isGateEligible(candidate, measurement, quad.complete)) {
      violations.push(`${id}: no longer satisfies the gate predicate`);
    }
    if (!holdout) {
      violations.push(
        `${id}: no independent holdout pair at tests/fixtures/${id}/{must-fire,must-not-fire}`,
      );
    }

    if (baseline) {
      const pinned = baseline.entries[id];
      if (!pinned) {
        violations.push(`${id}: no Wilson baseline; run --update-baseline`);
      } else if (measurement.ciHigh > pinned.ciHigh + 5e-4) {
        violations.push(
          `${id}: Wilson upper bound regressed ${(pinned.ciHigh * 100).toFixed(1)}% → ${(measurement.ciHigh * 100).toFixed(1)}%`,
        );
      }
    }
  }

  return {
    status: violations.length === 0 ? "PASS" : "FAIL",
    gateSetVersion: GATE_SET_VERSION,
    gateRules: GATE_RULE_IDS.length,
    defaultScanRules: DEFAULT_SCAN_RULE_IDS.length,
    rows,
    violations,
  };
}

function currentBaseline(result: GatePrecisionResult): Baseline {
  return {
    schemaVersion: 1,
    gateSetVersion: result.gateSetVersion,
    entries: Object.fromEntries(
      result.rows.map((row) => [
        row.ruleId,
        {
          fpRate: row.fpRate,
          n: row.n,
          ciHigh: row.ciHigh,
          detectorRevision: row.detectorRevision,
        },
      ]),
    ),
  };
}

const baseline: Baseline | undefined = existsSync(BASELINE)
  ? (JSON.parse(readFileSync(BASELINE, "utf8")) as Baseline)
  : undefined;

if (UPDATE) {
  const result = evaluateGatePrecision(ROOT, undefined);
  writeFileSync(
    BASELINE,
    `${JSON.stringify(currentBaseline(result), null, 2)}\n`,
    "utf8",
  );
  console.log(
    JSON.stringify(
      {
        status: "BASELINE_WRITTEN",
        path: "docs/gate-precision-baseline.json",
        gateRules: result.gateRules,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

const result = evaluateGatePrecision(ROOT, baseline);
if (JSON_OUT) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log(
    `gate:precision ${result.status} — ${result.gateRules} gate rules, ${result.defaultScanRules} default-scan rules`,
  );
  for (const row of result.rows) {
    console.log(
      `  ${row.ruleId.padEnd(12)} FP ${(row.fpRate * 100).toFixed(1).padStart(4)}%  n=${String(row.n).padEnd(4)} Wilson[${row.ciLow.toFixed(3)}, ${row.ciHigh.toFixed(3)}]  quad=${row.quadComplete ? "yes" : "no"} holdout=${row.holdoutComplete ? "yes" : "no"}`,
    );
  }
  for (const violation of result.violations) console.error(`  ✗ ${violation}`);
}
process.exit(result.status === "PASS" ? 0 : 1);
