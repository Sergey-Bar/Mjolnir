/**
 * The gate predicate and the committed gate set.
 *
 * ADR 0017 makes two promises that are cheap to check and expensive to get
 * wrong: a rule may block only when all six clauses hold, and every committed
 * gate rule still satisfies them. The first half is a pure unit test; the
 * second is the drift guarantee behind `gate-set:check`.
 */

import { describe, expect, it } from "vitest";

import {
  classifyRule,
  defaultScanRuleIds,
  gateEntry,
  gateRuleIds,
  isDefaultScanDisposition,
  isDefaultScanRule,
  isGateRule,
  evidenceLevelFor,
  GATE_FP_CEILING,
  GATE_MIN_SAMPLES,
  isGateEligible,
  type GateCandidate,
} from "../../src/rules/gate-set.js";
import {
  GATE_RULE_IDS,
  GATE_SET,
  GATE_SET_VERSION,
  DEFAULT_SCAN_RULE_IDS,
  isGateRule as generatedIsGateRule,
  isDefaultScanRule as generatedIsDefaultScanRule,
} from "../../src/rules/gate-set.generated.js";
import { RULES } from "../../src/rules/index.js";
import { isCiEnvironment, resolveGateLevel } from "../../src/cli-handlers.js";
import { MEASURED_FP } from "../../src/rules/measured-fp.generated.js";
import { effectiveTier } from "../../src/rules/measurement.js";
import { quadFor } from "../../src/v6/fixture-quad-probe.js";

const ELIGIBLE: GateCandidate = {
  confidence: "high",
  tier: "extended",
  evidenceLevel: "E2",
  detectorRevision: 1,
};
const MEASURED = { fpRate: 0.05, n: 20, detectorRevision: 1 };

describe("isGateEligible", () => {
  it("accepts an E2/high rule at 5% FP, n=20, with a complete quad", () => {
    expect(isGateEligible(ELIGIBLE, MEASURED, true)).toBe(true);
  });

  it("rejects a rule above the 10% ceiling", () => {
    expect(isGateEligible(ELIGIBLE, { ...MEASURED, fpRate: 0.11 }, true)).toBe(
      false,
    );
    expect(
      isGateEligible(ELIGIBLE, { ...MEASURED, fpRate: GATE_FP_CEILING }, true),
    ).toBe(true);
  });

  it("rejects too small a sample", () => {
    expect(
      isGateEligible(ELIGIBLE, { ...MEASURED, n: GATE_MIN_SAMPLES - 1 }, true),
    ).toBe(false);
    expect(
      isGateEligible(ELIGIBLE, { ...MEASURED, n: GATE_MIN_SAMPLES }, true),
    ).toBe(true);
  });

  it("rejects stale measurements", () => {
    expect(
      isGateEligible(ELIGIBLE, { ...MEASURED, detectorRevision: 2 }, true),
    ).toBe(false);
  });

  it("rejects quarantine, low confidence, E1 and an incomplete quad", () => {
    expect(
      isGateEligible({ ...ELIGIBLE, tier: "quarantine" }, MEASURED, true),
    ).toBe(false);
    expect(
      isGateEligible({ ...ELIGIBLE, confidence: "medium" }, MEASURED, true),
    ).toBe(false);
    expect(
      isGateEligible({ ...ELIGIBLE, evidenceLevel: "E1" }, MEASURED, true),
    ).toBe(false);
    expect(isGateEligible(ELIGIBLE, MEASURED, false)).toBe(false);
  });

  it("rejects an unmeasured rule", () => {
    expect(isGateEligible(ELIGIBLE, undefined, true)).toBe(false);
  });
});

describe("classifyRule", () => {
  it("names the deciding fact for every disposition", () => {
    expect(classifyRule(ELIGIBLE, undefined, true).disposition).toBe(
      "experimental",
    );
    expect(
      classifyRule(ELIGIBLE, { ...MEASURED, fpRate: 0.6 }, true).disposition,
    ).toBe("retire-candidate");
    expect(
      classifyRule(ELIGIBLE, { ...MEASURED, fpRate: 0.2 }, true).disposition,
    ).toBe("advisory");
    expect(classifyRule(ELIGIBLE, MEASURED, true).disposition).toBe("gate");
  });
});

describe("the committed gate set", () => {
  it("is drift-checked at a known predicate version", () => {
    expect(GATE_SET_VERSION).toBe("7.0.0-1");
  });

  it("stays inside the 12–20 rule target", () => {
    expect(GATE_RULE_IDS.length).toBeGreaterThanOrEqual(12);
    expect(GATE_RULE_IDS.length).toBeLessThanOrEqual(20);
  });

  it("every gate rule still satisfies every clause", () => {
    for (const id of GATE_RULE_IDS) {
      const rule = RULES.find((r) => r.id === id);
      expect(rule, id).toBeDefined();
      if (!rule) continue;
      const measurement = MEASURED_FP[id];
      expect(measurement, id).toBeDefined();
      if (!measurement) continue;
      const candidate: GateCandidate = {
        confidence: rule.confidence,
        tier: effectiveTier(rule),
        evidenceLevel: evidenceLevelFor(rule),
        detectorRevision: rule.detectorRevision ?? 1,
      };
      expect(
        isGateEligible(
          candidate,
          measurement,
          quadFor(id, process.cwd()).complete,
        ),
        id,
      ).toBe(true);
      expect(GATE_SET[id]?.disposition, id).toBe("gate");
    }
  });

  it("the default scan is the gate plus E2 advisory at <=30% FP", () => {
    for (const id of DEFAULT_SCAN_RULE_IDS) {
      const entry = GATE_SET[id];
      expect(entry, id).toBeDefined();
      if (!entry) continue;
      expect(["gate", "advisory"], id).toContain(entry.disposition);
      if (entry.disposition === "advisory") {
        expect(entry.evidenceLevel).toBe("E2");
        expect(entry.fpRate).not.toBeNull();
        expect(entry.fpRate as number).toBeLessThanOrEqual(0.3);
      }
    }
    for (const id of GATE_RULE_IDS) {
      expect(DEFAULT_SCAN_RULE_IDS).toContain(id);
    }
  });

  it("never includes an experimental or retire-candidate rule by default", () => {
    for (const [id, entry] of Object.entries(GATE_SET)) {
      if (
        entry.disposition === "experimental" ||
        entry.disposition === "retire-candidate"
      ) {
        expect(DEFAULT_SCAN_RULE_IDS, id).not.toContain(id);
      }
    }
  });
});

describe("v7 gate defaults", () => {
  it("is advisory locally and blocking in CI", () => {
    expect(resolveGateLevel(undefined, {}, false)).toBe("advisory");
    expect(resolveGateLevel(undefined, {}, true)).toBe("error");
    expect(isCiEnvironment({ CI: "true" })).toBe(true);
    expect(isCiEnvironment({ GITHUB_ACTIONS: "true" })).toBe(true);
    expect(isCiEnvironment({})).toBe(false);
  });

  it("an explicit gate or config wins over the environment default", () => {
    expect(resolveGateLevel("warning", {}, true)).toBe("warning");
    expect(resolveGateLevel("none", {}, true)).toBe("advisory");
    expect(resolveGateLevel(undefined, { gate: "warning" }, true)).toBe(
      "warning",
    );
  });
});

describe("membership helpers", () => {
  it("agree with the generated constants", () => {
    expect(gateRuleIds().sort()).toEqual([...GATE_RULE_IDS].sort());
    expect(defaultScanRuleIds().sort()).toEqual(
      [...DEFAULT_SCAN_RULE_IDS].sort(),
    );
    for (const id of GATE_RULE_IDS) {
      expect(isGateRule(id), id).toBe(true);
      expect(gateEntry(id)?.disposition, id).toBe("gate");
      expect(isDefaultScanRule(id), id).toBe(true);
      expect(generatedIsGateRule(id), id).toBe(true);
      expect(generatedIsDefaultScanRule(id), id).toBe(true);
    }
    expect(generatedIsGateRule("QA-TEST-001")).toBe(false);
    expect(generatedIsDefaultScanRule("QA-TEST-001")).toBe(false);
    expect(isGateRule("QA-TEST-001")).toBe(false);
    expect(gateEntry("QA-TEST-001")).toBeDefined();
  });

  it("default-scan membership is the gate plus E2 advisory at <=30% FP", () => {
    for (const [id, entry] of Object.entries(GATE_SET)) {
      const expected =
        entry.disposition === "gate" ||
        (entry.disposition === "advisory" &&
          entry.evidenceLevel === "E2" &&
          entry.fpRate !== null &&
          entry.fpRate <= 0.3);
      expect(isDefaultScanDisposition(entry), id).toBe(expected);
    }
  });
});

describe("classifyRule names every deciding fact", () => {
  const base: GateCandidate = {
    confidence: "high",
    tier: "extended",
    evidenceLevel: "E2",
    detectorRevision: 1,
  };
  it("covers stale, small, retire, quarantine and quad branches", () => {
    expect(
      classifyRule(base, { ...MEASURED, detectorRevision: 2 }, true).reason,
    ).toContain("stale");
    expect(classifyRule(base, { ...MEASURED, n: 4 }, true).reason).toContain(
      "gate needs 10",
    );
    expect(
      classifyRule(base, { ...MEASURED, fpRate: 0.51 }, true).disposition,
    ).toBe("retire-candidate");
    expect(
      classifyRule({ ...base, tier: "quarantine" }, MEASURED, true).disposition,
    ).toBe("experimental");
    expect(classifyRule(base, MEASURED, false).reason).toContain(
      "fixture quad incomplete",
    );
  });
});
