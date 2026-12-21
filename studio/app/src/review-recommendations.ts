import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Ajv } from "ajv";
import { projectSets } from "./card-editions.ts";
import { hash } from "./sources.ts";
import type { State, StudioStore } from "./store.ts";
import type { Command, Finding } from "./contracts.ts";
import { ensure, textValue, reviewCopySchema } from "./validation.ts";

type ReviewEdits = Record<string, Required<Omit<Finding, "severity">>>;
const validEdits = new Ajv().compile<ReviewEdits>({
  type: "object",
  propertyNames: { pattern: "^[a-f0-9]{64}$" },
  additionalProperties: reviewCopySchema,
});
// Editing a recommendation never changes its underlying evidence or its decision key.
export function loadReviewEdits(directory: string): ReviewEdits {
  const file = path.join(directory, "review-edits.json");
  if (!existsSync(file)) return {};
  const data: unknown = JSON.parse(readFileSync(file, "utf8"));
  ensure(
    validEdits(data),
    "INVALID_REVIEW_EDITS",
    "Ungültige redaktionelle Fassung in " +
      file +
      " · " +
      JSON.stringify(validEdits.errors),
    422,
  );
  return data;
}

export type ReviewDecision =
  | { status: "deferred" | "dismissed" }
  | { status: "design" | "production"; orderId: string };

export function reviewRecommendations(state: State) {
  const completed = new Map(
    [state.run, ...(state.previousRuns ?? [])].flatMap((run) =>
      run?.assessment && run.status === "review_ready"
        ? [[run.id, run.assessment] as const]
        : [],
    ),
  );
  if (!completed.size) return [];
  return state.tasks.flatMap((task) => {
    const assessment = completed.get(task.runId);
    if (
      !assessment ||
      task.roleId !== "coordinator" ||
      task.status !== "accepted" ||
      !task.result
    )
      return [];
    return task.result.findings.map((finding, index) => {
      const id = hash(
        JSON.stringify([
          task.runId,
          task.id,
          task.inputHash,
          task.attempt,
          index,
          finding,
        ]),
      );
      return {
        id,
        runId: task.runId,
        taskId: task.id,
        setId: assessment.setId,
        index,
        category: finding.category,
        ...(state.recommendationDecisions?.[id] ?? { status: "open" as const }),
      };
    });
  });
}

export function prepareRecommendation(
  store: Pick<StudioStore, "event" | "basicDesignState" | "workflow">,
  state: State,
  command: Command["command"],
  p: Record<string, unknown>,
) {
  const item = reviewRecommendations(state).find(
    (row) => row.id === p.recommendationId,
  );
  ensure(
    item && item.status !== "design" && item.status !== "production",
    "RECOMMENDATION_CHANGED",
    "Die Empfehlung fehlt oder wurde bereits übergeben.",
    409,
  );
  const decisions = (state.recommendationDecisions ??= {});
  if (command === "decide_recommendation") {
    const status = p.status;
    ensure(
      item.status === "open"
        ? status === "deferred" || status === "dismissed"
        : status === "open",
      "INVALID_RECOMMENDATION_DECISION",
      "Diese Entscheidung ist für die Empfehlung nicht möglich.",
      422,
    );
    if (status === "open") delete decisions[item.id];
    else if (status === "deferred" || status === "dismissed")
      decisions[item.id] = { status };
    store.event(
      "review.decision",
      item.taskId,
      item.category +
        " · " +
        (status === "open"
          ? "Wieder geöffnet"
          : status === "deferred"
            ? "Zurückgestellt"
            : "Verworfen"),
    );
    return;
  }
  const data = store.basicDesignState();
  ensure(
    item.status === "open" &&
      (command === "start_basic_design" ||
        command === "approve_basic_design_card") &&
      typeof p.setId === "string" &&
      projectSets(data, store.workflow()?.projectId).get(p.setId) ===
        item.setId &&
      !data.sessions.some((o) => o.set.id === p.setId && o.set.originalImport),
    "RECOMMENDATION_SCOPE",
    "Eine offene Empfehlung benötigt ein passendes Designprojekt im geprüften Set.",
    409,
  );
  const design = command === "start_basic_design";
  if (design) {
    textValue(p.directives, "Direktiven", 12000);
    textValue(p.edition, "Kartenstand", 64);
  }
  return (orderId: string | null | undefined) => {
    ensure(orderId, "RECOMMENDATION_ORDER_MISSING", "Folgeauftrag fehlt.", 500);
    decisions[item.id] = { status: design ? "design" : "production", orderId };
    store.event(
      "review.handoff",
      item.taskId,
      item.category + (design ? " · Grunddesign " : " · Umsetzung ") + orderId,
    );
  };
}
