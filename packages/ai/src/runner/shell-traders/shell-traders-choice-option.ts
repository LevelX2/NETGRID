import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";

import { rolesHaveUnmatchedBreakerRole } from "../../runtime/breaker-role-match";
import { assessShellTradersRigReplacement } from "./shell-traders-plan-signals";
import { shellPreparedMemoryBenefit } from "./shell-traders-hardware";
import { shellTradersTargetValue } from "./shell-traders-action";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;

export function selectedShellTradersStartTurnChoiceOptionId(
  choice: PendingChoice,
  context?: {
    input: AiDecisionInput;
    rolesForCardId: (definitionId: number | undefined) => readonly string[];
  },
): string | undefined {
  const scored = choice.options.flatMap((option) => {
    const counters = delayedInstallRemainingCounters(option);
    if (option.selectable === false || counters === undefined) return [];
    return [
      {
        option,
        counters,
        score: context
          ? shellTradersStartTurnOptionScore(option, counters, context)
          : 0,
        program: option.card?.type === "program",
      },
    ];
  });
  return scored.sort(
    (left, right) =>
      right.score - left.score ||
      left.counters - right.counters ||
      Number(right.program) - Number(left.program) ||
      left.option.label.localeCompare(right.option.label, "de") ||
      left.option.id.localeCompare(right.option.id),
  )[0]?.option.id;
}

function shellTradersStartTurnOptionScore(
  option: PendingChoice["options"][number],
  remainingCounters: number,
  context: {
    input: AiDecisionInput;
    rolesForCardId: (definitionId: number | undefined) => readonly string[];
  },
): number {
  const target = shellTradersChoiceTarget(option, context.input);
  const roles = context.rolesForCardId(target?.definitionId);
  const rig = context.input.playerView.own.rig ?? [];
  const installedRoles = new Set(
    rig.flatMap((card) => context.rolesForCardId(card.definitionId)),
  );
  const completesNow = remainingCounters <= 1;
  const freeMemory = Math.max(
    0,
    (context.input.playerView.own.memoryLimit ?? 0) -
      (context.input.playerView.own.memoryUsed ?? 0),
  );
  const memoryCost = Math.max(0, target?.memoryCost ?? 0);
  const requiresReplacement =
    completesNow && target?.type === "program" && memoryCost > freeMemory;
  const replacement =
    target && completesNow
      ? assessShellTradersRigReplacement({
          input: context.input,
          targetCard: target,
          targetRoles: roles,
          targetValue: shellTradersTargetValue([...roles], remainingCounters),
          targetMemoryCost: memoryCost,
          freeMemory,
          coverageGaps: [],
          coverageBinding: undefined,
          rolesForDefinitionId: context.rolesForCardId,
        })
      : undefined;
  const harmful =
    replacement?.status === "harmful" || replacement?.status === "unknown";
  const memoryBenefit =
    target && completesNow
      ? shellPreparedMemoryBenefit(context.input, target, undefined, option.id)
      : 0;
  return (
    shellTradersTargetValue([...roles], remainingCounters) +
    (rolesHaveUnmatchedBreakerRole(roles, installedRoles) ? 240 : 0) +
    (completesNow && !requiresReplacement ? 80 : 0) +
    memoryBenefit * 300 -
    (harmful ? 600 : 0) -
    Math.min(60, Math.max(0, remainingCounters - 1) * 10)
  );
}

function shellTradersChoiceTarget(
  option: PendingChoice["options"][number],
  input: AiDecisionInput,
): VisibleCard | undefined {
  if (option.card) return option.card;
  const instanceId =
    typeof option.value === "string"
      ? option.value
      : option.id.startsWith("card_")
        ? option.id.slice("card_".length)
        : undefined;
  return input.playerView.specialZones?.setAside.find(
    (card) => card.instanceId === instanceId,
  );
}

function delayedInstallRemainingCounters(
  option: PendingChoice["options"][number],
): number | undefined {
  const value = option.metadata?.delayedInstallRemainingCounters;
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
}
