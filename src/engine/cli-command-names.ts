/**
 * The v7 PUBLIC command surface.
 *
 * Six verbs plus two implicit ones. ADR 0015's thesis is that a tool nobody can
 * hold in their head never gets used: the previous surface had sixteen
 * dispatchable verbs at the root, and the product's one sentence was buried
 * behind them.
 *
 * Everything else is still reachable — `mjolnir internal <verb>` — but it is
 * not part of the promise, not listed in the root help, and not documented as a
 * user-facing page. A verb moves back into this list only when it has a page a
 * new user can act on.
 *
 * `help` and `--version` are implicit and are listed so the CLI-contract gate
 * has one row per dispatchable name.
 */
export const CLI_COMMAND_NAMES = [
  "scan",
  "ci",
  "fix",
  "explain",
  "handoff",
  "mcp",
  "internal",
  "help",
] as const;

export const CLI_NON_SCAN_COMMANDS: ReadonlySet<string> = new Set(
  CLI_COMMAND_NAMES.filter((command) => command !== "scan"),
);

/** The internal-only verbs, reachable as `mjolnir internal <verb>`. */
export const INTERNAL_COMMAND_NAMES = [
  "doctor",
  "policy",
  "analyze",
  "stats",
  "share",
  "install",
  "contract-verify",
  "suppression-gate",
  "evidence-graph",
] as const;

export const INTERNAL_COMMAND_NAMES_SET: ReadonlySet<string> = new Set(
  INTERNAL_COMMAND_NAMES,
);
