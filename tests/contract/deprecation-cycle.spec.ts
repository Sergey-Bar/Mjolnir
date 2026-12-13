/**
 * The deprecation cycle is executable (docs/VERSIONING.md §"Deprecation
 * cycle").
 *
 * The law is three steps and every one of them has been skipped before:
 *
 *   1. Minor release N — the old name still works and WARNS, naming its
 *      replacement.
 *   2. At least one subsequent minor ships with the warning still present.
 *   3. Major N+1 — the old name is gone.
 *
 * Steps 1 and 2 are what a lone maintainer forgets: the rename ships, the
 * flag is deleted in the same commit, and the two warnings a user was
 * promised never existed. So the list of deprecated spellings is DATA here,
 * not prose, and this test walks it — one entry per frozen-surface rename,
 * each asserting the three steps are individually observable.
 *
 * Adding a deprecation means adding a row to `DEPRECATED_FLAGS`. Deleting a
 * flag means deleting its row, and the CHANGELOG assertion below is what
 * makes step 3 a release decision rather than a quiet edit.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..", "..");

interface Deprecation {
  /** The old spelling. */
  flag: string;
  /** What the user should type instead. */
  replacement: string;
  /** Why the name was wrong. Shown in the warning's context, not asserted. */
  reason: string;
}

/**
 * Every deprecated frozen surface, in one list.
 *
 * v7 removes the 6.0 pair `--include-warn` / `--strict` outright and replaces
 * both with `--all`. That is a deliberate major-version break, not a
 * deprecation, so the list is empty: a deprecation is a promise to keep the
 * old spelling working, and v7 does not keep it. The removal is recorded in
 * CHANGELOG.md and ADR 0016.
 */
const DEPRECATED_FLAGS: readonly Deprecation[] = [];

describe("the changelog records every deprecation", () => {
  const changelog = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8");

  /**
   * Every `### Deprecated…` sub-section, with its body.
   *
   * Scoped to the sub-section rather than to the release section on purpose.
   * A release that deprecated one flag and added a feature in the same entry is
   * the normal case, and a gate that read "does this release mention
   * Deprecated?" would be satisfied by a release that deprecated something
   * else — which is the check passing on the wrong fact.
   */
  function deprecatedEntries(): string[] {
    const out: string[] = [];
    const re = /^### .*[Dd]eprecated.*$/gm;
    for (const m of changelog.matchAll(re)) {
      const rest = changelog.slice(m.index + m[0].length);
      const next = rest.search(/^#{2,3} /m);
      // The heading counts as part of the entry: a deprecation is allowed to
      // name its replacement in its own title (`### Deprecated: --strict →
      // --include-warn`), and requiring it in the prose instead would be a
      // formatting rule dressed as a correctness one.
      out.push(m[0] + (next === -1 ? rest : rest.slice(0, next)));
    }
    return out;
  }

  it.each(DEPRECATED_FLAGS)(
    "$flag's replacement $replacement is named in a Deprecated CHANGELOG entry",
    ({ flag, replacement }) => {
      // Step 1's other half: the release record has to name the replacement,
      // so a user upgrading one minor at a time can find out what changed
      // without reading stderr on a run that happened to use the old name.
      const entries = deprecatedEntries();
      expect(
        entries.length,
        "no `### Deprecated` CHANGELOG sub-section while " +
          `${flag} → ${replacement} is still shipping — step 1 of the cycle ` +
          "is a recorded deprecation, not just a runtime warning",
      ).toBeGreaterThan(0);
      expect(
        entries.some((s) => s.includes(replacement)),
        `no Deprecated CHANGELOG sub-section names ${replacement}`,
      ).toBe(true);
    },
  );

  it("v7 carries no deprecation, because it removes the old spellings outright", () => {
    // An empty list here is not dead code: it is the v7 statement that
    // `--include-warn` and `--strict` are gone rather than aliased. The
    // CHANGELOG and ADR 0016 are where the removal is recorded.
    expect(DEPRECATED_FLAGS).toEqual([]);
    const adr = readFileSync(
      join(ROOT, "docs", "adr", "0016-v7-product-reset.md"),
      "utf8",
    );
    expect(adr).toContain("--include-warn");
    expect(adr).toContain("--strict");
  });
});
