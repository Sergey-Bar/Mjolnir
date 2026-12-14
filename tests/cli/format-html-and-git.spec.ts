import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isInsideGitWorkTree, runScanCommand } from "../../src/cli-handlers.js";

const out = { out: () => {}, err: () => {} };

describe("git work-tree detection", () => {
  it("recognises the repository and rejects a temp directory", () => {
    expect(isInsideGitWorkTree(process.cwd())).toBe(true);
    const dir = mkdtempSync(join(tmpdir(), "mjolnir-not-git-"));
    try {
      expect(isInsideGitWorkTree(join(dir, "nested"))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("scan --format html", () => {
  it("writes one self-contained report and says where", async () => {
    const work = mkdtempSync(join(tmpdir(), "mjolnir-html-"));
    const target = join(work, "repo");
    mkdirSync(target, { recursive: true });
    const file = join(process.cwd(), "mjolnir-trust-report.html");
    try {
      const code = await runScanCommand(
        [target, "--format", "html", "--no-progress"],
        out,
      );
      expect(code).toBe(0);
      expect(existsSync(file)).toBe(true);
      const html = readFileSync(file, "utf8");
      expect(html.toLowerCase()).toContain("<html");
      expect(html).not.toContain("http://");
    } finally {
      if (existsSync(file)) unlinkSync(file);
      rmSync(work, { recursive: true, force: true });
    }
  });
});
