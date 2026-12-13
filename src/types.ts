/**
 * Mjolnir — canonical types (JSON contract v1, schemaVersion 1).
 *
 * STABILITY: This file is public API. Per Product-MVP.txt §24.2:
 * additive changes only within schemaVersion 1; removing or renaming
 * fields requires a schemaVersion bump.
 */

export const SCHEMA_VERSION = 1 as const;

/** Severity ladder. Order matters for sorting and gating. */
export const SEVERITY_ORDER = ["error", "warning", "info"] as const;
export type Severity = (typeof SEVERITY_ORDER)[number];

/**
 * Confidence that the finding is real. `low` findings render dimmer and
 * NEVER gate CI regardless of severity (Product-MVP.txt GAP-E).
 */
export type Confidence = "high" | "medium" | "low";

/** Epistemic type of the finding (§7). v1 ships deterministic-defect only. */
export type FindingType =
  "deterministic-defect" | "heuristic-risk" | "observation";

/**
 * Evidence levels (Product.txt §9, Honesty Core subset E0–E2):
 *   E0 — observation only: no proof, informational by definition.
 *   E1 — weak/partial evidence: heuristic pattern, may be context-dependent.
 *   E2 — strong static evidence: deterministic defect at its boundary.
 * The product must never turn missing evidence into confidence: an E0
 * finding can never deduct points or gate CI, regardless of severity.
 */
export const EVIDENCE_ORDER = ["E0", "E1", "E2"] as const;
export type EvidenceLevel = (typeof EVIDENCE_ORDER)[number];

/**
 * QA-native impact framing (#21 Legendary Tier 5): what this finding means
 * for the QA engineer's actual job, in their vocabulary.
 */
export type QaImpact =
  | "BLOCKS-RELEASE" // can hide broken behavior from a release decision
  | "FLAKY-RISK" // will cause intermittent failures / wasted triage
  | "FALSE-GREEN" // makes CI checkmarks untrustworthy
  | "HYGIENE"; // maintenance drag, no immediate release risk

/** Default QA impact per rule category+severity heuristic. */
export const QA_IMPACT_LABELS: Record<QaImpact, string> = {
  "BLOCKS-RELEASE": "Blocks release confidence",
  "FLAKY-RISK": "Flaky-test risk",
  "FALSE-GREEN": "False-green risk",
  HYGIENE: "Test hygiene debt",
};

/**
 * The closed set of rule categories (plan §5.5, certification-audit D6).
 * Declared FIRST as the single source of truth: the RuleCategory type is
 * DERIVED from this list (compile-time exhaustiveness — a category added
 * to the type without the value list, or vice versa, cannot compile).
 * `--category` values are validated against this list — unknown
 * categories are a usage error, not a silent no-op. Rule namespaces are
 * frozen public API (§18.4): IDs are never reused.
 */
export const RULE_CATEGORIES = [
  "QA-TEST",
  "QA-TQUAL",
  "QA-PW",
  "QA-CI",
  // Audit M3 (create-rule FAMILY table): per-family categories exist so
  // a new rule is born reporting under its own dimension instead of
  // aliasing QA-PW. Additive within schemaVersion 1.
  "QA-PY",
  "QA-ENV",
  "QA-JV",
  "QA-CS",
  "QA-CYP",
  "QA-SE",
  "QA-WDIO",
  "QA-PPTR",
  "QA-APM",
] as const;

export type RuleCategory = (typeof RULE_CATEGORIES)[number];

/**
 * Category argument validation shared by every verb accepting
 * `--category` (scan/why/handoff — certification-audit Phase 1.2): the
 * three verbs must never disagree about what a valid category is. A
 * missing value or an unknown value is a usage error (exit 10) at the
 * caller — this helper returns the verdict, the caller renders the
 * rejection.
 */
export function isValidCategory(
  value: string | undefined,
): value is RuleCategory {
  return (
    value !== undefined &&
    (RULE_CATEGORIES as readonly string[]).includes(value)
  );
}

/**
 * Trust levels (Verification Trust Evolution Plan §16): the OVERALL
 * trust a consumer can place in one finding, combining the static
 * evidence ladder (E0–E2) with RUNTIME corroboration from a real run
 * report. Exposed honestly, never overclaimed:
 *   L0 — observation only (E0, no runtime evidence).
 *   L1 — heuristic static evidence (E1), no runtime evidence.
 *   L2 — deterministic static evidence (E2), no runtime evidence.
 *   L3 — RUNTIME: the file containing this finding appeared in a real
 *        run report (tests in that file executed).
 *   L4 — RUNTIME: the specific test containing this finding was
 *        identified in the report and executed (its outcome is known).
 *   L5 — RUNTIME: the run verdict directly corroborates the DEFECT
 *        class (e.g. a flake-risk finding whose test actually flaked,
 *        retried, or timed out in the report).
 * INVARIANT (structurally enforced): L3–L5 require runtime
 * corroboration — a static-only finding can never claim L4/L5.
 *
 * THREE LADDER VOCABULARIES now share this shape, and the letters are the
 * only thing distinguishing them:
 *
 *   `L0`–`L5`  RUNTIME TRUST — how much a consumer can believe one finding.
 *              Here.
 *   `F0`–`F5`  FRAMEWORK SUPPORT — a hand-declared target per framework.
 *              `FrameworkSupportLevel`, src/frameworks/framework-inventory.ts
 *   `M0`–`M5`  CAPABILITY MATURITY — DERIVED from evidence, and the only
 *              one of the three that is a measurement.
 *              `Maturity`, src/v6/maturity.ts
 *
 * `tests/v6/maturity-vocabulary.spec.ts` holds the two vocabulary sets apart
 * and fails if they ever share a member. `M` is the only DERIVED of the three,
 * and that is the distinction worth remembering when reading a level out of a
 * report: `F` and `L` are declarations about the world, `M` is a function of
 * what this repository can demonstrate.
 */
export const TRUST_ORDER = ["L0", "L1", "L2", "L3", "L4", "L5"] as const;
export type TrustLevel = (typeof TRUST_ORDER)[number];

/**
 * Runtime corroboration for one finding (plan §16): what a real run
 * report says about the code this finding points at. Additive within
 * schemaVersion 1; absent means "no runtime evidence" — never
 * fabricated.
 */
export interface RuntimeCorroboration {
  /** Granularity of what the runtime report could vouch for. */
  level: "file" | "test" | "defect";
  /**
   * Report format the evidence came from. Widened additively in P4
   * (plan 1788853205786) to mirror ForensicsReport's source union:
   * Jest/Vitest JSON reports corroborate at file/test level exactly
   * like Playwright's — their one-attempt-per-record shape only
   * constrains TRUE-FLAKE derivation, which lives in the analysis, not
   * in the provenance label.
   */
  source:
    | "playwright-json"
    | "junit-xml"
    | "jest-json"
    | "vitest-json"
    | "playwright-trace"
    | "har"
    /**
     * Visual Studio TRX (`dotnet test`). Added so .NET runs can corroborate at
     * all — previously the union had no member a TRX source could inhabit, so a
     * C# run was unrepresentable rather than merely unrecognised.
     */
    | "dotnet-trx";
  /** Number of tests executed in the finding's file (any level). */
  testsExecuted: number;
  /**
   * The containing test's verdict, when the finding line falls inside a
   * test the report identifies (level "test"/"defect").
   */
  matchedTest?: {
    title: string;
    finalStatus: string;
    attempts: number;
    passedOnRetry: boolean;
    everFailed: boolean;
    skipped: boolean;
  };
}

export interface Finding {
  ruleId: string;
  category: RuleCategory;
  severity: Severity;
  confidence: Confidence;
  findingType: FindingType;
  /** QA-native impact framing (Tier 5 #21). */
  qaImpact: QaImpact;
  /**
   * How strong the evidence behind this finding is (Honesty Core).
   * Derived from findingType+confidence unless the rule overrides it.
   * Optional in the JSON contract (additive within schemaVersion 1).
   */
  evidenceLevel?: EvidenceLevel;
  /**
   * Measured false-positive rate (0..1) for the rule that produced this
   * finding, from hand-classified corpus verdicts — present only when the
   * rule has ≥ 10 classified verdicts. Absent means the rule ships on
   * assumption. Additive within schemaVersion 1.
   */
  measuredFpRate?: number;
  /** Classified (TP+FP) verdicts behind `measuredFpRate`. */
  measuredFpN?: number;
  /**
   * v7 gate membership: true only when this rule is in the committed gate
   * set (`src/rules/gate-set.generated.ts`). A gate-eligible finding is the
   * only kind that can block a v7 CI run. Additive within schemaVersion 1.
   */
  gateEligible?: boolean;
  /** Alias of `measuredFpRate` under the v7 field name. Additive. */
  measuredFp?: number;
  /** Alias of `measuredFpN` under the v7 field name. Additive. */
  sampleSize?: number;
  /**
   * Detector revision of the rule that produced this finding, stamped
   * from the registry at scan time (blueprint §13, G-16). Identity
   * participates: "same ruleId, different detectorRevision" is formally
   * a different detector for comparison purposes. Additive within
   * schemaVersion 1; absent means the producer predates the field
   * (revision-unknown).
   */
  detectorRevision?: number;
  /**
   * Runtime corroboration from a real run report (plan §16), stamped
   * when a report was available and matched this finding's file/test.
   * Absent means "no runtime evidence" — the static evidence ladder
   * (E0–E2) is all the consumer has. Additive within schemaVersion 1.
   */
  runtimeCorroboration?: RuntimeCorroboration;
  /**
   * Overall trust level (plan §16, see TRUST_ORDER). Derived
   * deterministically from evidenceLevel + runtimeCorroboration;
   * stamped with the corroboration pass. Additive within schemaVersion 1.
   */
  trustLevel?: TrustLevel;
  /**
   * Mutation evidence (master plan P5, plan 1788853205786): what a
   * mutation-testing report says about the code this finding points at.
   * PROVENANCE, not proof — a survived mutant is code the suite would
   * not notice changing; matching findings consolidate E1→E2 BY
   * DERIVATION (documented in docs/RULE-LIFECYCLE.md), and trustLevel
   * never rises from mutation evidence alone (nothing ran). Absent
   * means no mutation report was available or nothing matched — never
   * fabricated. Additive within schemaVersion 1.
   */
  mutationEvidence?: MutationEvidence | undefined;
  /** Repo-relative path with forward slashes, regardless of OS. */
  file: string;
  /** 1-based. */
  line: number;
  /** 1-based. */
  column: number;
  message: string;
  /** Why it matters — one sentence. */
  why: string;
  /** How to fix — concrete action. */
  fix: string;
  docsUrl?: string;
  /**
   * Stable semantic identity of a remediation group: findings that can
   * be reasoned about and potentially remediated as one root-cause unit
   * (agent-handoff plan §5.1). This is intentionally a DIFFERENT
   * concept from `ruleId` (which identifies the detector/rule).
   *
   * Current implementation strategy: fixGroupId = ruleId, because each
   * rule currently represents one remediation group. Future rules may
   * emit multiple findings belonging to one fix group, or multiple
   * remediation groups. Consumers MUST NOT rely on
   * fixGroupId === ruleId permanently.
   *
   * Additive within schemaVersion 1.
   */
  fixGroupId?: string;
  /**
   * ENGINE-002: disambiguated finding identity (fingerprint + line +
   * column). Unique per occurrence when the same rule fires multiple
   * times in one file. Additive within schemaVersion 1.
   */
  findingId?: string;
  /**
   * ENGINE-002: root-cause identity — initially the same as the
   * fingerprint (ruleId + file + message). Future rules may coarsen
   * this to group findings by underlying cause. Additive within
   * schemaVersion 1.
   */
  rootCauseId?: string;
  /**
   * ENGINE-002: deduplication group — initially the same as
   * rootCauseId. Future rules may further coarsen this. Additive
   * within schemaVersion 1.
   */
  deduplicationGroup?: string;
}

/**
 * Honest default evidence level for a finding (Honesty Core Phase 1).
 * Derivation is deterministic and conservative:
 *   observation → E0 (never proof)
 *   heuristic-risk → E1 (pattern, not boundary proof)
 *   deterministic-defect → E2, downgraded to E1 when confidence is low
 *     (a deterministic detector we're unsure fired correctly is weak
 *     evidence, not strong).
 */
export function deriveEvidenceLevel(
  findingType: FindingType,
  confidence: Confidence,
): EvidenceLevel {
  if (findingType === "observation") return "E0";
  if (findingType === "heuristic-risk") return "E1";
  return confidence === "low" ? "E1" : "E2";
}

/**
 * Advisory finding (Honesty Core Phase 2): evidence too weak to cost
 * points or gate CI. Advisory findings are REPORTED, never hidden —
 * honesty means showing what we saw and what it's worth, nothing more.
 */
export function isAdvisoryFinding(
  f: Pick<Finding, "evidenceLevel" | "confidence" | "findingType">,
): boolean {
  const level =
    f.evidenceLevel ?? deriveEvidenceLevel(f.findingType, f.confidence);
  return level === "E0";
}

/** Canonical sort: file → line → column → ruleId (Sprint-Plan S3). */
export function compareFindings(a: Finding, b: Finding): number {
  if (a.file !== b.file) return a.file < b.file ? -1 : 1;
  if (a.line !== b.line) return a.line - b.line;
  if (a.column !== b.column) return a.column - b.column;
  if (a.ruleId < b.ruleId) return -1;
  if (a.ruleId > b.ruleId) return 1;
  return 0;
}

/** Public deduction constants (§8). Changes require changelog + version bump. */
export const DEDUCTIONS: Record<Severity, number> = {
  error: 8,
  warning: 3,
  info: 1,
};

/**
 * Mutation evidence (master plan P5, plan 1788853205786 — flag 6,
 * decision 8): provenance from a mutation-testing report
 * (a Stryker or Mutmut report — the `mutation` verb is retired in the
 * v6 carve), stamped on matching findings.
 *
 * PROVENANCE IS NOT TRUTH: a survived mutant is code the suite would
 * not notice changing — evidence FOR a nearby finding, never a claim
 * the finding is "proven real". The E1→E2 consolidation was BY
 * DERIVATION, and lived with the `mutation` verb the v6 carve removed;
 * the rule is documented in docs/RULE-LIFECYCLE.md and the
 * machine-contract docs. trustLevel never rises from mutation evidence
 * alone: nothing ran.
 */
export interface MutationEvidence {
  /** Which mutation tool produced the report. */
  source: "stryker" | "mutmut";
  /** How many survived mutants matched this finding. */
  matchedMutants: number;
  /** The mutator names of the matched mutants (deduped, sorted). */
  mutators: string[];
  /**
   * "line" = the mutant's span contains the finding's position
   * (Stryker evidence); "file" = file-level match only (mutmut —
   * its JUnit report carries no per-mutant lines — or an unplaceable
   * Stryker span). Same prefer-claiming-less rule as the runtime
   * corroboration's granularity fallback.
   */
  granularity: "line" | "file";
}

export interface DimensionScore {
  category: RuleCategory;
  score: number;
  errors: number;
  warnings: number;
  infos: number;
}

export type AnalysisStatus = "complete" | "partial";

/**
 * The normalized per-test runtime evidence record as it appears in a report
 * (plan V5-011). Structurally the `EvidenceRecord` from
 * `src/engine/evidence-core.ts`, restated here so the report schema does not
 * depend on an engine module's internals — the wire shape is a contract.
 */
export interface EvidenceRecordShape {
  source: string;
  artifact: string;
  file: string;
  title: string;
  line?: number;
  status: {
    final: string;
    failed: boolean;
    retried: boolean;
    passedOnRetry: boolean;
    skipped: boolean;
    timedOut: boolean;
  };
  attempts: number;
  durationMs: number;
  errors: string[];
  attachments: string[];
  provenance: { core: string; ingest: string };
}

/**
 * Candidate binding (plan V5-010).
 *
 * The immutable identity of the release candidate a run was produced against.
 * It is what makes a claim replayable: "this verdict belongs to candidate
 * X, built from commit Y with lockfile Z" can be re-checked; "this verdict
 * belongs to whatever was on the machine" cannot.
 *
 * Every field is required. A partial binding is worse than none, because a
 * consumer cannot tell which link is missing — so an unbound run omits the
 * whole object rather than filling in what it has.
 */
export interface CandidateBinding {
  /** The candidate manifest's own id. */
  manifestId: string;
  /** WORKING_CANDIDATE | RELEASE_CANDIDATE. */
  state: "WORKING_CANDIDATE" | "RELEASE_CANDIDATE";
  /**
   * The immutable commit this candidate is bound to, or null for a working
   * candidate — which by definition has no commit yet.
   */
  candidateSha: string | null;
  /** The commit the candidate was branched from. */
  baseSha: string;
  /** sha256 of package.json as published for the candidate. */
  packageSha256: string;
  /** sha256 of the lockfile as published for the candidate. */
  lockfileSha256: string;
  /** Who owns the candidate. "UNASSIGNED" is a real, reportable value. */
  owner: string;
  /** NOT_AUTHORIZED | AUTHORIZED. Never inferred from evidence. */
  releaseAuthorizationState: "NOT_AUTHORIZED" | "AUTHORIZED";
}

export interface ScanResult {
  schemaVersion: typeof SCHEMA_VERSION;
  /**
   * The gate-set predicate version the run was judged against. A consumer that
   * stored a v6 report knows which rules could have blocked. Additive.
   */
  gateSetVersion?: string;
  /** False when budget expired or files were skipped (§18.3). */
  partial: boolean;
  /** null when no tests found — never fake 100 (R2 empty-state rule). */
  score: number | null;
  reason?: "no-tests-found";
  /** Present when --scope changed was requested. */
  scope?: "all" | "changed";
  scopeDegraded?: string;
  /**
   * Present when --staged was requested (agent-handoff plan §5.7):
   * the scan surface was restricted to git staged files, and `files`
   * is how many survived the intersection. The score reflects THAT
   * surface — never present it as a full-repo score. Additive within
   * schemaVersion 1.
   */
  staged?: { files: number };
  /** Detected test frameworks (0.2). Empty + unknown=true when undetectable. */
  frameworks: string[];
  frameworkDetectionUnknown: boolean;
  dimensions: DimensionScore[];
  findings: Finding[];
  /** Number of test files scanned (Phase 5 — reporting only). */
  testFileCount?: number;
  /** Test declarations found — the normalization denominator (Phase 5). */
  testDeclarationCount?: number;
  /** Raw deduction total before normalization (Phase 5 — transparency). */
  rawDeductions?: number;
  /**
   * The evidence-discounted deduction mass the P2 anti-dilution ceiling
   * caps against (equals rawDeductions today — E0 charges 0, E1 halves;
   * the ceiling input is deliberately the full discount surface).
   * Additive within schemaVersion 1; present so consumers recompute the
   * ceiling from docs/SCORING.md formula v2 without re-deriving
   * evidence levels.
   */
  effectiveDeductions?: number;
  /** Number of findings suppressed by active config entries (suppression transparency). */
  suppressionCount?: number;
  /**
   * Third-party plugin code that executed during this scan (audit S-8).
   * Plugins run with full Node privileges by documented design — anyone
   * reading a report must be able to tell whether they ran. Absent
   * when no plugins are configured.
   */
  plugins?: Array<{ name: string; rules: number }>;
  /**
   * Rules whose suiteInvalidating findings capped the score (e.g.
   * QA-TEST-001 when `.only` is committed). Additive within
   * schemaVersion 1; absent when no suite-invalidating rule fired.
   * Present to explain why the score may be 49 even when all findings
   * are advisory (E0/quarantine) — the factual state (suite did not
   * fully execute) prevents a perfect score regardless of severity.
   */
  suiteInvalidatedBy?: string[];
  /**
   * Agentic Trust Profile (plan §17): per-scan provenance metadata —
   * share of test files carrying detected generative markers and the
   * findings split across those surfaces. PROVENANCE IS NOT TRUST: the
   * profile never changes scoring, evidence levels, or tier behavior
   * (§17.4 — the same evidence standard applies regardless of author).
   * Additive within schemaVersion 1; present on every completed scan.
   */
  agenticProfile?: {
    testFiles: number;
    generatedMarkedFiles: number;
    codegenLikeFiles: number;
    /** generatedMarkedFiles / testFiles (0..1). */
    shareMarkedGenerated: number;
    findingsInGeneratedFiles: number;
    findingsInUnmarkedFiles: number;
    note: string;
  };
  analysisStatus: {
    discovery: AnalysisStatus;
    rules: AnalysisStatus;
    skippedFiles: number;
    durationMs: number;
    /**
     * Named reasons the scan stopped early (audit H-8): "deadline",
     * "file-cap:<adapter>", "rule-loop-deadline", "ast-budget-fallback".
     * Present only when truncation actually happened — absence means the
     * scan is whole.
     *
     * Open `string[]`, NOT a closed union: a producer may add a member
     * without a schema bump. The cost of that choice is that a consumer
     * asserting the EXACT set breaks on every new reason, so assertions
     * here are containment assertions, never `toEqual([...])`.
     *
     * "ast-budget-fallback" specifically means the scan ran out of time
     * before a file could be analyzed through its adapter's AST stage, and
     * that file was analyzed by regex instead. It is a capability loss, not
     * a speed trade, and the count of affected files is in `reasons` as
     * "ast-budget-fallback-files:<n>".
     */
    truncationReasons?: string[];
    /** Canonical completion reasons, including scope and parser degradation. */
    reasons?: string[];
    /**
     * Per-reason counts of capability lost inside a `catch` that returned a
     * clean default — the degradation ledger (`src/engine/degradation-ledger.ts`).
     *
     * Distinct from `truncationReasons`, which means the scan STOPPED, and
     * from `reasons`, which is a flat string set. This one is structured and
     * reason-coded so "the AST mask was unavailable for 3 files" and "3 files
     * were skipped" cannot be confused. Each entry is ALSO surfaced in
     * `reasons` as `degraded:<reason>:<count>`.
     *
     * Present only when at least one degradation happened; absence means the
     * scan lost no capability to a swallowed error, OR the producer predates
     * the ledger. A non-empty value always forces `partial: true`.
     */
    degradations?: Array<{ reason: string; count: number }>;
    /**
     * Rule executions that threw and were swallowed by crash isolation
     * (audit R-9). 0 means no rule silently failed; absence means the
     * producer predates the counter.
     */
    rulesCrashed?: number;
    parseFallbacks?: number;
    /**
     * How much of the rule registry this scan could see.
     *
     * ORTHOGONAL TO `partial`, and that is the contract. `partial` means
     * "this run lost something while doing it" and is what `scanExitCode`,
     * SARIF `executionSuccessful` and generated-CI gating read. A rule
     * removed from the set before the walk started never ran, so nothing
     * about it was lost mid-run — and folding it into `partial` would make
     * every ordinary non-`--all` scan exit 2, at which point nobody
     * reads the field.
     *
     * `PARTIAL` means at least one quarantined rule was withheld. It is the
     * disclosure that `analysisStatus.rules: "complete"` cannot make: a
     * scan can read every file it was given, parse all of them, crash no
     * rule, and still have run 45 of 79 detectors.
     */
    coverageState?: "COMPLETE" | "PARTIAL";
    /**
     * Rules that ran, and rules withheld from the run. Their sum is the
     * rule set this scan was offered; the registry total is in
     * `coverageState`'s reason (`coverage:quarantine:<n>` in `reasons`).
     */
    rulesApplied?: number;
    rulesWithheld?: number;
    /**
     * WHICH rules were withheld, when the count is non-zero.
     *
     * The count answers "how much of the registry did this scan not see";
     * this answers "which". It exists because a consumer that has to
     * classify one finding — lifecycle resolution must, because a
     * quarantined rule that never ran cannot have fixed anything — cannot
     * answer from a number. The count alone forced those consumers to
     * claim what they could not know.
     *
     * Absent means the producer did not report the set. It does NOT mean
     * nothing was withheld: `rulesWithheld` is the authority on that, and
     * this field is only the disambiguator.
     */
    withheldRuleIds?: string[];
  };
  /**
   * Scoring model version stamped into the result (ENGINE-001). Allows
   * consumers to identify which scoring formula produced the score.
   * Additive within schemaVersion 1; absent when the producer predates
   * this field.
   */
  scoringModelVersion?: string;
  /**
   * Why `score` is 99 when the scorer computed 100 (contract v2).
   *
   * Two sites clamp: a degraded scope, and a partial scan. The clamp itself
   * is right — 100 is the strongest claim the scorer makes and neither
   * condition permits it — but the RESULT was byte-identical to a genuine 99,
   * so a reader could not distinguish "withheld to 99" from "scored 99"
   * without reading the pipeline. The presentation surfaces render the
   * reason rather than the bare number.
   *
   * Absent means the score is exactly what the scorer computed. The field
   * lives on `ScanResult`, NOT inside `runIdentity`: it describes the score,
   * and `runIdentity` is the machine anchor whose digest must not change
   * because a presentation reason was added.
   */
  scoreClampReason?: "scope-degraded" | "partial-scan";
  /**
   * Scope Integrity block (product-gap master plan §7, R4c): the
   * claimed-vs-analyzed accounting. `scopeVerdict` is PROVEN only when
   * every discovered file was analyzed — no matcher exclusions, no
   * unrecognized files, no parse failures, no truncation. Additive
   * within schemaVersion 1.
   */
  scopeIntegrity?: {
    /** Files discovery claimed for adapters. */
    discovered: number;
    /** Files that reached (and survived) the rule stage. */
    analyzed: number;
    /** Files excluded by the ignore matcher (counted at the walk). */
    ignored: number;
    /** Files the walk saw but no adapter claims. */
    unrecognized: number;
    /** Discovered files whose parse/analysis threw (counted, never fatal). */
    parseFailed: number;
    /** Named truncation events (deadline, file caps). */
    truncated: number;
    /** PROVEN only when analyzed ≡ claimed scope; else PARTIAL + reasons. */
    scopeVerdict: "PROVEN" | "PARTIAL";
    /** The named scope reasons, present only when PARTIAL. */
    reasons?: string[];
  };
  /**
   * Run Identity (R4c): the deterministic anchor binding verdict ←
   * evidence ← execution ← scope ← source ← rule(rev). Present when the
   * execution was machine-anchored; never fabricated.
   */
  runIdentity?: {
    scanId: string;
    inputFingerprint: string;
    rulesDigest: string;
    configFingerprint: string;
    engineVersion: string;
    trustModelVersion?: string;
    scoringModelVersion?: string;
    frameworkSupportMatrixVersion?: string;
    commit?: string;
    /** The worktree tree hash the run was bound to, when known. */
    tree?: string;
    /** The lockfile digest the run was bound to, when known. */
    lockfile?: string;
    /**
     * Which identity links this run actually bound (plan V5-010). Derived, not
     * asserted by each consumer: a claim is replayable only when every link it
     * depends on is present.
     *
     * OPTIONAL on purpose. The machine contract is v1 additive-only, so a
     * report written before this field existed has none, and a reader that
     * required it would reject exactly the older artifacts it must tolerate.
     * Absence means "produced by a build that did not record bindings" — never
     * "bound to everything".
     */
    boundLinks?: Array<
      | "input"
      | "rules"
      | "config"
      | "engine"
      | "commit"
      | "tree"
      | "lockfile"
      | "candidate"
    >;
    /**
     * The release candidate this run is bound to (plan V5-010). Absent for an
     * ordinary scan of a working tree — a run is not a release candidate, and
     * saying otherwise would let a local scan stand in for authorized
     * evidence.
     */
    candidate?: CandidateBinding;
  };
  /**
   * Evidence Graph (R4c): the chain-law links (VERDICT ← EVIDENCE ←
   * EXECUTION ← SCOPE ← SOURCE ← RULE(rev) ← FIXTURE ← REPRODUCTION).
   * A link's `ref` is present only when its identity input exists — the
   * CHAIN is always emitted so unbound links stay visible.
   */
  evidenceGraph?: {
    chain: Array<{ link: string; ref?: string }>;
    runId?: {
      scanId: string;
      inputFingerprint: string;
      rulesDigest: string;
      configFingerprint: string;
      engineVersion: string;
    };
    /** The release candidate the verdict belongs to, when bound (V5-010). */
    candidate?: { manifestId: string; candidateSha: string | null };
  };
  /**
   * The normalized evidence core (plan V5-011).
   *
   * Present whenever the run ingested a runtime report. `records` is the
   * canonical, deterministically-ordered set that every downstream consumer
   * reads — before this, the core was computed and discarded inside the
   * pipeline, so a re-derivation had to re-parse the report and could disagree
   * with the verdict it was supposed to explain.
   *
   * Empty `records` with a null `artifact` means no runtime evidence was
   * found, which is different from a run that found an empty report.
   */
  evidence?: {
    records: Array<EvidenceRecordShape>;
    counts: {
      total: number;
      failed: number;
      flaky: number;
      skipped: number;
      timedOut: number;
    };
    artifact: string | null;
  };
  /**
   * Local incremental cache report (Beta-to-Stable plan, M5.2). Present
   * only when the scan ran with `--cache`; additive within
   * schemaVersion 1. The cache is content-addressed and local-only
   * (plan A-2) — it never leaves the machine and never touches the
   * network.
   */
  cache?: {
    /** Files whose rule verdicts were reused from the cache. */
    hits: number;
    /** Files analyzed fresh this run (cache misses). */
    misses: number;
    /** Absolute path of the cache file — auditable, gitignored. */
    file: string;
  };
  /**
   * Scan-level trust summary (Mega MVP Master Plan v3.1 §26 WI-3, §6).
   * A MEASUREMENT, not a contract: additive within schemaVersion 1,
   * formulas published in docs/SCORING.md, hard incompleteness ceilings
   * (a summary never claims more certainty than the scan that produced
   * it). Present on every completed scan (absent only on scans whose
   * producer predates this field). Built by
   * src/engine/trust-summary.ts — the single definition site.
   */
  trustSummary?: TrustSummary;
  /**
   * Cross-Rule Evidence Correlation Engine (INTEL-005) conclusions.
   * Produced by `correlateFindings()` after scoring; purely additive —
   * findings are never modified. Present on every completed scan with
   * ≥ 1 finding. Additive within schemaVersion 1.
   */
  correlationConclusions?: Array<{
    conclusionType:
      | "CONVERGENT"
      | "CORROBORATED"
      | "CONTRADICTED"
      | "AMPLIFIED"
      | "INDEPENDENT";
    certainty: "NONE" | "SUPPORTING" | "STRONG";
    corroboration: string;
    sourceCount: number;
    findingIds: string[];
  }>;
  /**
   * Aggregate forensic classifications from the discovered runtime
   * report (plan §10.4, WAVE 5). Present only when a runtime report was
   * ingested and produced ≥1 classified verdict — absent otherwise, so
   * the machine contract's `forensicVerdicts` slot is never fabricated.
   */
  forensicVerdicts?: ForensicVerdictSummary;
  /**
   * Dependency graph metadata (ECO-005). Present when a dependency
   * manifest (package.json, pyproject.toml, pom.xml) was found.
   * Additive within schemaVersion 1.
   */
  dependencyGraph?: {
    /** Number of nodes in the dependency graph. */
    nodes: number;
    /** Number of edges (total dependency references). */
    edges: number;
  };
  /**
   * Monorepo analysis results (ECO-003). Present when --monorepo was
   * requested and multiple packages were found. Additive within
   * schemaVersion 1.
   */
  monorepoAnalysis?: {
    packages: Array<{
      packageName: string;
      path: string;
      findings: number;
      score: number | null;
      verdict: "pass" | "warn" | "fail";
    }>;
    overallScore: number | null;
    overallVerdict: "pass" | "warn" | "fail";
    strategy: "worst-package" | "average" | "configurable";
    blockerPackage?: string;
  };
}

/** Trust summary metric block (plan §6 — measurement, not contract). */
export interface TrustSummary {
  /** Best trust level any finding reached (L2 when none corroborated). */
  level: TrustLevel;
  /** Deterministic composite in [0,1], capped by the incompleteness ceiling. */
  confidence: number;
  /** evidenceBackedDeclarations / analyzedDeclarations. */
  evidenceCoverage: number;
  /** INCONCLUSIVE classifications + scan-level unknowns, over judged. */
  inconclusiveRate: number;
  /**
   * Evidence-weighted measured FP rate over fired rules. Absent when no
   * fired rule is measured OR the fired set mixes measured and
   * unmeasured rules (a mixed average would hide the unknown) — see
   * `provisionalRuleIds`.
   */
  measuredFpOfFiredRules?: number;
  /** Fired rules without a valid measurement — the PROVISIONAL disclosure. */
  provisionalRuleIds: string[];
  /** The incompleteness ceiling that bound confidence (present when < 1). */
  confidenceCeiling?: number;
  /** Which incompleteness factors applied (audit trail for the cap). */
  ceilingReasons: string[];
}

/**
 * Aggregate forensic classifications from a runtime report (plan §10.4,
 * WAVE 5). Present on a ScanResult when a runtime report was ingested
 * and produced at least one classified verdict. `inconclusive` is a
 * first-class outcome — the default when evidence is insufficient — and
 * is also counted inside `byVerdict`.
 */
export interface ForensicVerdictSummary {
  /** Total verdicts carrying a forensic classification. */
  classifications: number;
  /** Classification count per verdict label. */
  byVerdict: Record<string, number>;
  /** INCONCLUSIVE outcome count — a first-class result, not a failure. */
  inconclusive: number;
}
