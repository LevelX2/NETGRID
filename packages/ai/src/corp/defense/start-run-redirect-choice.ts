import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { assessRunStartMovement } from "./run-start-movement-assessment";
import { assessRunStartStateCost } from "./run-start-state-cost-assessment";
import {
  isRunId,
  type AiDecisionInput,
  type LegalAction,
  isBoundChoiceSource,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpRunStartIceMoveTarget } from "../../actions/run-start-ice-move-facts";
import {
  currentRunStartIceStrengthTarget,
  runStartIceStrengthKind,
  type CorpRunStartIceStrengthTarget,
} from "../../actions/run-start-ice-strength-facts";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpRedirectServerExposure } from "./server-exposure";
import {
  currentRunStartIceMoveTarget,
  runStartIceMoveKind,
  runStartIceSwapKind,
} from "../../actions/run-start-ice-move-facts";

type Redirect = Extract<
  NonNullable<CorpGenericDefenseSignal["choiceResolution"]>,
  { kind: "start_run_redirect" }
>;
type IceMove = Extract<
  NonNullable<CorpGenericDefenseSignal["choiceResolution"]>,
  { kind: "start_run_ice_move" }
>;
type IceStrength = Extract<
  NonNullable<CorpGenericDefenseSignal["choiceResolution"]>,
  { kind: "start_run_ice_strength" }
>;
type Option = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>["options"][number];

function quotedDestination(input: AiDecisionInput, option: Option) {
  if (
    typeof option.value !== "string" ||
    option.id !== `redirect_${option.value}`
  )
    return undefined;
  const creditCost = option.metadata?.creditCost;
  if (
    typeof creditCost !== "number" ||
    !Number.isSafeInteger(creditCost) ||
    creditCost < 0
  )
    return undefined;
  const server = input.playerView.servers.find((fort) =>
    visibleInstalledRoot(fort).some((card) => card.instanceId === option.value),
  );
  const card = visibleInstalledRoot(server).find((card) => card.instanceId === option.value);
  if (
    !server ||
    !card?.known ||
    card.rezzed !== true ||
    typeof card.definitionId !== "number" ||
    server.id === input.playerView.run?.attackedServerId
  )
    return undefined;
  return {
    sourceCardInstanceId: option.value,
    sourceDefinitionId: card.definitionId,
    serverId: server.id,
    creditCost,
  };
}

function quotedSpendCap(input: AiDecisionInput, option: Option) {
  const instanceId = option.value;
  if (typeof instanceId !== "string") return undefined;
  const needsRez = option.id === `obfuscated_rez_${instanceId}`;
  if (!needsRez && option.id !== `obfuscated_${instanceId}`) return undefined;
  const fort = input.playerView.servers.find(
    (server) => server.id === input.playerView.run?.attackedServerId,
  );
  const source = [...visibleInstalledRoot(fort), ...(fort?.ice ?? [])].find(
    (card) => card.instanceId === instanceId,
  );
  const cost = option.metadata?.creditCost;
  if (
    !source?.known ||
    source.definitionId === undefined ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    source.rezzed !== !needsRez ||
    option.card?.instanceId !== source.instanceId ||
    option.card.definitionId !== source.definitionId ||
    planningCardByDefinitionId(source.definitionId)?.engine.corpUtility
      ?.kind !== "fort_start_runner_spend_cap" ||
    typeof cost !== "number" ||
    !Number.isSafeInteger(cost) ||
    cost < 0 ||
    (needsRez ? cost > input.playerView.own.credits : cost !== 0) ||
    option.selectable === false
  ) {
    return undefined;
  }
  return { sourceDefinitionId: source.definitionId, needsRez };
}

export function corpStartRunRedirectDefenseChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  allocation: CorpCentralDefenseAllocation | undefined,
  reserve: number,
): CorpGenericDefenseSignal | undefined {
  const { run, pendingChoice: choice } = input.playerView;
  if (
    input.side !== "corp" ||
    !run ||
    !isRunId(run.runId) ||
    !choice ||
    !isBoundChoiceSource(choice.source, "corp.start_of_run_redirect", {
      runId: run.runId,
      serverId: run.attackedServerId,
    }) ||
    choice.side !== "corp" ||
    choice.visibility !== "public" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.stateVersion !== input.playerView.stateVersion
  )
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  if (
    !action ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.actorSide === "corp" &&
        c.stateVersion === choice.stateVersion &&
        c.semanticActionType === "choice.resolve",
    )
  )
    return undefined;
  const pass = choice.options.filter(
    (o) => o.id === "pass" && o.selectable !== false,
  );
  if (pass.length !== 1 || choice.options.length < 2) return undefined;
  const exposure = corpRedirectServerExposure(
    input,
    run.attackedServerId,
    allocation,
  );
  const hasAgendaInHq = input.playerView.own.gripOrHq.some(
    (card) => card.type === "agenda",
  );
  let bestGain = 0;
  let selectedOptionId = pass[0]!.id;
  let target: Redirect["target"];
  let iceMove: CorpRunStartIceMoveTarget | undefined;
  let iceStrength: CorpRunStartIceStrengthTarget | undefined;
  const sources = new Set<number>();
  let spendCapEvidence: string | undefined;
  for (const option of choice.options) {
    if (option.id === "pass") continue;
    if (option.id.startsWith("obfuscated_")) {
      const quote = quotedSpendCap(input, option);
      if (!quote) return undefined;
      sources.add(quote.sourceDefinitionId);
      // The Runner chooses the declaration after the Corp decision. No
      // current quote proves that paying to rez changes the access result.
      // An already rezzed source opens its mandatory declaration on pass.
      if (quote.needsRez)
        spendCapEvidence = "start_run_paid_spend_cap_value_unknown";
      else spendCapEvidence ??= "start_run_spend_cap_already_active";
      continue;
    }
    if (option.metadata?.optionKind === runStartIceStrengthKind) {
      const boost = currentRunStartIceStrengthTarget(
        input.playerView.servers,
        run.attackedServerId,
        option,
      );
      if (!boost || option.selectable === false) return undefined;
      sources.add(boost.sourceDefinitionId);
      const assessment = assessRunStartStateCost(input, option);
      if (!assessment.known) continue;
      const gain = assessment.gain;
      if (gain > bestGain) {
        bestGain = gain;
        selectedOptionId = option.id;
        iceStrength = boost;
        iceMove = undefined;
        target = undefined;
      }
      continue;
    }
    if (
      option.metadata?.optionKind === runStartIceMoveKind ||
      option.metadata?.optionKind === runStartIceSwapKind
    ) {
      const move = currentRunStartIceMoveTarget(
        input.playerView.servers,
        run.attackedServerId,
        option,
      );
      if (!move || option.selectable === false) return undefined;
      sources.add(move.sourceDefinitionId);
      const assessment = assessRunStartMovement(input, option, reserve);
      if (!assessment.known) continue;
      const gain = assessment.gain;
      if (gain > bestGain) {
        bestGain = gain;
        selectedOptionId = option.id;
        iceMove = move;
        iceStrength = undefined;
        target = undefined;
      }
      continue;
    }
    const quote = quotedDestination(input, option);
    if (!quote || option.selectable === false) return undefined;
    sources.add(quote.sourceDefinitionId);
    if (
      input.playerView.own.credits - quote.creditCost < reserve ||
      (run.attackedServerId === "hq" && !hasAgendaInHq)
    )
      continue;
    const gain =
      exposure -
      corpRedirectServerExposure(input, quote.serverId, allocation) -
      quote.creditCost * 250;
    if (gain > bestGain) {
      bestGain = gain;
      selectedOptionId = option.id;
      target = quote;
      iceMove = undefined;
      iceStrength = undefined;
    }
  }
  return {
    kind: "generic",
    defenseId: `start-run-redirect:${choice.choiceId}`,
    serverId: target ? target.serverId : run.attackedServerId,
    phase: "resolve_run_redirect",
    sourceDefinitionIds: [...sources],
    actionIds: [action.actionId],
    urgent: true,
    value: 1000 + bestGain,
    evidenceCode:
      selectedOptionId === pass[0]!.id && spendCapEvidence
        ? spendCapEvidence
        : "start_run_redirect_owned_by_corp_defend_servers",
    choiceResolution: iceStrength
      ? {
          kind: "start_run_ice_strength",
          choiceId: choice.choiceId,
          sourceStateVersion: choice.stateVersion,
          runId: run.runId,
          originalServerId: run.attackedServerId,
          selectedOptionId,
          target: iceStrength,
        }
      : iceMove
        ? {
            kind: "start_run_ice_move",
            choiceId: choice.choiceId,
            sourceStateVersion: choice.stateVersion,
            runId: run.runId,
            originalServerId: run.attackedServerId,
            selectedOptionId,
            target: iceMove,
          }
        : {
            kind: "start_run_redirect",
            choiceId: choice.choiceId,
            sourceStateVersion: choice.stateVersion,
            runId: run.runId,
            originalServerId: run.attackedServerId,
            selectedOptionId,
            ...(target ? { target } : {}),
          },
  };
}

function boundStartRunRedirectOption(
  input: AiDecisionInput,
  action: LegalAction,
  resolution: Redirect | IceMove | IceStrength,
): string | undefined {
  const { run, pendingChoice: choice } = input.playerView;
  if (
    !choice ||
    input.side !== "corp" ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !run ||
    run.runId !== resolution.runId ||
    run.attackedServerId !== resolution.originalServerId ||
    !isBoundChoiceSource(choice.source, "corp.start_of_run_redirect", {
      runId: run.runId,
      serverId: run.attackedServerId,
    }) ||
    choice.choiceId !== resolution.choiceId ||
    choice.stateVersion !== resolution.sourceStateVersion ||
    choice.stateVersion !== input.playerView.stateVersion ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId
  )
    return undefined;
  const option = choice.options.find(
    (o) => o.id === resolution.selectedOptionId && o.selectable !== false,
  );
  if (!option) return undefined;
  if (resolution.kind === "start_run_ice_strength") {
    const current = currentRunStartIceStrengthTarget(
      input.playerView.servers,
      run.attackedServerId,
      option,
    );
    return current &&
      Object.entries(resolution.target).every(
        ([key, value]) =>
          current[key as keyof CorpRunStartIceStrengthTarget] === value,
      )
      ? option.id
      : undefined;
  }
  if (resolution.kind === "start_run_ice_move") {
    const current = currentRunStartIceMoveTarget(
      input.playerView.servers,
      run.attackedServerId,
      option,
    );
    return current &&
      Object.keys(current).length === Object.keys(resolution.target).length &&
      Object.entries(resolution.target).every(
        ([key, value]) =>
          current[key as keyof CorpRunStartIceMoveTarget] === value,
      )
      ? option.id
      : undefined;
  }
  if (!resolution.target) return option.id === "pass" ? option.id : undefined;
  const quote = quotedDestination(input, option);
  return quote &&
    quote.sourceCardInstanceId === resolution.target.sourceCardInstanceId &&
    quote.sourceDefinitionId === resolution.target.sourceDefinitionId &&
    quote.serverId === resolution.target.serverId &&
    quote.creditCost === resolution.target.creditCost
    ? option.id
    : undefined;
}

export function planBoundStartRunRedirectSelection(
  input: AiDecisionInput,
  action: LegalAction,
  moduleState: unknown,
) {
  const state = moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  if (state?.kind !== "defense") return undefined;
  const matches = state.signals?.filter(
    (s) =>
      s.kind === "generic" &&
      s.phase === "resolve_run_redirect" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId &&
      [
        "start_run_redirect",
        "start_run_ice_move",
        "start_run_ice_strength",
      ].includes(s.choiceResolution?.kind ?? ""),
  );
  const resolution =
    matches?.length === 1 ? matches[0]?.choiceResolution : undefined;
  if (
    resolution?.kind !== "start_run_redirect" &&
    resolution?.kind !== "start_run_ice_move" &&
    resolution?.kind !== "start_run_ice_strength"
  )
    return undefined;
  const id = boundStartRunRedirectOption(input, action, resolution);
  return id
    ? { choiceId: resolution.choiceId, selectedOptionIds: [id] }
    : undefined;
}
