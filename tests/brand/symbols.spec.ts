/**
 * The brand symbol vocabulary is pure data, but it is also the geometry every
 * surface draws. These assertions pin the three properties the module promises:
 * the fill is the scorer's weight, every mark survives monochrome, and the
 * runtime boundary is a real gap.
 */

import { describe, expect, it } from "vitest";

import {
  EVIDENCE_MARKS,
  RUNTIME_BOUNDARY,
  TRUST_RUNGS,
  evidenceMarkSvg,
  trustLadderSvg,
} from "../../src/brand/symbols.js";

describe("evidence marks", () => {
  it("is E0/E1/E2 in ascending fill and every mark has a monochrome fallback", () => {
    expect(EVIDENCE_MARKS.map((m) => m.level)).toEqual(["E0", "E1", "E2"]);
    expect(EVIDENCE_MARKS.map((m) => m.fill)).toEqual([0, 0.5, 1]);
    for (const mark of EVIDENCE_MARKS) {
      expect(mark.glyph).toBeTruthy();
      expect(mark.ascii).toBeTruthy();
      expect(mark.color).toMatch(/^#/);
      expect(mark.meaning).toBeTruthy();
    }
  });

  it("draws all three SVG states", () => {
    const marks = Object.fromEntries(
      EVIDENCE_MARKS.map((mark) => [mark.level, mark]),
    );
    const e0 = marks["E0"];
    const e1 = marks["E1"];
    const e2 = marks["E2"];
    expect(e0).toBeDefined();
    expect(e1).toBeDefined();
    expect(e2).toBeDefined();
    if (!e0 || !e1 || !e2) return;
    expect(evidenceMarkSvg(e0, 10, 10, 6)).toMatch(/<circle/);
    expect(evidenceMarkSvg(e1, 10, 10, 6)).toContain("<path");
    expect(evidenceMarkSvg(e2, 10, 10, 6, { stroke: 1 })).toContain("fill=");
  });
});

describe("trust ladder", () => {
  it("has a rung per level and breaks at the runtime boundary", () => {
    expect(TRUST_RUNGS.length).toBeGreaterThan(1);
    expect(RUNTIME_BOUNDARY).toBeGreaterThan(0);
    expect(RUNTIME_BOUNDARY).toBeLessThan(TRUST_RUNGS.length);
  });

  it("returns one tick per rung and one extra gap at the boundary", () => {
    const tight = trustLadderSvg(0, 100, { gap: 0 });
    const gapped = trustLadderSvg(0, 100);
    expect(tight.tickXs).toHaveLength(TRUST_RUNGS.length);
    expect(gapped.tickXs).toHaveLength(TRUST_RUNGS.length);
    expect(gapped.width).toBeGreaterThan(tight.width);
    expect(gapped.svg).toContain("<rect");
  });
});
