import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { executeCreditLoss } from "../../ability-engine/credit-loss";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { installedCorpPosition } from "../../mechanics/installed-corp-position";
import {
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";
import { currentEffectiveIceStrength } from "../state/current-effective-ice-strength";
import { addCardCounter, cardCounter } from "../state/turn-flags-counters";

const choiceSource = "successful_run.corp_ice_strain";

function ruleOf(definitionId: CardDefinitionId) {
  const rule = cardImplementationForDefinitionId(definitionId)?.successfulRunFollowups?.find(
    (effect) => effect.kind === "corp_global_strain_ice_then_credit_loss_or_trace",
  );
  if (rule && (
    rule.timing !== "after_successful_run_before_first_access" ||
    rule.visibility !== "public" ||
    [rule.minimumIceStrength, rule.strainCount, rule.runnerCreditLoss, rule.traceLimit, rule.traceTags].some(
      (amount) => !Number.isSafeInteger(amount) || amount < 1,
    )
  )) throw Error("corp_successful_run_ice_strain_rule_invalid");
  return rule;
}

export function captureCorpSuccessfulRunIceStrain(state: GameState) {
  const run = state.run;
  if (!run || run.successfulRunCorpIceStrain) return;
  const cards = state.corp.servers.flatMap((server) => server.root).flatMap((id) => {
    const card = state.cardInstances[id];
    return card?.controller === "corp" && card.owner === "corp" && ruleOf(card.definitionId) ? [card] : [];
  });
  // Do not change successful run state for games without this family.
  if (!cards.length) return;
  run.successfulRunCorpIceStrain = {
    sourceIds: cards.filter((card) => card.rezzed && !card.maintenance).map((card) => card.instanceId).sort(),
    decidedSourceIds: [],
  };
}

function quote(state: GameState, sourceId: CardInstanceId) {
  const run = state.run;
  const capture = run?.successfulRunCorpIceStrain;
  const card = state.cardInstances[sourceId];
  const rule = card && ruleOf(card.definitionId);
  if (!run?.successfulRunCounterTriggersApplied || run.breach || state.winner ||
      !capture?.sourceIds.includes(sourceId) || !card?.rezzed || !rule ||
      card.controller !== "corp" || card.maintenance ||
      card.zone.side !== "corp" || card.zone.zone !== "serverRoot") return;
  const server = state.corp.servers.find((candidate) => candidate.id === run.attackedServerId);
  if (!server) throw Error("corp_successful_run_ice_strain_attacked_fort_missing");
  const targets = server.ice.flatMap((id) => {
    const ice = state.cardInstances[id];
    if (!ice?.rezzed || ice.controller !== "corp") return [];
    const scope = installedCorpPosition(state, id);
    if (!scope) throw Error("corp_successful_run_ice_strain_ice_position_missing");
    const strength = currentEffectiveIceStrength(state, id);
    if (strength < rule.minimumIceStrength) return [];
    return [{ id, strength, scope, definition: definitionFor(state, id) }];
  });
  return { run, capture, card, rule, server, targets };
}

function runChoiceId(q: NonNullable<ReturnType<typeof quote>>) {
  return `${choiceSource}:${JSON.stringify(q.run.runId)}:${q.server.id}:${q.card.instanceId}`;
}

export function openCorpSuccessfulRunIceStrain(state: GameState) {
  const capture = state.run?.successfulRunCorpIceStrain;
  if (!capture || capture.tracePending || state.pendingChoice || state.trace) return false;
  for (const id of capture.sourceIds) {
    if (capture.decidedSourceIds.includes(id)) continue;
    const q = quote(state, id);
    capture.decidedSourceIds.push(id);
    if (!q?.targets.length) continue;
    q.run.successful = true;
    q.run.phase = "access";
    state.pendingChoice = {
      choiceId: runChoiceId(q),
      source: choiceSource,
      sourceCardInstanceId: id,
      sourceCardDefinitionId: q.card.definitionId,
      side: "corp",
      kind: "select_option",
      presentationKey: "corp_successful_run_ice_strain",
      prompt: "Verschleiß auf gerezztes ICE legen und Verlust oder Aufspüren wählen",
      options: [
        { id: "decline", label: "Verzichten", value: "decline" },
        ...q.targets.flatMap((target) => [
          {
            id: `credit:${target.id}`,
            label: `${target.definition.title}: Runner verliert bis zu ${q.rule.runnerCreditLoss} Credits`,
            value: target.id,
            metadata: { targetCardInstanceId: target.id, targetDefinitionId: target.definition.id, targetServerId: q.server.id, amount: q.rule.runnerCreditLoss },
          },
          {
            id: `trace:${target.id}`,
            label: `${target.definition.title}: Aufspüren ${q.rule.traceLimit}`,
            value: target.id,
            metadata: { targetCardInstanceId: target.id, targetDefinitionId: target.definition.id, targetServerId: q.server.id, amount: q.rule.traceLimit },
          },
        ]),
      ],
      minSelections: 1,
      maxSelections: 1,
      visibility: "public",
      stateVersion: state.stateVersion + 1,
    };
    state.activeSide = "corp";
    return true;
  }
  return false;
}

export function resolveCorpSuccessfulRunIceStrain(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  startTrace: (source: CardDefinitionId, limit: number, tags: number) => void,
  resume: () => void,
) {
  const choice = state.pendingChoice;
  const sourceId = choice?.sourceCardInstanceId;
  const q = sourceId ? quote(state, sourceId) : undefined;
  const ids = selectedChoiceIds(player.selectedChoices);
  const selected = choice?.options.find((o) => o.id === ids[0] && o.selectable !== false);
  if (!q || !sourceId || !choice || choice.source !== choiceSource ||
    choice.side !== "corp" || player.side !== "corp" || action.side !== "corp" ||
    choice.stateVersion !== state.stateVersion || action.payload?.choiceId !== choice.choiceId ||
    choice.choiceId !== runChoiceId(q) || choice.sourceCardDefinitionId !== q.card.definitionId ||
    !q.capture.decidedSourceIds.includes(sourceId) || ids.length !== 1 || !selected)
    throw Error("corp_successful_run_ice_strain_choice_unbound");
  const target = q.targets.find((candidate) => candidate.id === selected.value);
  const credit = target && selected.id === `credit:${target.id}`;
  const trace = target && selected.id === `trace:${target.id}`;
  if (selected.id !== "decline" && (
    !target || (!credit && !trace) || selected.metadata?.targetCardInstanceId !== target.id ||
    selected.metadata?.targetDefinitionId !== target.definition.id ||
    selected.metadata?.targetServerId !== q.server.id ||
    selected.metadata?.amount !== (credit ? q.rule.runnerCreditLoss : q.rule.traceLimit)
  )) throw Error("corp_successful_run_ice_strain_target_unbound");
  delete state.pendingChoice;
  state.activeSide = "runner";
  action.payload = {
    ...action.payload,
    sourceDefinitionId: q.card.definitionId,
    cardId: sourceId,
    serverId: q.server.id,
  };
  if (!target || (!credit && !trace)) {
    resume();
    return;
  }
  const before = cardCounter(state, target.id, "strain");
  addCardCounter(state, target.id, "strain", q.rule.strainCount);
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `${choice.choiceId}.strain`,
      kind: "counter_change",
      visibility: "public",
      side: "corp",
      sourceDefinitionId: q.card.definitionId,
      targetCardDefinitionId: target.definition.id,
      counterMutation: publicCounterMutation({
        operation: "add", scope: target.scope, counterType: "strain", before,
        after: cardCounter(state, target.id, "strain"),
      }),
      reason: choiceSource,
    },
  ];
  if (trace) {
    q.capture.tracePending = true;
    startTrace(q.card.definitionId, q.rule.traceLimit, q.rule.traceTags);
    return;
  }
  const loss = executeCreditLoss(state, "runner", q.rule.runnerCreditLoss, {
    kind: "card_effect",
    controller: "corp",
    sourceDefinitionId: q.card.definitionId,
    sourceCardId: sourceId,
  }, undefined);
  action.resolvedEffects.push(...loss.resolvedEffects, {
    effectId: `${choice.choiceId}.credits`,
    kind: "lose_credits",
    visibility: "public",
    side: "runner",
    amount: loss.amount,
    sourceDefinitionId: q.card.definitionId,
    reason: choiceSource,
  });
  resume();
}

export function resumeCorpSuccessfulRunIceStrainAfterTrace(
  state: GameState,
  resume: () => unknown,
) {
  const capture = state.run?.successfulRunCorpIceStrain;
  if (!capture?.tracePending || state.trace || state.pendingChoice ||
      state.eventModificationWindow || state.pendingAddTagContinuation || state.winner)
    return;
  delete capture.tracePending;
  resume();
}
