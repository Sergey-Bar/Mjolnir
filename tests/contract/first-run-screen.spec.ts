/**
 * 6.0's exit gate: `npx mjolnir-qa@6.0.0` on `examples/demo-repo` prints the
 * verdict, the GATE count and the gate command — on one screen.
 *
 * This is the promise the whole release is named for, and it is the one thing
 * a user meets before deciding whether the tool is worth another minute. So it
 * is asserted against the REAL command over the REAL fixture rather than a
 * renderer called directly with a hand-built result: a renderer test proves the
 * renderer formats what it is given, and this promise is about what the command
 * gives it.
 *
 * "One screen" is a real bound, not a figure of speech. A first run that needs
 * scrolling has already lost the reader who has not committed to it yet, and
 * the number is checked so a future block added to the report fails here
 * instead of being noticed by a user.
 *
 * The demo repo is committed and the budget is unbounded, so the bytes under
 * test are a function of the fixture and not of how loaded the machine is.
 */

import { describe, expect, it } from "vitest";

import { runScanCommand } from "../../src/cli-handlers.js";

const DEMO = "examples/demo-repo";

/** A 24-row terminal is the narrowest height worth calling a screen. */
const SCREEN_ROWS = 24;

async function firstRun(): Promise<{ out: string; err: string; code: number }> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runScanCommand(
    [DEMO, "--max-duration", "600", "--width", "100"],
    {
      out: (...parts: unknown[]) => void out.push(parts.join(" ")),
      err: (...parts: unknown[]) => void err.push(parts.join(" ")),
    },
  );
  return { out: out.join("\n"), err: err.join("\n"), code };
}

describe("the v7 first run answers three questions on one screen", () => {
  it("prints the count, the measured FP and the gate command", async () => {
    const { out } = await firstRun();

    expect(out).toMatch(/\d+ verification steps? in this repo cannot fail/);
    expect(out).toContain("measured FP");
    expect(out).toContain("mjolnir ci install");
  });

  it("fits one screen", async () => {
    const { out } = await firstRun();
    const lines = out.split("\n").filter((l) => l.trim().length > 0);
    expect(
      lines.length,
      `the default report is ${lines.length} non-blank lines, which does not ` +
        `fit ${SCREEN_ROWS} rows — a first run that scrolls has lost the ` +
        "reader who has not committed yet",
    ).toBeLessThanOrEqual(SCREEN_ROWS);
  });

  it("reads gate findings and next commands, not tiers or ladders", async () => {
    const { out } = await firstRun();
    for (const pattern of [
      /\bquarantine\b/i,
      /\bextended tier\b/i,
      /\bcore tier\b/i,
      /\bE[0-2]\b/,
      /\bL[0-5]\b/,
    ]) {
      expect(
        out,
        `the default report still shows ${pattern}; it belongs in --json or ` +
          "`mjolnir explain`",
      ).not.toMatch(pattern);
    }
  });

  it("says what to do next with a real command", async () => {
    const { out } = await firstRun();
    expect(out).toMatch(/mjolnir (fix|ci install|--all)/);
  });

  it("exits with the frozen contract's code for what it found", async () => {
    const { code } = await firstRun();
    expect([0, 1, 2]).toContain(code);
  });
});
