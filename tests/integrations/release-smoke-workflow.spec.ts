import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(
    import.meta.dirname,
    "..",
    "..",
    ".github",
    "workflows",
    "release-smoke.yml",
  ),
  "utf8",
);

describe("release smoke workflow", () => {
  it("installs an exact published version instead of the checkout tarball", () => {
    expect(source).toContain("REGISTRY_INSTALL_VERSION");
    expect(source).toContain("inputs.version");
    expect(source).not.toContain("REGISTRY_INSTALL_TARBALL");
  });

  it("keeps the three supported operating systems", () => {
    expect(source).toContain("ubuntu-latest");
    expect(source).toContain("windows-latest");
    expect(source).toContain("macos-latest");
  });

  it("defaults to publishedStable, never the unpublished working version", () => {
    expect(source).toContain(`require('./package.json').publishedStable`);
    expect(source).not.toContain(`require('./package.json').version`);
  });

  it("separately verifies the Node 22.18 runtime floor with production deps only", () => {
    expect(source).toContain('"22.18.0"');
    expect(source).toContain("runtime-floor-install");
    expect(source).toContain("--omit=dev");
    expect(source).toContain("--version");
  });
});
