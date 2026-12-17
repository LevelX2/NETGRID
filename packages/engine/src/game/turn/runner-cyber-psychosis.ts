import { canRunOnFort } from "../run/run-destination-lock";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  RandomPurposeCode, type CardDefinitionId, type CardInstanceId,
  type GameState, type LegalAction, type ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { isActionQuoteTransition } from "../action-quote-projection";
import { definitionFor } from "../state/card-server-lookup";
import { rollDeterministicDie } from "../state/draw-random";
import type { buildLegalAction } from "./action-builders";

function ruleFor(source: CardDefinitionId) {
  const rule = cardImplementationForDefinitionId(source)?.corpUtility;
  return rule?.kind === "grant_runner_cyber_psychosis" ? rule : undefined;
}

function cybernetics(state: GameState) {
  return state.runner.rig.hardware.filter((id) => {
    const card = state.cardInstances[id];
    if (!card || card.zone.side !== "runner" || card.zone.zone !== "rig" || card.controller !== "runner") return false;
    const def = definitionFor(state, id);
    return def.type === "hardware" && def.subtypes?.includes("cybernetics") === true;
  });
}
export function canGrantRunnerCyberPsychosis(state: GameState, minimumTags: number): boolean {
  return state.runner.tags >= minimumTags && cybernetics(state).length > 0;
}

export function grantRunnerCyberPsychosis(state: GameState, action: LegalAction, source: CardDefinitionId): void {
  const rule = ruleFor(source);
  const old = state.runnerCyberPsychosis;
  if (!rule || !canGrantRunnerCyberPsychosis(state, rule.minimumRunnerTags) ||
      (old && old.sourceDefinitionId !== source))
    throw Error("runner_cyber_psychosis_grant_unbound");
  const markers = (old?.markers ?? 0) + 1;
  if (!Number.isSafeInteger(markers)) throw Error("runner_cyber_psychosis_count_invalid");
  state.runnerCyberPsychosis = { sourceDefinitionId: source, markers };
  (action.resolvedEffects ??= []).push({
    effectId: `${state.stateVersion}.cyber_psychosis_grant`,
    kind: "counter_change", visibility: "public", side: "runner",
    reason: "cyber_psychosis_granted", amount: 1, remainingCounters: markers, sourceDefinitionId: source,
    sourceTitle: definitionFor(state, action.source).title,
  });
}

function removalContext(state: GameState) {
  const status = state.runnerCyberPsychosis;
  if (!status || status.markers < 1 || state.activeSide !== "runner" ||
      state.timingPoint !== "runner_action.main" || state.run || state.pendingChoice || state.imminentEvent)
    return;
  const rule = ruleFor(status.sourceDefinitionId);
  if (!rule || state.runner.clicks < rule.removalClickCost) return;
  return { status, rule };
}

export function runnerCyberPsychosisRemovalActions(state: GameState, build: typeof buildLegalAction): LegalAction[] {
  const context = removalContext(state);
  if (!context) return [];
  return cybernetics(state).map((id) => build(state, "runner", "trigger_ability",
    `${definitionFor(state, id).title} trashen und einen Cyberpsychosemarker entfernen`,
    id, [{ clicks: context.rule.removalClickCost }],
    { runnerAbility: "remove_runner_cyber_psychosis", cardId: id,
      sourceDefinitionId: context.status.sourceDefinitionId,
      cyberPsychosisMarkers: context.status.markers, cyberPsychosisHardwareDefinitionId: definitionFor(state, id).id,
      cyberPsychosisHardwarePosition: state.runner.rig.hardware.indexOf(id) + 1 },
  ));
}

export function resolveRunnerCyberPsychosisRemoval(
  state: GameState, action: LegalAction, spend: () => void, trash: (id: CardInstanceId) => void,
): void {
  const context = removalContext(state);
  const p = action.payload;
  if (!context || action.side !== "runner" || action.expiresAtStateVersion !== state.stateVersion ||
      p?.sourceDefinitionId !== context.status.sourceDefinitionId || p.cardId !== action.source ||
      p.cyberPsychosisMarkers !== context.status.markers || !cybernetics(state).includes(action.source) ||
      p.cyberPsychosisHardwareDefinitionId !== definitionFor(state, action.source).id ||
      p.cyberPsychosisHardwarePosition !== state.runner.rig.hardware.indexOf(action.source) + 1 ||
      action.costs.length !== 1 || action.costs[0]?.clicks !== context.rule.removalClickCost ||
      action.costs[0]?.credits !== undefined)
    throw Error("runner_cyber_psychosis_removal_unbound");
  const target = definitionFor(state, action.source);
  spend();
  trash(action.source);
  if (state.runner.rig.hardware.includes(action.source))
    throw Error("runner_cyber_psychosis_hardware_trash_unpaid");
  const remaining = context.status.markers - 1;
  if (remaining) context.status.markers = remaining;
  else delete state.runnerCyberPsychosis;
  (action.resolvedEffects ??= []).push({
    effectId: `${state.stateVersion}.cyber_psychosis_remove`,
    kind: "counter_change", visibility: "public", side: "runner",
    reason: "cyber_psychosis_removed", amount: 1, remainingCounters: remaining,
    sourceDefinitionId: context.status.sourceDefinitionId, targetCardDefinitionId: target.id,
    sourceTitle: CARD_DEFINITIONS_BY_ID[context.status.sourceDefinitionId]!.title, cardTitle: target.title,
  });
}

type Fort = Exclude<ServerId, "new_remote">;
export function rollRunnerCyberPsychosis(state: GameState, declared: Fort, action?: LegalAction) {
  const status = state.runnerCyberPsychosis;
  if (!status) return { actualServerId: declared };
  if (!ruleFor(status.sourceDefinitionId)) throw Error("runner_cyber_psychosis_roll_unbound");
  if (isActionQuoteTransition(state)) return { actualServerId: declared, quoteBoundary: true };
  const runId = state.stateVersion + 1;
  const roll = rollDeterministicDie(state, [RandomPurposeCode.CyberPsychosisRunDie, status.sourceDefinitionId, runId]);
  const rolledDestination: Fort = roll === 1 ? "hq" : roll === 2 ? "rd" : declared;
  const destinationLocked = !canRunOnFort(state, rolledDestination);
  const actualServerId = destinationLocked ? declared : rolledDestination;
  if (action) (action.resolvedEffects ??= []).push({
    effectId: `${runId}.cyber_psychosis_roll`,
    kind: "counter_change", visibility: "public", side: "runner", reason: "cyber_psychosis_run_die",
    sourceDefinitionId: status.sourceDefinitionId, dieRoll: roll, dieSize: 6,
    sourceTitle: CARD_DEFINITIONS_BY_ID[status.sourceDefinitionId]!.title,
    randomCounterAfter: state.randomCounter, randomPurpose: RandomPurposeCode.CyberPsychosisRunDie,
    randomEffectOutcome: destinationLocked ? "run_destination_locked" : roll === 1 ? "redirect_hq" : roll === 2 ? "redirect_rd" : roll === 3 ? "jack_out" : "none",
    runId, serverId: declared, attackedServerId: actualServerId,
  });
  return { actualServerId, abort: roll === 3 };
}
