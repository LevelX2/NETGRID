import type { Task } from "./contracts.ts";
// Only errors emitted by a single SDK turn, its proven input capacity or deadline
// are local. Unknown errors and source/input/lease/evidence failures stay hard
// stops; never infer safety from a provider message or an AGENT_* prefix.
const localWorkerErrorCodes = new Set([
  "AGENT_TURN_FAILED",
  "AGENT_STREAM_ERROR",
  "INCOMPLETE_AGENT_TURN",
  "AGENT_INPUT_TOO_LARGE",
  "TASK_TIMEOUT",
]);
export function localWorkerFailure(task: Task): boolean {
  return (
    task.status === "failed" &&
    task.error !== null &&
    localWorkerErrorCodes.has(task.error.code)
  );
}
export function obsoleteReview(task: Task): boolean {
  return (
    (task.roleId === "review-acceptance" &&
      task.status === "stale" &&
      task.error?.code === "REVIEW_TARGET_CHANGED") ||
    (task.roleId === "set-reviewer" &&
      task.status === "stale" &&
      task.error?.code === "PROJECT_REVIEW_SUPERSEDED" &&
      task.supersededSetReview?.kind === "unplanned_macro_review" &&
      !!task.supersededSetReview.requiredTaskId &&
      !!task.supersededSetReview.requiredInputHash)
  );
}
export const AUTO_SET_REVIEW_OBJECTIVE =
  "Prüfe die Gesamtlinie des Kandidatenpools gegen den Setbrief und die nicht überschriebenen globalen Designvorgaben. Benenne Ergänzung, Lücken, Dopplungen, Funktionskarten, prägende Deckideen und Raritätsstruktur. Prüfe konkrete Setabweichungen an ihrem begründeten Zweck; erfinde keine zusätzlichen Quoten.";
