/**
 * `npm run action:smoke` — the Action's offline contract.
 *
 * A composite action is easy to ship broken: an input the CLI never reads, an
 * output expression with a hyphen, a step that uploads a file no step wrote.
 * This smoke test parses `action.yml`, checks the v7 surface, then runs the
 * exact demo command the scan step runs and recomputes the verdict the way the
 * action does. It needs no GitHub token and no network.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { parse as parseYaml } from "yaml";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const action = parseYaml(readFileSync(join(ROOT, "action.yml"), "utf8")) as {
  runs?: { using?: string; steps?: Array<{ name?: string }> };
  inputs?: Record<string, { default?: string }>;
  outputs?: Record<string, { value?: string }>;
};

const violations: string[] = [];
const requiredInputs = [
  "path",
  "gate",
  "scope",
  "comment",
  "annotations",
  "sarif",
  "version",
  "baseline",
];
for (const input of requiredInputs) {
  if (!action.inputs?.[input]) violations.push(`missing input ${input}`);
}
if (action.inputs?.scope?.default !== "changed")
  violations.push("scope must default to changed");
if (action.inputs?.gate?.default !== "ci")
  violations.push("gate must default to ci");
if (action.inputs?.comment?.default !== "true")
  violations.push("comment must default to true");
if (action.inputs?.annotations?.default !== "true")
  violations.push("annotations must default to true");
if (action.inputs?.sarif?.default !== "false")
  violations.push("sarif must default to false");
if (action.inputs?.baseline?.default !== "true")
  violations.push("baseline must default to true");

for (const output of ["verdict", "gate_findings", "comment_url"]) {
  if (!action.outputs?.[output]) violations.push(`missing output ${output}`);
}
for (const [name, output] of Object.entries(action.outputs ?? {})) {
  if (name.includes("-"))
    violations.push(`output ${name} uses a hyphen (parses as subtraction)`);
  if (!output.value?.includes("steps."))
    violations.push(`output ${name} is not bound to a step`);
}

if (action.runs?.using !== "composite")
  violations.push("runs.using must be composite");
if (
  !(action.runs?.steps ?? []).some((step) =>
    /fail closed/i.test(step.name ?? ""),
  )
) {
  violations.push("no fail-closed step");
}

let exitCode = 0;
let findings = 0;
let verdict = "inconclusive";
let durationMs: number;
const started = Date.now();
try {
  const raw = execFileSync(
    process.execPath,
    [
      "dist/cli.mjs",
      "--demo",
      "--json",
      "--scope",
      "all",
      "--gate",
      "error",
      "--no-progress",
    ],
    { cwd: ROOT, encoding: "utf8", timeout: 120_000 },
  );
  durationMs = Date.now() - started;
  const report = JSON.parse(raw) as {
    partial?: boolean;
    findings?: Array<{ gateEligible?: boolean }>;
  };
  findings = (report.findings ?? []).filter(
    (finding) => finding.gateEligible === true,
  ).length;
  verdict =
    report.partial === true
      ? "inconclusive"
      : findings > 0
        ? "blocked"
        : "clean";
} catch (error) {
  const failure = error as { status?: number; stdout?: string };
  durationMs = Date.now() - started;
  exitCode = failure.status ?? 1;
  const raw = failure.stdout ?? "";
  try {
    const report = JSON.parse(raw) as {
      partial?: boolean;
      findings?: Array<{ gateEligible?: boolean }>;
    };
    findings = (report.findings ?? []).filter(
      (finding) => finding.gateEligible === true,
    ).length;
    verdict =
      report.partial === true
        ? "inconclusive"
        : findings > 0
          ? "blocked"
          : "clean";
  } catch {
    violations.push("the scan produced no parseable JSON report");
  }
}

if (exitCode !== 1)
  violations.push(`demo gate exit was ${exitCode}, expected 1`);
if (verdict !== "blocked")
  violations.push(`demo verdict was ${verdict}, expected blocked`);
if (findings < 1) violations.push("demo produced no gate findings");
if (durationMs > 120_000)
  violations.push(`demo scan took ${durationMs}ms, over the 2-minute budget`);

console.log(
  JSON.stringify(
    {
      status: violations.length === 0 ? "PASS" : "FAIL",
      verdict,
      gateFindings: findings,
      durationMs,
      violations,
    },
    null,
    2,
  ),
);
process.exit(violations.length === 0 ? 0 : 1);
