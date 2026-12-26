import type {
  EventModificationCandidate,
  EventModificationWindow,
  GameState,
  ImminentEvent,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";
import { hasFacedownRunnerResource, holdsEmptyWindows } from "../window-hold";
import { damageTypePayload, numberPayload } from "./damage-runtime-context";

// Look up the public rules once. A concealed installation can be any such
// resource. Do not inspect its actual text or manufacture a payable ability.
const hiddenResources = CARD_IMPLEMENTATIONS.filter(({ cardDefinitionId }) => {
  const card = CARD_DEFINITIONS_BY_ID[cardDefinitionId];
  return card?.type === "resource" && card.subtypes?.includes("hidden");
});
const damage = hiddenResources.flatMap(
  (card) => card.damagePreventionSources ?? [],
);
const tags = hiddenResources.flatMap((card) => card.tagPreventionSources ?? []);

function protectedPriorities(state: GameState, event: ImminentEvent) {
  if (!hasFacedownRunnerResource(state)) return [];
  const order = new Set<number>();
  if (
    event.eventType === "damage" &&
    event.payload.cannotBePrevented !== true
  ) {
    const type = damageTypePayload(event);
    for (const source of damage) {
      if (
        source.application !== "automatic" &&
        source.damageTypes.includes(type)
      )
        order.add(source.priority);
    }
  } else if (event.eventType === "add_tag") {
    for (const source of tags) {
      if (source.activeOnlyDuring === "during_run" && !state.run) continue;
      if (
        source.activeOnlyDuring === "own_run" &&
        (!state.run || state.activeSide !== "runner")
      )
        continue;
      order.add(source.priority);
    }
  }
  return [...order].sort((a, b) => a - b);
}

export function awaitingRunnerPass(
  window: Pick<
    EventModificationWindow,
    "candidates" | "protectedRunnerPriorities"
  >,
) {
  const priority = window.protectedRunnerPriorities?.[0];
  const first = window.candidates[0];
  return priority !== undefined && (!first || priority < first.priority);
}

// A pass consumes one priority, including all real options at that priority.
// The Corp can act before a Runner at the same priority.
function afterStage(previous: EventModificationWindow) {
  const remaining = previous.protectedRunnerPriorities;
  if (!remaining) return [];
  if (
    previous.side === "runner" &&
    (awaitingRunnerPass(previous) ||
      remaining[0] === previous.candidates[0]?.priority)
  )
    return remaining.slice(1);
  return remaining;
}

export type ModificationStage =
  | "opening"
  | "recalculated"
  | EventModificationWindow
  | { repeatFrom: EventModificationCandidate };

export function modificationWindow(
  state: GameState,
  event: ImminentEvent,
  sorted: EventModificationCandidate[],
  stage: ModificationStage,
): EventModificationWindow | undefined {
  // Spending one marker can leave others usable at this same stage.
  // Do not reopen an earlier Corp payment or an earlier protected pass.
  if (typeof stage !== "string" && "repeatFrom" in stage) {
    const from = stage.repeatFrom;
    sorted = sorted.filter(
      (c) =>
        c.priority > from.priority ||
        (c.priority === from.priority &&
          c.controller.localeCompare(from.controller) >= 0),
    );
  }
  const hold =
    holdsEmptyWindows(state, "runner") &&
    event.affectedSide === "runner" &&
    numberPayload(event, "amount") > 0 &&
    (event.eventType === "damage" ||
      event.eventType === "add_tag" ||
      event.eventType === "runner_installed_trash");
  if (!sorted.length && !hold) return;
  const first = sorted[0];
  const priorities =
    !hold ||
    first?.kind === "increase" ||
    first?.tagAvoidanceBypassCostPerTag !== undefined
      ? []
      : typeof stage === "string"
        ? protectedPriorities(state, event)
        : "repeatFrom" in stage
          ? protectedPriorities(state, event).filter(
              (p) => p >= stage.repeatFrom.priority,
            )
          : afterStage(stage);
  if (!first && !priorities.length && stage !== "opening") return;
  const sequence = {
    candidates: sorted,
    ...(priorities.length ? { protectedRunnerPriorities: priorities } : {}),
  };
  const active = awaitingRunnerPass(sequence) ? undefined : first;
  const windowId = state.stateVersion + 1;
  return {
    windowId,
    eventId: event.eventId,
    eventType: event.eventType,
    kind: active?.kind ?? (event.eventType === "add_tag" ? "avoid" : "prevent"),
    side: active?.controller ?? "runner",
    ...sequence,
    createdAtStateVersion: windowId,
    optional: active?.optional ?? true,
  };
}
