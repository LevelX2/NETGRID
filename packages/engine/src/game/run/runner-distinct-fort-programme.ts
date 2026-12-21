import {
  availableRunnerRunStartCredits,
  runDurationPaymentHost,
} from "./run-duration-payment";
import type { GameState, LegalAction, ServerId } from "@netgrid/shared";
import { evaluateRunStartEligibility } from "./run-start-eligibility";
import {
  runStartTaxForCorpRootAssets,
  runStartCreditLossForServer,
} from "./run-start-cost-facts";
import {
  connectionProgrammeRule,
  FORFEIT_DISTINCT_FORT_PROGRAMME,
  RUNNER_DISTINCT_FORT_PROGRAMME,
} from "../turn/runner-connection-programme";

type Fort = Exclude<ServerId, "new_remote">;
type Build = (
  state: GameState,
  side: "runner",
  type: "start_run" | "trigger_ability",
  label: string,
  source: LegalAction["source"],
  costs: LegalAction["costs"],
  payload?: LegalAction["payload"],
) => LegalAction;

function distinctForts(state: GameState, used: readonly Fort[] = []) {
  return state.corp.servers.filter(
    (server) =>
      !used.includes(server.id) &&
      evaluateRunStartEligibility(state, server.id).allowed,
  );
}

function canFundFirstRun(state: GameState, activationCost: number): boolean {
  return (
    availableRunnerRunStartCredits(runDurationPaymentHost(state)) -
      activationCost >=
    runStartTaxForCorpRootAssets(state).amount
  );
}

function programme(state: GameState) {
  return state.runnerTurnFlags?.distinctFortRunSequence;
}

export function runnerDistinctFortProgrammeActions(
  state: GameState,
  build: Build,
): LegalAction[] {
  if (
    programme(state) ||
    state.runnerTurnFlags?.pendingSequences?.length ||
    state.runnerTurnFlags?.successfulRunExtraRunPending ||
    state.runner.clicks < 2 ||
    state.runner.credits < 1 ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.run
  )
    return [];
  const count = distinctForts(state).length;
  return state.runner.rig.resources.flatMap((sourceId) => {
    const offer = connectionProgrammeRule(state, sourceId);
    if (
      !offer ||
      count < offer.rule.runActions ||
      !canFundFirstRun(state, offer.rule.playCredits) ||
      state.runnerTurnFlags?.distinctFortRunSequenceUsedDefinitions?.includes(
        offer.definitionId,
      )
    )
      return [];
    const result = build(
      state,
      "runner",
      "trigger_ability",
      "Drei Runs auf verschiedenen Forts",
      sourceId,
      [{ clicks: offer.rule.playClicks, credits: offer.rule.playCredits }],
      {
        runnerAbility: RUNNER_DISTINCT_FORT_PROGRAMME,
        cardId: sourceId,
        sourceDefinitionId: offer.definitionId,
        distinctFortRunEligibleCount: count,
        distinctFortRunGrant: offer.rule.runActions,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: offer.rule.capabilityKey,
        cardImplementationAbilityId: offer.abilityId,
      },
    );
    result.abilityRef = {
      sourceCardInstanceId: sourceId,
      sourceAbilityId: offer.abilityId,
    };
    return [result];
  });
}

export function activateRunnerDistinctFortProgramme(
  state: GameState,
  action: LegalAction,
  spendClick: () => void,
  spendCredits: (amount: number) => void,
): void {
  const sourceId = String(action.source);
  const rule = connectionProgrammeRule(state, sourceId);
  const quote = action.payload;
  const flags = state.runnerTurnFlags;
  const count = distinctForts(state).length;
  if (
    !flags ||
    !rule ||
    !quote ||
    programme(state) ||
    flags.pendingSequences?.length ||
    flags.successfulRunExtraRunPending ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    action.side !== "runner" ||
    action.type !== "trigger_ability" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.abilityRef?.sourceCardInstanceId !== sourceId ||
    !("sourceAbilityId" in action.abilityRef) ||
    action.abilityRef.sourceAbilityId !== rule.abilityId ||
    quote.runnerAbility !== RUNNER_DISTINCT_FORT_PROGRAMME ||
    quote.cardId !== sourceId ||
    quote.sourceDefinitionId !== rule.definitionId ||
    quote.cardImplementationAbilityId !== rule.abilityId ||
    quote.cardImplementationAbilityKey !== rule.rule.capabilityKey ||
    quote.distinctFortRunEligibleCount !== count ||
    count < rule.rule.runActions ||
    !canFundFirstRun(state, rule.rule.playCredits) ||
    quote.distinctFortRunGrant !== rule.rule.runActions ||
    flags.distinctFortRunSequenceUsedDefinitions?.includes(rule.definitionId) ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== rule.rule.playClicks ||
    action.costs[0]?.credits !== rule.rule.playCredits ||
    state.runner.clicks < rule.rule.playClicks ||
    state.runner.credits < rule.rule.playCredits
  )
    throw Error("runner_distinct_fort_programme_activation_unbound");
  for (let i = 0; i < rule.rule.playClicks; i++) spendClick();
  spendCredits(rule.rule.playCredits);
  flags.distinctFortRunSequence = {
    sourceCardId: sourceId,
    sourceDefinitionId: rule.definitionId,
    turnSerial: state.turnSerial ?? 0,
    activationStateVersion: state.stateVersion + 1,
    usedServerIds: [],
  };
  flags.distinctFortRunSequenceUsedDefinitions = [
    ...(flags.distinctFortRunSequenceUsedDefinitions ?? []),
    rule.definitionId,
  ];
  action.payload = {
    ...quote,
    distinctFortRunProgrammeStage: "opened",
    distinctFortRunRemaining: rule.rule.runActions,
  };
}

export function forcedRunnerDistinctFortProgrammeActions(
  state: GameState,
  build: Build,
  availableRunCredits: number,
): LegalAction[] | undefined {
  const current = programme(state);
  if (!current) return;
  const rule = connectionProgrammeRule(state, current.sourceCardId, false);
  if (!rule) throw Error("runner_distinct_fort_programme_missing_source");
  const remaining = rule.rule.runActions - current.usedServerIds.length;
  const tax = runStartTaxForCorpRootAssets(state);
  const reachable =
    availableRunCredits >= tax.amount
      ? distinctForts(state, current.usedServerIds)
      : [];
  const base = {
    sourceDefinitionId: rule.definitionId,
    distinctFortRunRemaining: remaining,
    distinctFortRunOriginVersion: current.activationStateVersion,
  };
  if (!reachable.length)
    return [
      build(
        state,
        "runner",
        "trigger_ability",
        "Nicht durchführbare Runs verfallen lassen",
        "game_rule",
        [],
        {
          ...base,
          runnerAbility: FORFEIT_DISTINCT_FORT_PROGRAMME,
        },
      ),
    ];
  return reachable.map((server) => {
    const loss = runStartCreditLossForServer(state, server.id);
    return build(
      state,
      "runner",
      "start_run",
      `Sequenz-Run auf ${server.label}`,
      "game_rule",
      tax.amount > 0 ? [{ credits: tax.amount }] : [],
      {
        ...base,
        serverId: server.id,
        distinctFortRunSequenceRun: true,
        bonusRunNoClick: true,
        restrictedActionGrantActionType: "start_run",
        restrictedActionGrantCostProfile: "no_click",
        restrictedActionGrantRemainingActions: remaining,
        ...(tax.amount > 0
          ? {
              runStartTaxCredits: tax.amount,
              runStartTaxSourceDefinitionIds: tax.sourceDefinitionIds.join(","),
            }
          : {}),
        ...(loss.amount > 0
          ? {
              runStartLossCredits: loss.amount,
              runStartLossSourceDefinitionIds:
                loss.sourceDefinitionIds.join(","),
            }
          : {}),
      },
    );
  });
}

function requireCurrentRunProgramme(state: GameState, action: LegalAction) {
  const current = programme(state);
  const rule =
    current && connectionProgrammeRule(state, current.sourceCardId, false);
  const p = action.payload;
  if (
    !current ||
    !rule ||
    !p ||
    current.turnSerial !== (state.turnSerial ?? 0) ||
    current.sourceDefinitionId !== rule.definitionId ||
    action.side !== "runner" ||
    action.source !== "game_rule" ||
    p.sourceDefinitionId !== current.sourceDefinitionId ||
    p.distinctFortRunOriginVersion !== current.activationStateVersion ||
    p.distinctFortRunRemaining !==
      rule.rule.runActions - current.usedServerIds.length
  )
    throw Error("runner_distinct_fort_programme_continuation_unbound");
  return { current, rule, p };
}

export function assertRunnerDistinctFortProgrammeRun(
  state: GameState,
  action: LegalAction,
  serverId: Fort,
): boolean {
  const claimed = action.payload?.distinctFortRunSequenceRun === true;
  if (!programme(state) && !claimed) return false;
  const { current, p } = requireCurrentRunProgramme(state, action);
  if (
    !claimed ||
    action.type !== "start_run" ||
    p.bonusRunNoClick !== true ||
    !distinctForts(state, current.usedServerIds).some((s) => s.id === serverId)
  )
    throw Error("runner_distinct_fort_programme_target_unavailable");
  return true;
}

export function consumeRunnerDistinctFortProgrammeRun(
  state: GameState,
  action: LegalAction,
  serverId: Fort,
) {
  const { current, rule, p } = requireCurrentRunProgramme(state, action);
  current.usedServerIds.push(serverId);
  const remaining = rule.rule.runActions - current.usedServerIds.length;
  if (!remaining) delete state.runnerTurnFlags!.distinctFortRunSequence;
  action.payload = {
    ...p,
    distinctFortRunProgrammeStage: "run_started",
    distinctFortRunRemaining: remaining,
    distinctFortRunServerId: serverId,
    distinctFortRunOrdinal: current.usedServerIds.length,
  };
}

export function forfeitRunnerDistinctFortProgramme(
  state: GameState,
  action: LegalAction,
  availableRunCredits: number,
) {
  const { current, rule, p } = requireCurrentRunProgramme(state, action);
  if (
    state.phase !== "runner_action_phase" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    action.type !== "trigger_ability" ||
    p.runnerAbility !== FORFEIT_DISTINCT_FORT_PROGRAMME ||
    action.costs.length ||
    (availableRunCredits >= runStartTaxForCorpRootAssets(state).amount &&
      distinctForts(state, current.usedServerIds).length)
  )
    throw Error("runner_distinct_fort_programme_can_still_continue");
  delete state.runnerTurnFlags!.distinctFortRunSequence;
  action.payload = {
    ...p,
    distinctFortRunProgrammeStage: "forfeited",
    distinctFortRunForfeited:
      rule.rule.runActions - current.usedServerIds.length,
    distinctFortRunRemaining: 0,
  };
}

export function validRunnerDistinctFortProgramme(state: GameState): boolean {
  const receipt = programme(state);
  if (!receipt) return true;
  const bound = connectionProgrammeRule(state, receipt.sourceCardId, false);
  return (
    !!bound &&
    receipt.sourceDefinitionId === bound.definitionId &&
    receipt.turnSerial === (state.turnSerial ?? 0) &&
    state.runnerTurnFlags?.distinctFortRunSequenceUsedDefinitions?.includes(
      bound.definitionId,
    ) === true &&
    Number.isSafeInteger(receipt.activationStateVersion) &&
    receipt.activationStateVersion > 0 &&
    receipt.activationStateVersion <= state.stateVersion &&
    Array.isArray(receipt.usedServerIds) &&
    receipt.usedServerIds.length < bound.rule.runActions &&
    receipt.usedServerIds.length === new Set(receipt.usedServerIds).size &&
    receipt.usedServerIds.every(
      (id) =>
        id === "hq" ||
        id === "rd" ||
        id === "archives" ||
        /^r[1-9]\d*$/.test(id),
    )
  );
}
