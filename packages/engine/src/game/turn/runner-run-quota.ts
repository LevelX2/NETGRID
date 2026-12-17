import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { doDamage } from "../damage/damage-core";
import { definitionFor } from "../state/card-server-lookup";
import { ensureRunnerTurnFlags } from "../state/turn-flags-counters";
import type { buildLegalAction } from "./action-builders";

function quotaRule(source: CardDefinitionId) {
  const rule = cardImplementationForDefinitionId(source)?.corpUtility;
  if (rule?.kind !== "grant_runner_run_quota") return;
  return rule;
}

export function canGrantRunnerRunQuota(
  state: GameState,
  tags: number,
  runs: number,
): boolean {
  return (
    state.runner.tags >= tags &&
    (state.runnerTurnFlags?.runAttemptsLastTurn ?? 0) >= runs
  );
}

export function grantRunnerRunQuota(
  state: GameState,
  action: LegalAction,
  sourceDefinitionId: CardDefinitionId,
): void {
  const rule = quotaRule(sourceDefinitionId);
  const prior = state.runnerRunQuota;
  if (
    !rule ||
    !canGrantRunnerRunQuota(
      state,
      rule.minimumRunnerTags,
      rule.minimumRunsLastTurn,
    ) ||
    (prior && prior.sourceDefinitionId !== sourceDefinitionId)
  )
    throw Error("runner_run_quota_grant_unbound");
  const markers = (prior?.markers ?? 0) + 1;
  if (!Number.isSafeInteger(markers))
    throw Error("runner_run_quota_count_invalid");
  state.runnerRunQuota = { sourceDefinitionId, markers };
  action.payload = {
    ...action.payload,
    sourceDefinitionId,
    runnerRunQuotaSourceDefinitionId: sourceDefinitionId,
    runnerRunQuotaStage: "granted",
    runnerRunQuotaRuns: state.runnerTurnFlags?.runAttemptsLastTurn ?? 0,
    runnerRunQuotaMarkers: markers,
  };
}

function eligibleProgram(state: GameState, target: CardInstanceId): boolean {
  const card = state.cardInstances[target];
  return (
    !!card &&
    card.controller === "runner" &&
    card.zone.zone === "rig" &&
    card.zone.side === "runner" &&
    state.runner.rig.programs.includes(target) &&
    (definitionFor(state, target).type === "program" ||
      card.installedAsRunnerProgram !== undefined)
  );
}

function removalContext(state: GameState) {
  const status = state.runnerRunQuota;
  if (
    !status ||
    status.markers < 1 ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    state.pendingChoice ||
    state.imminentEvent
  )
    return;
  const rule = quotaRule(status.sourceDefinitionId);
  if (!rule || state.runner.clicks < rule.removalClickCost) return;
  return { status, rule };
}

export function runnerRunQuotaRemovalActions(
  state: GameState,
  build: typeof buildLegalAction,
): LegalAction[] {
  const context = removalContext(state);
  if (!context) return [];
  const { status, rule } = context;
  return state.runner.rig.programs
    .filter((id) => eligibleProgram(state, id))
    .map((id) =>
      build(
        state,
        "runner",
        "trigger_ability",
        `${definitionFor(state, id).title} trashen und einen Statusmarker entfernen`,
        id,
        [{ clicks: rule.removalClickCost }],
        {
          runnerAbility: "remove_runner_run_quota",
          cardId: id,
          sourceDefinitionId: status.sourceDefinitionId,
          runnerRunQuotaSourceDefinitionId: status.sourceDefinitionId,
          runnerRunQuotaRuns: state.runnerTurnFlags?.runAttemptsThisTurn ?? 0,
          runnerRunQuotaMarkers: status.markers,
          runnerRunQuotaProgramDefinitionId: definitionFor(state, id).id,
          runnerRunQuotaProgramPosition:
            state.runner.rig.programs.indexOf(id) + 1,
        },
      ),
    );
}

export function resolveRunnerRunQuotaRemoval(
  state: GameState,
  action: LegalAction,
  spend: () => void,
  trash: (target: CardInstanceId) => void,
): void {
  const context = removalContext(state);
  const p = action.payload;
  if (
    !context ||
    action.side !== "runner" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    !p ||
    p.sourceDefinitionId !== context.status.sourceDefinitionId ||
    p.runnerRunQuotaMarkers !== context.status.markers ||
    p.cardId !== action.source ||
    p.runnerRunQuotaProgramPosition !==
      state.runner.rig.programs.indexOf(action.source) + 1 ||
    !eligibleProgram(state, action.source) ||
    p.runnerRunQuotaProgramDefinitionId !==
      definitionFor(state, action.source).id ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== context.rule.removalClickCost ||
    action.costs[0]?.credits !== undefined
  )
    throw Error("runner_run_quota_removal_unbound");
  spend();
  trash(action.source);
  if (state.runner.rig.programs.includes(action.source))
    throw Error("runner_run_quota_program_trash_unpaid");
  const markers = context.status.markers - 1;
  if (markers) context.status.markers = markers;
  else delete state.runnerRunQuota;
  action.payload = {
    ...p,
    runnerRunQuotaStage: "removed",
    runnerRunQuotaMarkers: markers,
  };
}

export function resolveRunnerRunQuotaAtEndOfTurn(
  state: GameState,
  action: LegalAction,
): void {
  const status = state.runnerRunQuota;
  if (!status || state.winner) return;
  const flags = ensureRunnerTurnFlags(state);
  if (flags.runnerRunQuotaResolvedThisTurn) return;
  const rule = quotaRule(status.sourceDefinitionId);
  const runs = flags.runAttemptsThisTurn ?? 0;
  if (
    !rule ||
    !Number.isSafeInteger(runs) ||
    runs < 0 ||
    !Number.isSafeInteger(status.markers) ||
    status.markers < 1
  )
    throw Error("runner_run_quota_resolution_unbound");
  flags.runnerRunQuotaResolvedThisTurn = true;
  action.payload = {
    ...action.payload,
    runnerRunQuotaSourceDefinitionId: status.sourceDefinitionId,
    runnerRunQuotaStage: runs < status.markers ? "damage" : "met",
    runnerRunQuotaRuns: runs,
    runnerRunQuotaMarkers: status.markers,
    runnerRunQuotaDamage: runs < status.markers ? rule.damageAmount : 0,
  };
  if (runs >= status.markers) return;
  const summary = doDamage(state, {
    damageId: `runner.end.run_quota.${state.stateVersion}`,
    damageType: "meat",
    amount: rule.damageAmount,
    source: `runner_end_run_quota:${status.sourceDefinitionId}`,
    randomSource: ["c", status.sourceDefinitionId],
  });
  (action.resolvedEffects ??= []).push({
    effectId: `runner.end.run_quota.${state.stateVersion}`,
    kind: "damage",
    visibility: "public",
    side: "runner",
    reason: "end_of_turn",
    sourceDefinitionId: status.sourceDefinitionId,
    damageType: "meat",
    damageCannotBePrevented: true,
    amount: summary.amount,
    cardsTrashed: summary.cardsTrashed,
    flatline: summary.flatline,
  });
}
