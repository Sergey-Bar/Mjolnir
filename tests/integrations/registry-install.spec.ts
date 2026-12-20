/**
 * Real npm-registry install smoke test (Test Hardening Plan — closes the
 * gap `package-smoke.spec.ts` explicitly leaves open).
 *
 * package-smoke.spec.ts packs the tarball and symlinks this repo's own
 * node_modules into place to avoid a network dependency in the default
 * suite. That's fast and fine for every-PR coverage, but it is NOT the
 * same thing as `npm install mjolnir-qa` — it can't catch a genuinely
 * broken transitive dependency resolution, a dependency that's
 * unpublishable, or a registry-specific packaging issue, because the
 * symlinked node_modules is this dev environment's already-working
 * install, not a fresh resolution from the registry.
 *
 * This test does the real thing: packs the tarball, `npm install`s it
 * into a genuinely empty temp directory with NO pre-existing
 * node_modules, letting npm resolve `dependencies` from the registry
 * over the network, then runs the installed binary.
 *
 * Deliberately NOT in the default `npm test` run (network + slower) —
 * wire it into a release/nightly CI job instead, same as corpus audit.
 */

import { execFileSync, execSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseNpmPackJson } from "../helpers/npm-pack-json.js";

const ROOT = resolve(import.meta.dirname, "..", "..");
const RUN = process.env["RUN_REGISTRY_INSTALL_TEST"] === "1";
const REGISTRY_VERSION = process.env["REGISTRY_INSTALL_VERSION"];

let workDir: string;
let installDir: string;
// The actual JS entry file (run via `node <entry>`), not the OS-specific
// shim npm generates in .bin/ — that shim needs .cmd on Windows and a
// #!/usr/bin/env node shebang + exec bit on POSIX, neither of which
// execFileSync invokes portably without shell:true. Running the real
// entry file directly is what the shim itself does under the hood, and
// is what package-smoke.spec.ts already does for the same reason.
let entryPath: string;

beforeAll(() => {
  if (!RUN) return;
  let installTarget: string;
  if (!REGISTRY_VERSION) {
    let tarball = process.env["REGISTRY_INSTALL_TARBALL"];
    if (tarball) {
      tarball = resolve(ROOT, tarball);
      if (!existsSync(tarball))
        throw new Error(`Tarball does not exist: ${tarball}`);
      installTarget = tarball;
    } else {
      execSync("npm run build", { cwd: ROOT, stdio: "pipe" });
      workDir = mkdtempSync(join(tmpdir(), "mjolnir-registry-pack-"));
      const packOut = execSync(
        `npm pack --pack-destination "${workDir}" --json`,
        {
          cwd: ROOT,
        },
      ).toString();
      const packResult = parseNpmPackJson(packOut);
      if (!packResult) {
        throw new Error(
          `npm pack --json produced no entry with a filename. Raw output:\n${packOut}`,
        );
      }
      installTarget = join(workDir, packResult.filename);
    }
  } else {
    installTarget = `mjolnir-qa@${REGISTRY_VERSION}`;
  }

  installDir = mkdtempSync(join(tmpdir(), "mjolnir-registry-install-"));
  mkdirSync(join(installDir, "node_modules"), { recursive: true });

  // The real thing: let npm resolve `dependencies` from the registry
  // into a directory that never had this repo's node_modules in it.
  execSync(`npm install "${installTarget}"`, {
    cwd: installDir,
    stdio: "pipe",
  });

  const installedPkgDir = join(installDir, "node_modules", "mjolnir-qa");
  const installedPkgJson = JSON.parse(
    readFileSync(join(installedPkgDir, "package.json"), "utf8"),
  ) as { version?: string; bin?: string | Record<string, string | undefined> };
  if (REGISTRY_VERSION) {
    expect(installedPkgJson.version).toBe(REGISTRY_VERSION);
  }
  const binField = installedPkgJson.bin;
  const binRel =
    typeof binField === "string" ? binField : (binField?.["mjolnir"] ?? "");
  entryPath = join(installedPkgDir, binRel);
}, 120_000);

afterAll(() => {
  // beforeAll can fail before workDir/installDir are assigned (e.g. a
  // pack parse failure) — cleanup must not cascade into a second error
  // that buries the real one.
  if (workDir) rmSync(workDir, { recursive: true, force: true });
  if (installDir) rmSync(installDir, { recursive: true, force: true });
});

describe.runIf(RUN)(
  "real clean install from the exact registry version or release tarball",
  () => {
    it("resolves a real bin entry file from the installed package", () => {
      expect(existsSync(entryPath)).toBe(true);
    });

    it("the installed binary runs against a real fixture repo", () => {
      const fixtureDir = mkdtempSync(
        join(tmpdir(), "mjolnir-registry-fixture-"),
      );
      try {
        mkdirSync(join(fixtureDir, "e2e"), { recursive: true });
        execFileSync("node", [
          "-e",
          `require("fs").mkdirSync(${JSON.stringify(join(fixtureDir, "e2e"))}, {recursive:true});` +
            `require("fs").writeFileSync(${JSON.stringify(
              join(fixtureDir, "e2e", "checkout.spec.ts"),
            )}, "it.only('x', () => { expect(true).toBe(true); });")`,
        ]);

        let out = "";
        try {
          out = execFileSync("node", [entryPath, fixtureDir]).toString();
        } catch (err) {
          // Findings present → non-zero exit by contract; that's success
          // here, not a crash.
          const stdout = (err as { stdout?: Uint8Array }).stdout;
          out = stdout ? stdout.toString() : "";
        }
        // The default surface is the first-run report. A fixture with only
        // advisory findings renders the clean-gate headline; a gate-set
        // finding renders the Trust Report hero. Accept both real surfaces
        // and require the verdict-derived next action, so the check still
        // fails loudly if the reporter or the install stops producing a scan.
        expect(out).toMatch(
          /No gate-set finding on this surface|verification step/,
        );
        expect(out).toMatch(/^Next:/m);
        expect(out).toMatch(/mjolnir --all/);
      } finally {
        rmSync(fixtureDir, { recursive: true, force: true });
      }
    });
  },
);

if (!RUN) {
  // vitest requires at least one assertion path to exist per file when
  // the suite is otherwise entirely skipped, so this stays visible in
  // reporters instead of silently vanishing.
  describe("real npm-registry install", () => {
    it.skip("set RUN_REGISTRY_INSTALL_TEST=1 to run (network + slow, not in default npm test)", () => {});
  });
}
