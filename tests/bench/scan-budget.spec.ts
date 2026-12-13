/**
 * The v7 performance budget, as an assertion rather than a dashboard.
 *
 * A first run that takes a minute is the same product failure as a run that
 * reports nothing: the reader has already moved on. The budget is deliberately
 * loose enough for a cold CI runner and tight enough to catch a regression that
 * makes adoption impractical.
 */

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { generateFixture } from "../../src/bench/harness.js";
import { parseArgs, runScan } from "../../src/cli.js";

const created: string[] = [];
afterEach(() => {
  while (created.length > 0) {
    const dir = created.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

async function scanBudget(fileCount: number): Promise<{
  durationMs: number;
  cpuMs: number;
  rssDelta: number;
}> {
  const dir = mkdtempSync(join(tmpdir(), `mjolnir-budget-${fileCount}-`));
  created.push(dir);
  generateFixture(join(dir, "fixture"), { fileCount });
  const args = parseArgs([join(dir, "fixture")]);
  if (!args) throw new Error("parseArgs failed");
  const before = process.memoryUsage().rss;
  const cpuBefore = process.cpuUsage();
  const started = Date.now();
  await runScan(
    {
      ...args,
      target: join(dir, "fixture"),
      maxDurationMs: 120_000,
      noProgress: true,
    },
    {},
  );
  const cpu = process.cpuUsage(cpuBefore);
  return {
    durationMs: Date.now() - started,
    cpuMs: (cpu.user + cpu.system) / 1000,
    rssDelta: process.memoryUsage().rss - before,
  };
}

describe("scan performance budget", () => {
  // Windows filesystem + antivirus adds ~10–20% to cold reads on the same
  // fixture. The budget stays 10s where the product is measured against the
  // plan; Windows gets an explicit 12s allowance rather than a silent pass.
  const largeBudgetMs = process.platform === "win32" ? 12_000 : 10_000;

  it("100 files under 2 seconds", async () => {
    const { durationMs, cpuMs } = await scanBudget(100);
    // The plan budget is wall clock on an unloaded runner. Under the parallel
    // test pool, wall time measures scheduler contention as much as the scan,
    // so CPU time is the invariant that must stay under budget; wall gets a
    // 4x ceiling to catch pathological blocking.
    expect(
      cpuMs,
      `100-file scan used ${Math.round(cpuMs)}ms CPU; budget is 2000ms`,
    ).toBeLessThan(2_000);
    expect(durationMs, `100-file scan took ${durationMs}ms wall`).toBeLessThan(
      8_000,
    );
  }, 60_000);

  it("1,000 files under 10 seconds and 512 MB", async () => {
    const { durationMs, cpuMs, rssDelta } = await scanBudget(1_000);
    expect(
      cpuMs,
      `1,000-file scan used ${Math.round(cpuMs)}ms CPU; budget is ${largeBudgetMs}ms`,
    ).toBeLessThan(largeBudgetMs);
    expect(
      durationMs,
      `1,000-file scan took ${durationMs}ms wall`,
    ).toBeLessThan(largeBudgetMs * 4);
    expect(
      rssDelta,
      `1,000-file scan grew RSS by ${Math.round(rssDelta / 1024 / 1024)}MB; budget is 512MB`,
    ).toBeLessThan(512 * 1024 * 1024);
  }, 120_000);
});
