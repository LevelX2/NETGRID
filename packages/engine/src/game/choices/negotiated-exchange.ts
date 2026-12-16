import type {
  CardDefinitionId,
  CardInstanceId,
  ChoiceOption,
  GameState,
  LegalAction,
  PendingChoice,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import type { NegotiatedExchangeEffectImplementation } from "../../ability-engine/definition-types";
import { onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import { definitionFor } from "../state/card-server-lookup";
import {
  isNegotiableInstalledCard,
  removeInstalledCardFromGame,
} from "../state/remove-installed-card-from-game";
import { selectedChoiceIds } from "./choice-validation";
import { negotiatedTargetKnownTo } from "../state/negotiated-target-visibility";

type Receipt = NonNullable<PendingChoice["negotiatedExchange"]>;
type Stage = Receipt["stage"];
const family = "negotiated_exchange";
const sourceFor = (stage: Stage) => `card_effect.${family}.${stage}`;
export function isNegotiatedExchangeSource(source: string): boolean {
  return (
    source === sourceFor("amount") ||
    source === sourceFor("targets") ||
    source === sourceFor("response")
  );
}

function counterparty(side: Side): Side {
  return side === "corp" ? "runner" : "corp";
}

function targetOptions(state: GameState, actor: Side): ChoiceOption[] {
  return Object.values(state.cardInstances).flatMap((card, index) => {
    const id = card.instanceId;
    if (!isNegotiableInstalledCard(state, id)) return [];
    const definition = definitionFor(state, id);
    if (definition.type === "agenda" || definition.type === "identity")
      return [];
    const known = negotiatedTargetKnownTo(card, actor);
    return [
      {
        id: `installed_${index + 1}`,
        value: id,
        label: known ? definition.title : "Verdeckte Installation",
        publicLabel: "Installierte Karte",
        ...(known
          ? {
              metadata: {
                targetCardInstanceId: id,
                targetDefinitionId: definition.id,
              },
            }
          : {}),
      },
    ];
  });
}

function open(
  state: GameState,
  sourceId: CardInstanceId,
  definitionId: CardDefinitionId,
  receipt: Receipt,
  options: ChoiceOption[],
  min: number,
  max: number,
): void {
  const stage = receipt.stage;
  const side =
    stage === "response" ? counterparty(receipt.initiator) : receipt.initiator;
  const source = sourceFor(stage);
  state.pendingChoice = {
    choiceId: `${source}:${sourceId}:${state.stateVersion + 1}`,
    stateVersion: state.stateVersion + 1,
    side,
    source,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: definitionId,
    presentationKey: `negotiated_exchange_${stage}`,
    kind: stage === "targets" ? "select_cards" : "select_option",
    prompt:
      stage === "amount"
        ? "Wähle die angebotenen Credits."
        : stage === "targets"
          ? "Binde die zu entfernenden Karten."
          : "Nimm das Angebot an oder lehne es ab.",
    options,
    minSelections: min,
    maxSelections: max,
    visibility: "hidden_info_barrier",
    negotiatedExchange: receipt,
  };
  state.activeSide = side;
}

function report(
  state: GameState,
  action: LegalAction,
  sourceDefinitionId: CardDefinitionId,
  receipt: Receipt,
  stage: "offered" | "accepted" | "declined" | "unavailable",
  targetCardDefinitionId?: CardDefinitionId,
): void {
  (action.resolvedEffects ??= []).push({
    effectId: `${family}:${stage}:${action.actionId}`,
    kind: "negotiated_exchange",
    visibility: "public",
    side: receipt.initiator,
    amount: receipt.amount ?? 0,
    negotiationStage: stage,
    negotiationTargetCount: receipt.targets?.length ?? 0,
    ...(targetCardDefinitionId === undefined ? {} : { targetCardDefinitionId }),
    ...(stage === "accepted"
      ? {
          negotiationPayerCreditsAfter: state[receipt.initiator].credits,
          negotiationPayeeCreditsAfter:
            state[counterparty(receipt.initiator)].credits,
        }
      : {}),
    sourceDefinitionId,
  });
}

function exchangeRule(state: GameState, sourceId: CardInstanceId) {
  const definition = definitionFor(state, sourceId);
  const binding = onPlayAbilityBindingForDefinition(definition);
  const effects =
    binding?.ability.effects.filter((e) => e.kind === family) ?? [];
  if (!binding || effects.length !== 1)
    throw Error("negotiated_exchange_effect_unbound");
  const effect = effects[0]!;
  if (
    effect.transfer !== "initiator_credits_to_responder" ||
    effect.consideration !== "remove_installed_non_agenda" ||
    !Number.isSafeInteger(effect.minimumTargets) ||
    !Number.isSafeInteger(effect.maximumTargets) ||
    effect.minimumTargets < 0 ||
    effect.maximumTargets < effect.minimumTargets
  )
    throw Error("negotiated_exchange_terms_invalid");
  return { definition, binding, effect };
}

export function startNegotiatedExchange(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  effect: NegotiatedExchangeEffectImplementation,
): void {
  const rule = exchangeRule(state, sourceId);
  if (
    state.pendingChoice ||
    state.run ||
    action.source !== sourceId ||
    action.side !== state.activeSide ||
    (action.type !== "play_operation" && action.type !== "play_event") ||
    action.abilityRef?.sourceAbilityId !== rule.binding.sourceAbilityId ||
    effect.minimumTargets !== rule.effect.minimumTargets ||
    effect.maximumTargets !== rule.effect.maximumTargets ||
    !Number.isSafeInteger(state.turnSerial)
  )
    throw Error("negotiated_exchange_origin_unbound");
  const receipt: Receipt = {
    initiator: action.side,
    originActionId: action.actionId,
    sourceAbilityId: rule.binding.sourceAbilityId,
    turnSerial: state.turnSerial!,
    stage: "amount",
  };
  if (targetOptions(state, receipt.initiator).length < effect.minimumTargets) {
    report(state, action, rule.definition.id, receipt, "unavailable");
    return;
  }
  const available = state[action.side].credits;
  if (!Number.isSafeInteger(available) || available < 0)
    throw Error("negotiated_exchange_credit_pool_invalid");
  const options = Array.from({ length: available + 1 }, (_, amount) => ({
    id: `credits_${amount}`,
    value: amount,
    label: String(amount),
    metadata: { amount },
  }));
  open(state, sourceId, rule.definition.id, receipt, options, 1, 1);
}

export function resolveNegotiatedExchange(
  state: GameState,
  action: LegalAction,
  submission: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const receipt = choice?.negotiatedExchange;
  const sourceId = choice?.sourceCardInstanceId;
  if (
    !choice ||
    !receipt ||
    !sourceId ||
    !receipt.originActionId ||
    receipt.turnSerial !== state.turnSerial ||
    choice.source !== sourceFor(receipt.stage) ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    action.side !== choice.side ||
    submission.side !== choice.side ||
    choice.side !==
      (receipt.stage === "response"
        ? counterparty(receipt.initiator)
        : receipt.initiator)
  )
    throw Error("negotiated_exchange_choice_unbound");
  const { binding, definition, effect } = exchangeRule(state, sourceId);
  if (
    definition.id !== choice.sourceCardDefinitionId ||
    binding.sourceAbilityId !== receipt.sourceAbilityId
  )
    throw Error("negotiated_exchange_receipt_unbound");
  const selectedIds = selectedChoiceIds(submission.selectedChoices);
  if (
    new Set(selectedIds).size !== selectedIds.length ||
    selectedIds.length < choice.minSelections ||
    selectedIds.length > choice.maxSelections
  )
    throw Error("negotiated_exchange_selection_unbound");
  const values = selectedIds.map((id) => {
    const option = choice.options.find((item) => item.id === id);
    if (!option) throw Error("negotiated_exchange_selection_unbound");
    return option.value;
  });

  if (receipt.stage === "amount") {
    const amount = values[0];
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      amount > state[receipt.initiator].credits
    )
      throw Error("negotiated_exchange_amount_unavailable");
    const options = targetOptions(state, receipt.initiator);
    if (options.length < effect.minimumTargets)
      throw Error("negotiated_exchange_targets_unavailable");
    open(
      state,
      sourceId,
      definition.id,
      { ...receipt, stage: "targets", amount },
      options,
      effect.minimumTargets,
      Math.min(effect.maximumTargets, options.length),
    );
    return;
  }
  const amount = receipt.amount;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0)
    throw Error("negotiated_exchange_amount_unbound");
  if (receipt.stage === "targets") {
    const candidates = new Set(
      targetOptions(state, receipt.initiator).map((item) => item.value),
    );
    const targets = values.map((value) => {
      if (typeof value !== "string" || !candidates.has(value))
        throw Error("negotiated_exchange_target_unavailable");
      const card = state.cardInstances[value]!;
      return {
        instanceId: card.instanceId,
        definitionId: card.definitionId,
        zoneKey: JSON.stringify(card.zone),
      };
    });
    const offer: Receipt = { ...receipt, stage: "response", targets };
    const to = counterparty(receipt.initiator);
    const target = targets.length === 1 ? targets[0] : undefined;
    const knownTarget =
      target &&
      negotiatedTargetKnownTo(state.cardInstances[target.instanceId]!, to)
        ? {
            targetCardInstanceId: target.instanceId,
            targetDefinitionId: target.definitionId,
          }
        : {};
    open(
      state,
      sourceId,
      definition.id,
      offer,
      [
        {
          id: "accept",
          value: "accept",
          label: "Annehmen",
          metadata: { amount, ...knownTarget },
        },
        {
          id: "decline",
          value: "decline",
          label: "Ablehnen",
          metadata: { amount },
        },
      ],
      1,
      1,
    );
    report(state, action, definition.id, offer, "offered");
    return;
  }
  const answer = values[0];
  const targets = receipt.targets;
  if (
    (answer !== "accept" && answer !== "decline") ||
    !targets ||
    targets.length < effect.minimumTargets ||
    targets.length > effect.maximumTargets
  )
    throw Error("negotiated_exchange_response_unbound");
  if (answer === "accept") {
    const candidates = new Set(
      targetOptions(state, receipt.initiator).map((item) => item.value),
    );
    if (
      amount > state[receipt.initiator].credits ||
      targets.some((target) => {
        const current = state.cardInstances[target.instanceId];
        return (
          !current ||
          !candidates.has(target.instanceId) ||
          current.definitionId !== target.definitionId ||
          JSON.stringify(current.zone) !== target.zoneKey
        );
      })
    )
      throw Error("negotiated_exchange_offer_stale");
  }
  delete state.pendingChoice;
  state.activeSide = receipt.initiator;
  if (answer === "decline") {
    report(state, action, definition.id, receipt, "declined");
    return;
  }
  state[receipt.initiator].credits -= amount;
  state[counterparty(receipt.initiator)].credits += amount;
  for (const target of targets)
    removeInstalledCardFromGame(state, target.instanceId, action);
  report(
    state,
    action,
    definition.id,
    receipt,
    "accepted",
    targets[0]?.definitionId,
  );
}
