#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { join, resolve } from "node:path";
import { parse } from "yaml";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const failures = [];

const localRequired = [
  "npm run build",
  "npm run typecheck",
  "npm run lint",
  "npm run check-version",
  "npm run test:property",
  "npm run test:fuzz",
  "npm run coverage:ratchet",
  "npm run audit:ci",
  "npm run brand:doctor",
  "npm run brand:doctor:selftest",
  "npm run brand:fonts:check",
  "npm run doctor",
  "npm run ci-local:parity",
];

const prePushRequired = [
  "npm run typecheck",
  "npm run lint",
  "npm run ci-local:parity",
];

const prePushForbidden = ["--no-verify", "git push"];

const remoteRequired = [
  "npm ci",
  "npm run build",
  "npm run typecheck",
  "npm run lint",
  "npm run check-version",
  "npm run brand:doctor",
  "npm run brand:doctor:selftest",
  "npm run brand:fonts:check",
  "npm run audit:ci",
  "npm run test:coverage:ci",
  "npm run coverage:ratchet",
  "npm run test:property",
  "npm run doctor",
];

/**
 * What `certify` has to run.
 *
 * The coverage run, not the bare suite. `npm run test` is a subset of
 * `npm run test:coverage` — the same vitest invocation with an instrumenter
 * attached — so requiring coverage is the stronger claim, and the plan asks for
 * coverage on the pre-push path precisely because a gate that cannot see
 * uncovered lines cannot tell a shrinking floor from a shrinking test.
 */
const certifyRequired = [
  "npm run check-version",
  "npm run test:coverage",
  "npx vitest run tests/contract/",
];
const certifyCiRequired = [
  "npm run check-version",
  "npm run test:coverage:ci",
  "npx vitest run tests/contract/",
];
const buildTestCanonical = [
  ["npm ci"],
  ["npm run typecheck"],
  ["npm run lint"],
  ["npm run brand:doctor"],
  ["npm run brand:doctor:selftest"],
  ["npm run brand:fonts:check"],
  ["npm run audit:ci", "npm audit --audit-level=moderate"],
  ["npm test", "npm run test:coverage:ci"],
  ["npm run coverage:ratchet"],
];

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stripExpression(value) {
  const trimmed = String(value).trim();
  return trimmed.startsWith("${{") && trimmed.endsWith("}}")
    ? trimmed.slice(3, -2).trim()
    : trimmed;
}

function conditionIsActive(value) {
  if (value === undefined || value === null || value === true) return true;
  if (value === false) return false;
  if (typeof value !== "string") return false;
  const normalized = stripExpression(value).trim().toLowerCase();
  return (
    ["", "true", "success()", "always()"].includes(normalized) ||
    normalized.includes("matrix.")
  );
}

function isContinueOnError(value) {
  if (value === undefined || value === null || value === false) return false;
  const normalized = stripExpression(value).trim().toLowerCase();
  if (String(value).trim().startsWith("${{")) return true;
  return normalized !== "false";
}

function stripComment(line) {
  let quote = "";
  for (let index = 0; index < line.length; index++) {
    const character = line[index];
    if ((character === "'" || character === '"') && quote === "") {
      quote = character;
      continue;
    }
    if (character === quote) {
      quote = "";
      continue;
    }
    if (
      character === "#" &&
      quote === "" &&
      (index === 0 || /\s/.test(line[index - 1]))
    ) {
      return line.slice(0, index);
    }
  }
  return line;
}

/**
 * Commands that count as a required script even though they are spelled
 * differently in ci.yml.
 *
 * The requirement is that CI performs the CHECK, not that CI types a
 * particular string. `npm run doctor` is
 * `node dist/cli.mjs internal doctor && npm --prefix site run doctor`, and ci.yml runs
 * the self-audit half as `node dist/cli.mjs internal doctor . --json` in a job that has
 * already built `dist/`. A literal match reported that as "missing active step
 * for npm run doctor" — the gate was right that the string is absent and wrong
 * about what follows from it.
 *
 * So: one entry per requirement, naming the spellings that satisfy it, and the
 * reason. An allowance added without a reason is how a gate stops being a gate.
 */
const EQUIVALENT_SPELLINGS = {
  // ci.yml:350 runs the self-audit directly so its JSON lands in a file for
  // the determinism check below it. The site's own doctor is the
  // `site-build` job's step, which cannot run `npm run doctor` because that
  // job never builds `dist/`.
  "npm run doctor": ["node dist/cli.mjs internal doctor"],
};

function containsExecutableCommand(run, command) {
  const spellings = [command, ...(EQUIVALENT_SPELLINGS[command] ?? [])];
  return spellings.some((spelling) => containsSpelling(run, spelling));
}

function containsSpelling(run, command) {
  const escaped = command.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `(?:^|&&|\\|\\||;|\\n)\\s*(?:then\\s+|do\\s+)?${escaped}(?=\\s|$)`,
    "m",
  );
  return run
    .split(/\r?\n/)
    .map(stripComment)
    .some((line) => pattern.test(line));
}

function isExecutableRun(run) {
  const handlesFailure = /\bPIPESTATUS\b/.test(run) && /\bexit\b/.test(run);
  if (/\bset\s+\+e\b/.test(run) && !handlesFailure) return false;
  if (/\|\||(?:^|[;\n])\s*&\s*(?:$|[;\n])/.test(run)) return false;
  const singlePipe = /(?:^|[^|])\|(?!\|)/.test(run);
  if (
    singlePipe &&
    !/\bset\s+(?:-[^\s]+\s+)*-o\s+pipefail\b/.test(run) &&
    !handlesFailure
  ) {
    return false;
  }
  return (
    handlesFailure ||
    !/\bif\s+(?!true\b|success\(\)\b|always\(\)\b)[^;\n]+;/.test(run)
  );
}

function hasActiveCommand(workflow, command) {
  if (!isRecord(workflow) || !isRecord(workflow.jobs)) return false;
  return Object.values(workflow.jobs).some((job) => {
    if (!isRecord(job) || !conditionIsActive(job.if)) return false;
    if (!Array.isArray(job.steps)) return false;
    return job.steps.some((step) => {
      if (!isRecord(step) || typeof step.run !== "string") return false;
      if (!conditionIsActive(step.if)) return false;
      const continueOnError =
        step["continue-on-error"] ?? job["continue-on-error"];
      if (isContinueOnError(continueOnError)) return false;
      if (!isExecutableRun(step.run)) return false;
      return containsExecutableCommand(step.run, command);
    });
  });
}

function hasActiveJobCommand(workflow, jobName, command) {
  if (!isRecord(workflow) || !isRecord(workflow.jobs)) return false;
  return hasActiveCommand(
    { jobs: { [jobName]: workflow.jobs[jobName] } },
    command,
  );
}

function readWorkflow(path, label) {
  if (!existsSync(path)) {
    failures.push(`${label}: missing ${path}`);
    return null;
  }
  try {
    const parsed = parse(readFileSync(path, "utf8"));
    if (!isRecord(parsed)) {
      failures.push(`${label}: YAML root is not a mapping`);
      return null;
    }
    return parsed;
  } catch (error) {
    failures.push(
      `${label}: invalid YAML (${error instanceof Error ? error.message : String(error)})`,
    );
    return null;
  }
}

function checkCommand(workflow, command, label) {
  if (!workflow || !hasActiveCommand(workflow, command)) {
    failures.push(`${label}: missing active step for ${command}`);
  }
}

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const scripts = pkg.scripts ?? {};
const ciLocal = scripts["ci-local"] ?? "";
const certifyCi = scripts["certify:ci"] ?? "";

/**
 * Every command a script reaches, following `npm run X` chains.
 *
 * The flat `chain.includes(command)` this replaced read a script's own text,
 * so grouping the chain into phases made every member look absent —
 * `certify` was reported as missing `npm run build` on the day it was
 * reorganised into `certify:claims` + `certify:integrity`. The same shape
 * `check-gate-tiers.mjs` has solved with a transitive closure, and the same
 * reason: a claim about what a chain runs is only true if you follow the
 * chain.
 *
 * Memoised, with a PATH-SCOPED visited set, so a cycle in package.json is a stop
 * rather than a hang — and a cycle is a defect worth reporting, so it is.
 */
const resolvedCache = new Map();
function resolvedChain(name, seen = []) {
  if (resolvedCache.has(name)) return resolvedCache.get(name);
  if (seen.includes(name)) {
    failures.push(`scripts.${name} is part of an npm-script cycle`);
    return new Set();
  }
  const body = scripts[name] ?? "";
  const out = new Set();
  for (const ref of [
    // Both spellings, because the chain holds `npm run X` names AND the raw
    // commands a requirement list is written with — `npx vitest run
    // tests/contract/` is in the chain verbatim and is not an npm script.
    ...[...body.matchAll(/npm run ([\w:.-]+)/g)].map((m) => m[1]),
    ...body
      .split("&&")
      .map((part) => part.trim())
      .filter(Boolean),
  ]) {
    // A SELF-REFERENCE is not a cycle. `build` ends with
    // `npm run build --workspaces --if-present`, which npm resolves against
    // the workspace packages rather than the root — and a regex cannot see the
    // flags, so the first version reported "scripts.build is part of an
    // npm-script cycle" about a package.json with no cycle in it.
    if (ref === name || ref.startsWith("npm run ")) {
      out.add(ref);
      continue;
    }
    if (out.has(ref)) continue;
    out.add(ref);
    for (const deep of resolvedChain(ref, [...seen, name])) out.add(deep);
  }
  resolvedCache.set(name, out);
  return out;
}

const ciLocalChain = resolvedChain("ci-local");
const certifyChain = resolvedChain("certify");
const certifyCiChain = resolvedChain("certify:ci");

/**
 * A requirement to a name the chain walk can match.
 *
 * The lists are written as COMMANDS, because that is what a reader checks
 * them against in package.json. Two of them are not `npm run` at all — the
 * contract suite is invoked as `npx vitest run tests/contract/`, and a walk
 * that collects `npm run X` names cannot see it. So a requirement is reduced to
 * the token the walk knows how to produce: the script name for `npm run Y`, and
 * a normalised form of the raw command for anything else.
 *
 * Without this, the first version of the resolver reported
 * `ci-local: missing npm run build` about a chain that plainly contained
 * `build` — and would then have reported the contract suite missing for the
 * same reason, one level down.
 */
function requirementKey(command) {
  const run = /^npm run ([\w:.-]+)/.exec(command);
  if (run) return run[1];
  // Non-`npm run` commands are compared by their whitespace-normalised text,
  // because the chain holds them verbatim and normalising both sides keeps a
  // line-wrap from deciding whether a requirement is met.
  return command.replace(/\s+/g, " ").trim();
}

for (const command of localRequired) {
  if (
    !ciLocalChain.has(requirementKey(command)) &&
    !certifyCiChain.has(requirementKey(command))
  ) {
    failures.push(`ci-local chain: missing ${command}`);
  }
}
for (const command of certifyRequired) {
  if (!certifyChain.has(requirementKey(command)))
    failures.push(`certify: missing ${command}`);
}
for (const command of certifyCiRequired) {
  if (!certifyCiChain.has(requirementKey(command)))
    failures.push(`certify:ci: missing ${command}`);
}
if (!ciLocal.includes("npm run certify:ci")) {
  failures.push(
    "ci-local: must use certify:ci to avoid a second full-suite run",
  );
}
if (ciLocal.includes("npm run test:coverage:ci")) {
  failures.push("ci-local: test:coverage:ci is already run by certify:ci");
}
const coverageRuns = (certifyCi.match(/npm run test:coverage:ci/g) ?? [])
  .length;
if (coverageRuns !== 1) {
  failures.push(
    `certify:ci: expected one full coverage run, found ${coverageRuns}`,
  );
}

const ci = readWorkflow(join(ROOT, ".github/workflows/ci.yml"), "ci.yml");
const fuzz = readWorkflow(join(ROOT, ".github/workflows/fuzz.yml"), "fuzz.yml");
for (const command of remoteRequired) {
  checkCommand(ci, command, "ci.yml");
}
for (const variants of buildTestCanonical) {
  if (
    !variants.some((variant) => hasActiveJobCommand(ci, "build-test", variant))
  ) {
    failures.push(
      `ci.yml build-test: missing active gate ${variants.join(" or ")}`,
    );
  }
}
if (!hasActiveCommand(ci, "node dist/cli.mjs src --json")) {
  failures.push("ci.yml: missing active self-scan gate");
}
if (!hasActiveCommand(ci, "npm run docs:regen")) {
  failures.push("ci.yml: missing active generated-docs gate");
}
checkCommand(fuzz, "npm run test:fuzz", "fuzz.yml");

const hookPath = join(ROOT, ".husky/pre-push");
if (!existsSync(hookPath)) {
  failures.push(`pre-push hook: missing ${hookPath}`);
} else {
  const hook = readFileSync(hookPath, "utf8");
  for (const command of prePushRequired) {
    if (!containsExecutableCommand(hook, command)) {
      failures.push(`pre-push hook: missing ${command}`);
    }
  }
  if (containsExecutableCommand(hook, "npm run ci-local")) {
    failures.push("pre-push hook: forbidden npm run ci-local");
  }
  for (const command of prePushForbidden) {
    if (hook.includes(command)) {
      failures.push(`pre-push hook: forbidden ${command}`);
    }
  }
  if (!/^set -e(?:\s|$)/m.test(hook)) {
    failures.push("pre-push hook: missing fail-fast set -e");
  }
}

if (failures.length > 0) {
  console.error("CI/local parity check failed:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("CI/local parity: OK");
