import { isBoundChoiceSource } from "@netgrid/shared";
import type {
  AiDecisionInput,
  RunnerDelayedInstallHardwareQuote,
  VisibleCard,
} from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

type Context = Pick<AiDecisionInput, "side" | "playerView" | "legalActions">;

export function sanitizeShellHardwareQuotes(
  input: Context,
  quotes: readonly RunnerDelayedInstallHardwareQuote[],
): RunnerDelayedInstallHardwareQuote[] {
  return quotes.map((q) => {
    const action = input.legalActions.find((a) => a.actionId === q.actionId);
    const choice = input.playerView.pendingChoice;
    const target = input.playerView.specialZones?.setAside.find(
      (c) => c.instanceId === q.targetCardInstanceId,
    );
    const bound =
      q.optionId !== undefined
        ? action?.type === "resolve_choice" &&
          choice?.side === "runner" &&
          choice.kind === "select_cards" &&
          choice.stateVersion === q.stateVersion &&
          isBoundChoiceSource(choice.source, "runner_start.delayed_install", {
            sourceCardId: q.sourceCardInstanceId,
            stateVersion: q.stateVersion,
          }) &&
          action.choiceRequirements?.[0]?.choiceId === choice.choiceId &&
          choice.options.some(
            (o) =>
              o.id === q.optionId &&
              o.value === q.targetCardInstanceId &&
              o.selectable !== false &&
              o.metadata?.delayedInstallRemainingCounters === 1,
          )
        : action?.type === "trigger_ability" &&
          action.source === q.sourceCardInstanceId &&
          action.payload?.remainingCountersBefore === 1 &&
          action.payload?.targetCardId === q.targetCardInstanceId &&
          action.payload?.delayedInstallAbility === "remove_shell_counter";
    if (
      input.side !== "runner" ||
      q.stateVersion !== input.playerView.stateVersion ||
      !action ||
      action.side !== "runner" ||
      action.expiresAtStateVersion !== q.stateVersion ||
      action.timingPoint !== input.playerView.timingPoint ||
      !bound ||
      !target?.known ||
      target.type !== "hardware" ||
      target.counters?.shell !== 1 ||
      !input.playerView.own.rig?.some(
        (c) => c.known && c.instanceId === q.sourceCardInstanceId,
      ) ||
      (q.outcome !== "complete" && q.outcome !== "boundary") ||
      (q.outcome === "complete" &&
        (!Number.isSafeInteger(q.memoryLimitAfter) || q.memoryLimitAfter! < 0))
    )
      throw new PlanResolutionFailure("invalid_player_view_card_projection", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((a) => a.type),
        owner: "rules_contract",
        removalCondition:
          "Bind the native delayed hardware quote to its current action, option and visible target.",
      });
    return {
      stateVersion: q.stateVersion,
      actionId: q.actionId,
      sourceCardInstanceId: q.sourceCardInstanceId,
      targetCardInstanceId: q.targetCardInstanceId,
      ...(q.optionId ? { optionId: q.optionId } : {}),
      outcome: q.outcome,
      ...(q.outcome === "complete"
        ? { memoryLimitAfter: q.memoryLimitAfter! }
        : {}),
    };
  });
}

/** Value only capacity for a concrete prepared program deficit. */
export function shellPreparedMemoryBenefit(
  input: AiDecisionInput,
  target: VisibleCard,
  actionId?: string,
  optionId?: string,
): number {
  if (target.type !== "hardware" || target.counters?.shell !== 1) return 0;
  const { memoryUsed, memoryLimit } = input.playerView.own;
  if (
    memoryUsed === undefined ||
    memoryLimit === undefined ||
    !Number.isSafeInteger(memoryUsed) ||
    !Number.isSafeInteger(memoryLimit) ||
    memoryUsed < 0 ||
    memoryLimit < 0
  )
    throw hardwareProjectionFailure(
      input,
      "Provide the current native Runner memory usage and capacity.",
    );
  const deficit = Math.max(
    0,
    ...(input.playerView.specialZones?.setAside ?? [])
      .filter(
        (c) => c.known && c.type === "program" && (c.counters?.shell ?? 0) > 0,
      )
      .map((c) => {
        if (
          c.memoryCost === undefined ||
          !Number.isSafeInteger(c.memoryCost) ||
          c.memoryCost < 0
        )
          throw hardwareProjectionFailure(
            input,
            "Provide the native memory cost of each visible prepared program.",
          );
        return memoryUsed + c.memoryCost - memoryLimit;
      }),
  );
  if (deficit === 0) return 0;
  const quotes = sanitizeShellHardwareQuotes(
    input,
    input.runnerDelayedInstallHardwareQuotes ?? [],
  );
  const quote = quotes.find(
    (q) =>
      q.targetCardInstanceId === target.instanceId &&
      (actionId === undefined || q.actionId === actionId) &&
      q.optionId === optionId,
  );
  if (!quote) {
    throw hardwareProjectionFailure(
      input,
      "Provide the current native completion and capacity facts for this prepared hardware action or option.",
    );
  }
  if (quote.outcome !== "complete") return 0;
  return Math.min(deficit, Math.max(0, quote.memoryLimitAfter! - memoryLimit));
}

function hardwareProjectionFailure(input: Context, removalCondition: string) {
  return new PlanResolutionFailure("invalid_player_view_card_projection", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((a) => a.type),
    owner: "rules_contract",
    removalCondition,
  });
}
