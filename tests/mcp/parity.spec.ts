/**
 * MCP ⇄ CLI parity — v7 surface.
 *
 * The four advertised tools are the four public actions: scan, verify, explain
 * and handoff. The transport adds SHAPE, never MEANING: a tool result must
 * equal the CLI derivation it mirrors, and a hostile argument must fail as a
 * structured INVALID_PARAMS, never as a crash or a fabricated clean run.
 */

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { handleToolCall, MCP_ERRORS, MCP_TOOLS } from "../../src/mcp/server.js";
import { parseArgs, runScan } from "../../src/cli.js";
import { renderHandoff } from "../../src/commands/handoff.js";
import { ENGINE_VERSION as CLI_VERSION } from "../../src/engine/version.js";

const createdDirs: string[] = [];
function tmpRepo(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), `mjolnir-mcp-v7-${prefix}-`));
  createdDirs.push(d);
  return d;
}
afterEach(() => {
  while (createdDirs.length > 0) {
    const d = createdDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

describe("v7 MCP catalog", () => {
  it("advertises exactly the four public actions", () => {
    expect(MCP_TOOLS.map((t) => t.name)).toEqual([
      "scan",
      "verify",
      "explain",
      "handoff",
    ]);
  });

  it("requires the one input each action cannot infer", () => {
    const required: Record<string, string[]> = {
      scan: ["path"],
      verify: ["path"],
      explain: ["ruleId"],
      handoff: ["scanResult"],
    };
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.required, tool.name).toEqual(required[tool.name]);
    }
  });
});

describe("handoff parity", () => {
  it("returns the same artifact the CLI renderer produces", async () => {
    const dir = tmpRepo("handoff");
    writeFileSync(
      join(dir, "test_app.py"),
      "from playwright.sync_api import expect\n\ndef test_a():\n    pass\n",
    );
    const args = parseArgs([dir]);
    if (!args) throw new Error("parseArgs failed");
    const scan = await runScan(
      { ...args, target: dir, maxDurationMs: 30_000, noProgress: true },
      {},
    );
    const res = await handleToolCall({
      id: 1,
      name: "handoff",
      args: { scanResult: scan },
    });
    expect(res.error).toBeUndefined();
    expect(res.result).toEqual({
      artifact: renderHandoff(scan, {}, CLI_VERSION),
    });
  });
});

describe("hostile parameter matrix", () => {
  const cases: Array<{ tool: string; args: Record<string, unknown> }> = [
    { tool: "scan", args: {} },
    { tool: "scan", args: { path: "" } },
    { tool: "verify", args: {} },
    { tool: "explain", args: {} },
    { tool: "handoff", args: {} },
    { tool: "handoff", args: { scanResult: "not an object" } },
  ];
  for (const c of cases) {
    it(`${c.tool} rejects ${JSON.stringify(c.args)} with INVALID_PARAMS`, async () => {
      const res = await handleToolCall({ id: 1, name: c.tool, args: c.args });
      expect(res.error?.code).toBe(MCP_ERRORS.INVALID_PARAMS);
    });
  }
});
