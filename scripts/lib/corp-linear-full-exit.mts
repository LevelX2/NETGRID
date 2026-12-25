import assert from "node:assert/strict";

export function classifyFullExit(summary: {
  terminationKind: "game_result" | "runtime_failure" | "action_limit";
  winner: string;
  replayOk: boolean | null;
  replayErrors: readonly unknown[];
  errors: readonly unknown[];
  runtimeFailures?: readonly { code: string }[];
}) {
  const replay = summary.replayOk === true && summary.replayErrors.length === 0;
  if (!replay)
    return {
      termination: "replay_failure",
      replay,
      winner: null,
      error: "replay_failure",
    } as const;
  if (
    summary.terminationKind === "runtime_failure" ||
    summary.errors.length ||
    summary.runtimeFailures?.length
  )
    return {
      termination: "runtime_failure",
      replay,
      winner: null,
      error: summary.runtimeFailures?.[0]?.code ?? "runtime_failure",
    } as const;
  if (summary.terminationKind === "action_limit")
    return {
      termination: "action_limit",
      replay,
      winner: null,
      error: null,
    } as const;
  assert(
    summary.winner === "corp" || summary.winner === "runner",
    "corp_linear_full:bad_winner",
  );
  return {
    termination: "game_result",
    replay,
    winner: summary.winner,
    error: null,
  } as const;
}
