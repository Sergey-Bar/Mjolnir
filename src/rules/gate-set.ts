/**
 * The v7 gate set — the ONLY source of truth for which findings may block a
 * build.
 *
 * ADR 0016 replaces the 6.x "only core may gate" rule (D-2) with a predicate
 * over measured evidence:
 *
 *   evidence E2  +  confidence high  +  measured FP point estimate <= 10%
 *   + n >= 10  +  not declared quarantine  +  fixture quad complete
 *
 * `core` remains a statistical claim tier. It is no longer a precondition for
 * gating, because the core tier is earned by a Wilson-interval ceiling that
 * needs n >= 35 clean samples, while a rule can be trusted to gate on a
 * narrower, measured question: "is this finding wrong more than one time in
 * ten?" The two questions are deliberately separate.
 *
 * This module is the pure predicate and the disposition vocabulary. The
 * generated file beside it (`gate-set.generated.ts`) is the committed result of
 * applying the predicate to the live registry; `scripts/generate-gate-set.ts`
 * writes both artifacts and `--check` fails on drift.
 */

import type { Confidence, EvidenceLevel } from "../types.js";
import { deriveEvidenceLevel } from "../types.js";
import type { QADoctorRule } from "./rule.js";
import {
  GATE_SET,
  type GateDisposition,
  type GateSetEntry,
} from "./gate-set.generated.js";

/** A rule must defend this point estimate to gate. */
export const GATE_FP_CEILING = 0.1;

/** A rule must have at least this many classified TP/FP verdicts to gate. */
export const GATE_MIN_SAMPLES = 10;

/** Above this observed FP rate a rule is a retirement candidate, not advice. */
export const RETIRE_CANDIDATE_FP_FLOOR = 0.5;

/** The four dispositions every active rule receives. */
export type { GateDisposition, GateSetEntry };

/** The inputs the predicate reads, separated so it can be unit-tested purely. */
export interface GateCandidate {
  confidence: Confidence;
  tier: "core" | "extended" | "quarantine";
  evidenceLevel: EvidenceLevel;
  detectorRevision: number;
}

/** The measurement shape the predicate reads. */
export interface GateMeasurement {
  fpRate: number;
  n: number;
  detectorRevision: number;
}

export function evidenceLevelFor(rule: QADoctorRule): EvidenceLevel {
  return (
    rule.evidenceLevel ?? deriveEvidenceLevel(rule.findingType, rule.confidence)
  );
}

/**
 * The gate predicate, in one place.
 *
 * A rule is eligible to gate only when every clause holds. The order is
 * deliberate: the cheapest and most decisive facts first, and the fixture quad
 * last because it is the only clause that requires reading the tree.
 */
export function isGateEligible(
  candidate: GateCandidate,
  measurement: GateMeasurement | undefined,
  quadComplete: boolean,
): boolean {
  if (measurement === undefined) return false;
  if (measurement.n < GATE_MIN_SAMPLES) return false;
  if (measurement.fpRate > GATE_FP_CEILING) return false;
  if (measurement.detectorRevision !== candidate.detectorRevision) return false;
  if (candidate.tier === "quarantine") return false;
  if (candidate.confidence !== "high") return false;
  if (candidate.evidenceLevel !== "E2") return false;
  return quadComplete;
}

/**
 * Classify one rule. The reason is the sentence a reviewer reads in
 * `docs/GATE-SET.md`; it must name the fact that decided the disposition, not a
 * restatement of the disposition's name.
 */
export function classifyRule(
  candidate: GateCandidate,
  measurement: GateMeasurement | undefined,
  quadComplete: boolean,
): { disposition: GateDisposition; reason: string } {
  if (measurement === undefined) {
    return {
      disposition: "experimental",
      reason: "no classified TP/FP verdicts at n >= 10",
    };
  }
  if (measurement.detectorRevision !== candidate.detectorRevision) {
    return {
      disposition: "experimental",
      reason: `measurement is stale (detector rev ${measurement.detectorRevision}, rule declares ${candidate.detectorRevision})`,
    };
  }
  if (measurement.n < GATE_MIN_SAMPLES) {
    return {
      disposition: "experimental",
      reason: `only ${measurement.n} classified verdicts; gate needs ${GATE_MIN_SAMPLES}`,
    };
  }
  if (measurement.fpRate > RETIRE_CANDIDATE_FP_FLOOR) {
    return {
      disposition: "retire-candidate",
      reason: `observed FP ${(measurement.fpRate * 100).toFixed(1)}% exceeds the 50% retirement floor`,
    };
  }
  if (candidate.tier === "quarantine") {
    return {
      disposition: "experimental",
      reason: "declared quarantine; the tier holds it out of default scans",
    };
  }
  if (measurement.fpRate > GATE_FP_CEILING) {
    return {
      disposition: "advisory",
      reason: `observed FP ${(measurement.fpRate * 100).toFixed(1)}% exceeds the 10% gate ceiling`,
    };
  }
  if (candidate.confidence !== "high") {
    return {
      disposition: "advisory",
      reason: `confidence is ${candidate.confidence}; gate requires high`,
    };
  }
  if (candidate.evidenceLevel !== "E2") {
    return {
      disposition: "advisory",
      reason: `evidence is ${candidate.evidenceLevel}; gate requires E2`,
    };
  }
  if (!quadComplete) {
    return {
      disposition: "advisory",
      reason:
        "fixture quad incomplete (MUST-FIRE / MUST-NOT-FIRE / RECALL / PRECISION)",
    };
  }
  return {
    disposition: "gate",
    reason: `E2/high with measured FP ${(measurement.fpRate * 100).toFixed(1)}% at n=${measurement.n}; quad complete`,
  };
}

/**
 * Whether a rule belongs in the DEFAULT scan surface.
 *
 * Default = every gate rule plus every advisory rule whose evidence is E2 and
 * whose measured FP is at most 30%. Experimental and retire-candidate rules run
 * only under `--all`. The 30% ceiling is the 6.x extended tier's noise floor;
 * v7 keeps it as the "show but do not gate" boundary.
 */
export function isDefaultScanDisposition(
  entry: GateSetEntry | undefined,
): boolean {
  if (entry === undefined) return false;
  if (entry.disposition === "gate") return true;
  if (entry.disposition !== "advisory") return false;
  return (
    entry.fpRate !== null && entry.fpRate <= 0.3 && entry.evidenceLevel === "E2"
  );
}

export function gateEntry(ruleId: string): GateSetEntry | undefined {
  return GATE_SET[ruleId];
}

export function isGateRule(ruleId: string): boolean {
  return GATE_SET[ruleId]?.disposition === "gate";
}

export function isDefaultScanRule(ruleId: string): boolean {
  return isDefaultScanDisposition(GATE_SET[ruleId]);
}

/** Every rule that must run in a default scan, in registry order. */
export function defaultScanRuleIds(): string[] {
  return Object.keys(GATE_SET).filter((id) => isDefaultScanRule(id));
}

export function gateRuleIds(): string[] {
  return Object.keys(GATE_SET).filter((id) => isGateRule(id));
}
