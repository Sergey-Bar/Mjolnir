/**
 * CLI handler coverage for post-0.2 subcommands: fix, create-rule,
 * handover, init, pw-report — plus main() dispatch of each.
 */

import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { main, runFixCommand, runHandoverCommand } from "../../src/cli.js";
let dir: string;
let origCwd: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mjolnir-cli2-"));
  origCwd = process.cwd();
});
afterEach(() => {
  process.chdir(origCwd);
  rmSync(dir, { recursive: true, force: true });
});

function capture() {
  const out: string[] = [];
  const errOut: string[] = [];
  return {
    io: {
      out: (...parts: unknown[]) => out.push(parts.map(String).join(" ")),
      err: (...parts: unknown[]) => errOut.push(parts.map(String).join(" ")),
    },
    text: () => out.join("\n"),
    errText: () => errOut.join("\n"),
  };
}

describe("runFixCommand", () => {
  it("returns usage error on bad args", async () => {
    const cap = capture();
    expect(await runFixCommand(["--nope"], cap.io)).toBe(10);
  });

  it("applies a gate-set CI fix and exits 0", async () => {
    mkdirSync(join(dir, ".github", "workflows"), { recursive: true });
    writeFileSync(
      join(dir, ".github", "workflows", "ci.yml"),
      "jobs:\n  test:\n    steps:\n      - run: npm test | tee test.log\n",
    );
    const cap = capture();
    const code = await runFixCommand([dir], cap.io);
    expect(code).toBe(0);
    expect(cap.text()).toContain("pipefail");
    expect(
      readFileSync(join(dir, ".github", "workflows", "ci.yml"), "utf8"),
    ).toContain("set -o pipefail");
  });

  it("dry-run reports without writing", async () => {
    mkdirSync(join(dir, ".github", "workflows"), { recursive: true });
    const file = join(dir, ".github", "workflows", "ci.yml");
    writeFileSync(
      file,
      "jobs:\n  test:\n    steps:\n      - run: npm test | tee test.log\n",
    );
    const cap = capture();
    const code = await runFixCommand([dir, "--dry-run"], cap.io);
    expect(code).toBe(0);
    expect(cap.text()).toContain("planned");
    expect(readFileSync(file, "utf8")).not.toContain("set -o pipefail");
  });
});

describe("runHandoverCommand", () => {
  it("returns usage error on bad args", async () => {
    const cap = capture();
    expect(await runHandoverCommand(["--bogus"], cap.io)).toBe(10);
  });

  it("renders the handover map", async () => {
    writeFileSync(
      join(dir, "a.test.ts"),
      "it('x', () => { expect(1).toBe(1); });\n",
    );
    const cap = capture();
    expect(await runHandoverCommand([dir], cap.io)).toBe(0);
    expect(cap.text()).toContain("WELCOME TO THE TEST SUITE");
  });
});

describe("main dispatch of the folded commands", () => {
  it("routes fix, and a retired verb is a usage error rather than a fallback", async () => {
    process.chdir(dir);
    expect(await main(["fix", "--nope"])).toBe(10);
    // The verbs these arms replaced are gone, so typing one is a usage error
    // rather than a silent scan of the current directory. That is the whole
    // point of a REPLACE: one name per command, and a retired name says so
    // rather than doing something plausible and different.
    for (const retired of [
      ["create-rule"],
      ["handover"],
      ["init"],
      ["pw-report"],
      ["rules"],
      ["why"],
      ["triage"],
      ["verify"],
    ]) {
      expect(
        await main(retired),
        `${retired.join(" ")} should be a usage error`,
      ).toBe(10);
    }
    // And the arms that replaced them are still routed.
    expect(await main(["explain", "--plan", "--bogus"])).toBe(10);
    expect(await main(["explain", "--playwright"])).toBe(10);
  });
});
