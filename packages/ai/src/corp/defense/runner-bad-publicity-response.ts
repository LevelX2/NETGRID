import {
  BAD_PUBLICITY_LOSS_THRESHOLD,
  RUNNER_BAD_PUBLICITY_RESPONSE,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

function options(input: AiDecisionInput, action?: LegalAction) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== RUNNER_BAD_PUBLICITY_RESPONSE)
    return undefined;
  const bound = exactCurrentChoiceAction(input, choice);
  if (!bound || (action && action !== bound)) return undefined;
  const alternatives = choice.options.flatMap((o) => {
    const m = o.metadata;
    if (
      o.selectable === false ||
      !m?.targetServerId ||
      !m.targetDefinitionId ||
      typeof m.creditCost !== "number" ||
      !Number.isSafeInteger(m.creditCost) ||
      typeof m.amount !== "number" ||
      !Number.isSafeInteger(m.amount) ||
      typeof m.secondaryAmount !== "number" ||
      !Number.isSafeInteger(m.secondaryAmount) ||
      m.secondaryAmount <= 0 ||
      typeof m.preventionPoolCreditCost !== "number" ||
      !Number.isSafeInteger(m.preventionPoolCreditCost) ||
      (m.optionKind !== "bad_publicity_response_rez" &&
        m.optionKind !== "bad_publicity_response_prevent")
    )
      return [];
    return [
      {
        id: o.id,
        server: m.targetServerId,
        definition: m.targetDefinitionId,
        projected: m.amount,
        prevented: m.secondaryAmount,
        rez: m.optionKind === "bad_publicity_response_rez",
        creditCost: m.creditCost,
        preventionCost: m.preventionPoolCreditCost,
      },
    ];
  });
  const decline = choice.options.find(
    (o) => o.id === "decline" && o.selectable !== false,
  );
  // A protected pass is a complete offer with no target. Never interpret
  // a malformed paid alternative as a forced pass.
  return decline && alternatives.length + 1 === choice.options.length
    ? { choice, action: bound, alternatives, decline }
    : undefined;
}

export function runnerBadPublicityDefenseSignal(
  input: AiDecisionInput,
  candidates: readonly { actionId: string }[],
): CorpGenericDefenseSignal[] {
  const current = options(input);
  if (
    !current ||
    !candidates.some((a) => a.actionId === current.action.actionId)
  )
    return [];
  const sysops = input.playerView.servers
    .flatMap((server) => server.root)
    .filter(
      (card) =>
        card.rezzed && !card.maintenance && card.subtypes?.includes("sysop"),
    ).length;
  const liquid = input.playerView.own.credits;
  const ranked = current.alternatives
    .filter((o) => {
      const preventionCount = Math.max(
        1,
        Math.ceil(
          (o.projected - (BAD_PUBLICITY_LOSS_THRESHOLD - 1)) / o.prevented,
        ),
      );
      const cost = o.rez
        ? o.creditCost + o.preventionCost * preventionCount
        : o.creditCost * preventionCount;
      return (
        o.projected >= BAD_PUBLICITY_LOSS_THRESHOLD &&
        preventionCount <= sysops &&
        cost <= liquid
      );
    })
    .sort(
      (a, b) =>
        Number(a.rez) - Number(b.rez) ||
        a.creditCost - b.creditCost ||
        a.id.localeCompare(b.id),
    );
  const selected = ranked[0];
  const anchor = selected ?? current.alternatives[0];
  return [
    {
      kind: "generic",
      defenseId: "runner-bad-publicity:" + current.choice.choiceId,
      serverId: anchor ? anchor.server : "unknown",
      phase: "resolve_runner_bad_publicity",
      sourceDefinitionIds: anchor ? [anchor.definition] : [],
      actionIds: [current.action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode: selected
        ? "corp_bad_publicity_loss_preventable"
        : "corp_bad_publicity_response_declined",
      choiceResolution: {
        kind: "runner_bad_publicity",
        choiceId: current.choice.choiceId,
        sourceStateVersion: current.choice.stateVersion,
        selectedOptionId: selected?.id ?? current.decline.id,
      },
    },
  ];
}

export function boundRunnerBadPublicityResponse(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const current = options(input, action);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.defend_servers" &&
      instance.executionState === "executor",
  );
  const defense = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const bindings =
    defense?.kind === "defense"
      ? defense.signals?.filter(
          (signal) =>
            signal.kind === "generic" &&
            signal.phase === "resolve_runner_bad_publicity" &&
            signal.actionIds?.length === 1 &&
            signal.actionIds[0] === action.actionId,
        )
      : undefined;
  const selected =
    bindings?.length === 1 ? bindings[0]?.choiceResolution : undefined;
  if (
    !current ||
    selected?.kind !== "runner_bad_publicity" ||
    selected.choiceId !== current.choice.choiceId ||
    selected.sourceStateVersion !== input.playerView.stateVersion ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    (selected.selectedOptionId !== current.decline.id &&
      !current.alternatives.some(
        (option) => option.id === selected.selectedOptionId,
      ))
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Transfer only the exact current Corp Defense bad-publicity response.",
    );
  return [selected.selectedOptionId];
}
