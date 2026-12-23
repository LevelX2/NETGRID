import {
  isChoiceSourceOf,
  bindChoiceSource,
  readChoiceBindings,
} from "@netgrid/shared";
import type {
  GameState,
  PlayerView,
  RunnerDelayedInstallHardwareQuote,
} from "@netgrid/shared";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { getLegalActions } from "../legal-actions";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionTransitionForQuote,
} from "../action-quote-projection";
import { definitionFor } from "../state/card-server-lookup";

/** The same paid/free transition as execution, before new observations or choices. */
export function quoteRunnerDelayedInstallHardware(
  state: GameState,
  view: PlayerView,
): RunnerDelayedInstallHardwareQuote[] {
  if (view.side !== "runner") return [];
  const choice = isChoiceSourceOf(
    view.pendingChoice?.source,
    "runner_start.delayed_install",
  )
    ? view.pendingChoice
    : undefined;
  const requests = view.legalActions
    .flatMap((action) => {
      if (
        action.payload?.delayedInstallAbility === "remove_shell_counter" &&
        action.payload.remainingCountersBefore === 1
      )
        return [
          {
            action,
            target: String(action.payload.targetCardId),
            source: action.source,
            optionId: undefined as string | undefined,
          },
        ];
      const sourceCardId = readChoiceBindings(
        choice?.source,
        "runner_start.delayed_install",
      )?.sourceCardId;
      if (choice && sourceCardId && action.type === "resolve_choice")
        return choice.options
          .filter(
            (o) =>
              o.selectable !== false &&
              o.metadata?.delayedInstallRemainingCounters === 1,
          )
          .map((o) => ({
            action,
            target: String(o.value),
            source: sourceCardId,
            optionId: o.id,
          }));
      return [];
    })
    .filter((r) =>
      view.specialZones?.setAside.some(
        (c) => c.known && c.type === "hardware" && c.instanceId === r.target,
      ),
    );
  if (!requests.length) return [];
  if (view.stateVersion !== state.stateVersion)
    throw Error("stale_delayed_install_hardware_view");
  const current = new Map(
    getLegalActions(state, "runner").map((a) => [a.actionId, a]),
  );
  return requests.map((r) => {
    const action = current.get(r.action.actionId);
    const bound =
      r.optionId !== undefined
        ? action?.type === "resolve_choice" &&
          choice?.choiceId === state.pendingChoice?.choiceId &&
          state.pendingChoice?.source ===
            bindChoiceSource("runner_start.delayed_install", {
              sourceCardId: r.source,
              stateVersion: state.stateVersion,
            }) &&
          action.choiceRequirements?.[0]?.choiceId === choice?.choiceId &&
          state.pendingChoice?.options.some(
            (o) =>
              o.id === r.optionId &&
              o.value === r.target &&
              o.selectable !== false,
          )
        : action?.type === "trigger_ability" &&
          action.source === r.source &&
          action.payload?.delayedInstallAbility === "remove_shell_counter" &&
          action.payload.targetCardId === r.target &&
          action.payload.remainingCountersBefore === 1;
    if (
      !action ||
      !bound ||
      !state.runner.rig.resources.includes(r.source) ||
      !state.specialZones?.setAside.includes(r.target) ||
      state.cardInstances[r.target]?.counters?.shell !== 1 ||
      definitionFor(state, r.target).type !== "hardware"
    )
      throw Error("invalid_delayed_install_hardware_source");
    const after = projectLegalActionTransitionForQuote(
      state,
      action,
      r.optionId
        ? { choiceId: choice!.choiceId, selectedOptionIds: [r.optionId] }
        : undefined,
    ).state;
    const complete =
      !after.pendingChoice &&
      after.runner.rig.hardware.includes(r.target) &&
      !installationQuotePrivateBoundaryCrossed(state, after, r.target);
    return {
      stateVersion: state.stateVersion,
      actionId: action.actionId,
      sourceCardInstanceId: r.source,
      targetCardInstanceId: r.target,
      ...(r.optionId ? { optionId: r.optionId } : {}),
      outcome: complete ? ("complete" as const) : ("boundary" as const),
      ...(complete ? { memoryLimitAfter: runnerMemoryLimit(after) } : {}),
    };
  });
}
