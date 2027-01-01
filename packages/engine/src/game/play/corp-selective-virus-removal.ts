import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  SELECTIVE_VIRUS_REMOVAL_CHOICE,
  type CardDefinition,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import {
  corpOperationOrigin,
  scoredAgendaHostedOperationIds,
} from "../../mechanics/corp-operation-origin";
import {
  executeSingleVirusCounterRemoval,
  singleVirusCounterTargets,
} from "../../mechanics/single-virus-counter-removal";
import { selectedChoiceIds } from "../choices/choice-validation";
import { corpOperationCreditAvailability } from "../payment/corp-operation-surcharge";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { definitionFor } from "../state/card-server-lookup";
import { buildLegalAction } from "../turn/action-builders";

function ruleOf(definition: CardDefinition) {
  const rule = engineCardByDefinitionId(definition.id)?.engine.corpUtility;
  return rule?.kind === "selective_virus_counter_removal" ? rule : undefined;
}

function timing(state: GameState) {
  if (state.activeSide !== "corp" || state.run || state.pendingChoice) return;
  if (
    state.phase === "corp_action_phase" &&
    state.timingPoint === "corp_action.main"
  )
    return "main" as const;
  if (
    state.phase === "corp_draw_phase" &&
    state.timingPoint === "corp_draw.mandatory_draw"
  )
    return "turn_start" as const;
}

function availableDrawRelief(state: GameState, maximum: number) {
  return singleVirusCounterTargets(state)
    .flatMap((t) =>
      Array.from(
        { length: Math.min(t.count, maximum) },
        () => t.mandatoryDrawReduction,
      ),
    )
    .sort((a, b) => b - a)
    .slice(0, maximum)
    .reduce((a, b) => a + b, 0);
}

function virusRemovalPressure(state: GameState, maximum: number) {
  return singleVirusCounterTargets(state)
    .flatMap((t) =>
      Array.from({ length: Math.min(t.count, maximum) }, () =>
        t.mandatoryDrawReduction > 0
          ? 50
          : ["cam", "thought", "doom", "vienna"].includes(t.type)
            ? 35
            : 12,
      ),
    )
    .sort((a, b) => b - a)
    .slice(0, maximum)
    .reduce((a, b) => a + b, 0);
}

export function mainSelectiveVirusRemovalActions(
  state: GameState,
  source: CardInstanceId,
  definition: CardDefinition,
): LegalAction[] {
  const rule = ruleOf(definition);
  if (!rule || timing(state) !== "main" || !corpOperationOrigin(state, source))
    return [];
  const id = canonicalCapabilityId(definition.id, rule.capabilityKey);
  return [
    buildLegalAction(
      state,
      "corp",
      "play_operation",
      definition.title,
      source,
      [{ clicks: 1, credits: fixedPlayCostCredits(definition) }],
      {
        cardId: source,
        selectiveVirusRemovalMode: "main",
        selectiveVirusDrawRelief: availableDrawRelief(state, rule.maximum),
        selectiveVirusRemovalPressure: virusRemovalPressure(
          state,
          rule.maximum,
        ),
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: rule.capabilityKey,
        cardImplementationAbilityId: id,
      },
      { abilityRef: { sourceCardInstanceId: source, sourceAbilityId: id } },
    ),
  ];
}

export function startSelectiveVirusRemovalActions(state: GameState) {
  if (timing(state) !== "turn_start") return [];
  return [...state.corp.hq, ...scoredAgendaHostedOperationIds(state)].flatMap(
    (source) => {
      if (!corpOperationOrigin(state, source)) return [];
      const definition = definitionFor(state, source);
      const rule = ruleOf(definition);
      if (
        !rule ||
        corpOperationCreditAvailability(state) < rule.turnStartCredits
      )
        return [];
      const abilityId = canonicalCapabilityId(
        definition.id,
        rule.capabilityKey,
      );
      return [
        buildLegalAction(
          state,
          "corp",
          "play_operation",
          `${definition.title}: zu Zugbeginn`,
          source,
          [{ clicks: 0, credits: rule.turnStartCredits }],
          {
            cardId: source,
            selectiveVirusRemovalMode: "turn_start",
            selectiveVirusDrawRelief: availableDrawRelief(state, rule.maximum),
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityKey: rule.capabilityKey,
            cardImplementationAbilityId: abilityId,
          },
          {
            abilityRef: {
              sourceCardInstanceId: source,
              sourceAbilityId: abilityId,
            },
          },
        ),
      ];
    },
  );
}

export function validateSelectiveVirusRemovalPlay(
  state: GameState,
  action: LegalAction,
  definition: CardDefinition,
  surcharge: number,
) {
  const rule = ruleOf(definition);
  if (!rule) return;
  const mode = timing(state);
  const cost = action.costs[0];
  const start = mode === "turn_start";
  if (
    !mode ||
    action.side !== "corp" ||
    action.type !== "play_operation" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.source !== action.payload?.cardId ||
    !corpOperationOrigin(state, action.source) ||
    action.costs.length !== 1 ||
    cost?.clicks !== (start ? 0 : 1) ||
    cost.credits !==
      (start ? rule.turnStartCredits : fixedPlayCostCredits(definition)) +
        surcharge ||
    action.payload.selectiveVirusDrawRelief !==
      availableDrawRelief(state, rule.maximum) ||
    (start
      ? action.payload.selectiveVirusRemovalMode !== "turn_start"
      : action.payload.selectiveVirusRemovalMode !== "main" ||
        action.payload.selectiveVirusRemovalPressure !==
          virusRemovalPressure(state, rule.maximum))
  )
    throw Error("selective_virus_removal_play_unbound");
  if (
    action.abilityRef?.sourceAbilityId !==
    canonicalCapabilityId(definition.id, rule.capabilityKey)
  )
    throw Error("selective_virus_removal_start_capability_unbound");
  return mode;
}

export function openSelectiveVirusRemoval(
  state: GameState,
  action: LegalAction,
  definition: CardDefinition,
) {
  const rule = ruleOf(definition),
    mode = timing(state);
  if (!rule || !mode || !state.corp.archives.includes(action.source))
    throw Error("selective_virus_removal_source_not_played");
  const targets = singleVirusCounterTargets(state);
  const options = targets.flatMap((t, i) =>
    Array.from({ length: Math.min(rule.maximum, t.count) }, (_, slot) => ({
      id: `counter:${i}:${slot}`,
      label: `${t.label} · ${t.type} · ${slot + 1}`,
      key: t.key,
      optionKind: t.type,
      ...((t.scope.kind==="server" || t.scope.kind==="installed_corp_card") ? { serverId:t.scope.serverId } : {}),
      ...(t.scope.kind==="installed_corp_card" && t.scope.area==="ice" ? {icePosition:Number(t.scope.positionKey.split(":").at(-1))+1} : {}),

      count: t.count,
      chargeSlot: slot + 1,
      drawRelief: t.mandatoryDrawReduction,
      ...(t.targetDefinitionId !== undefined
        ? { definitionId: t.targetDefinitionId }
        : {}),
    })),
  );
  const paidCredits = action.costs[0]!.credits!;
  action.payload = {
    ...action.payload,
    selectiveVirusRemovalMode: mode,
    selectiveVirusRemovalDefinitionId: definition.id,
    selectiveVirusRemovalPaid: paidCredits,
    selectiveVirusRemovalStage: options.length ? "opened" : "complete",
    ...(options.length ? {} : { selectiveVirusRemovalCount: 0 }),
  };
  if (!options.length) return;
  state.pendingChoice = {
    choiceId: `${SELECTIVE_VIRUS_REMOVAL_CHOICE}:${state.stateVersion + 1}:${action.source}`,
    stateVersion: state.stateVersion + 1,
    source: SELECTIVE_VIRUS_REMOVAL_CHOICE,
    sourceCardInstanceId: action.source,
    sourceCardDefinitionId: definition.id,
    side: "corp",
    kind: "select_cards",
    visibility: "private_to_side",
    presentationKey: "selective_virus_counter_removal",
    prompt: "Wähle bis zu zwei einzelne Virusmarker.",
    minSelections: 0,
    maxSelections: Math.min(rule.maximum, options.length),
    options: options.map((o) => ({
      id: o.id,
      label: o.label,
      metadata: {
        optionKind: o.optionKind,
        ...(o.serverId!==undefined?{targetServerId:o.serverId}:{}),
        ...(o.icePosition!==undefined?{targetIcePosition:o.icePosition}:{}),

        amount: o.chargeSlot,
        secondaryAmount: o.drawRelief,
        creditCost: 0,
        targetTitle: targets.find((t) => t.key === o.key)!.label,
        ...(o.definitionId !== undefined
          ? { targetDefinitionId: o.definitionId }
          : {}),
      },
    })),
    selectiveVirusRemoval: {
      sourceId: action.source,
      paidCredits,
      mode,
      options: options.map(({ id, key, count }) => ({ id, key, count })),
    },
  };
}

export function resolveSelectiveVirusRemoval(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice,
    receipt = choice?.selectiveVirusRemoval;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    choice?.source !== SELECTIVE_VIRUS_REMOVAL_CHOICE ||
    !receipt ||
    player.side !== "corp" ||
    action.side !== "corp" ||
    state.activeSide !== "corp" ||
    choice.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    !state.corp.archives.includes(receipt.sourceId) ||
    (receipt.mode === "main"
      ? state.timingPoint !== "corp_action.main"
      : state.timingPoint !== "corp_draw.mandatory_draw") ||
    selected.length > choice.maxSelections ||
    new Set(selected).size !== selected.length
  )
    throw Error("selective_virus_removal_choice_unbound");
  const definition = definitionFor(state, receipt.sourceId),
    rule = ruleOf(definition);
  if (
    definition.id !== choice.sourceCardDefinitionId ||
    !rule ||
    selected.length > rule.maximum
  )
    throw Error("selective_virus_removal_source_unbound");
  const groups = new Map<string, number>();
  const targets = singleVirusCounterTargets(state);
  for (const id of selected) {
    const option = receipt.options.find((o) => o.id === id);
    const target =
      option &&
      targets.find((t) => t.key === option.key && t.count === option.count);
    if (!target) throw Error("selective_virus_removal_counter_unbound");
    const count = (groups.get(target.key) ?? 0) + 1;
    if (count > target.count)
      throw Error("selective_virus_removal_counter_count");
    groups.set(target.key, count);
  }
  for (const [key, count] of groups) {
    for (let i = 0; i < count; i++) {
      const target = singleVirusCounterTargets(state).find(
        (t) => t.key === key,
      )!;
      executeSingleVirusCounterRemoval(
        state,
        action,
        target,
        definition.id,
        definition.title,
        receipt.paidCredits,
      );
      const effect = action.resolvedEffects?.at(-1);
      if (!effect) throw Error("selective_virus_removal_receipt_missing");
      effect.effectId += `:${action.resolvedEffects!.length}`;
      effect.reason = "selective_virus_counter_removed";
    }
  }
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    selectiveVirusRemovalMode: receipt.mode,
    selectiveVirusRemovalDefinitionId: definition.id,
    selectiveVirusRemovalPaid: receipt.paidCredits,
    selectiveVirusRemovalStage: "complete",
    selectiveVirusRemovalCount: selected.length,
  };
}
