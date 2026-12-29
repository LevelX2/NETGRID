import { returnActingSide } from "../../mechanics/acting-side";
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
import {
  scoredAgendaPointValue,
  spendCorpAgendaPoints,
} from "../state/corp-agenda-point-cost";
import { agendaPoints } from "../win-conditions";
import {
  canNegotiateExposure,
  negotiableExposurePosition,
  revealBoundInstallations,
} from "./negotiated-exposure";
import {
  bindNegotiatedVirusCounters,
  negotiatedVirusOptions,
  revalidateNegotiatedVirusCounters,
  removeNegotiatedVirusCounters,
} from "./negotiated-virus-counters";
import {
  bindRunnerScoredOffer,
  canSettleScoredOffer,
  scoredRunnerOfferMaximum,
  settleInsiderNegotiation,
} from "./negotiated-scored-points";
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
const sourceFor = (stage: Stage) =>
  `card_effect.${family}.${stage}` as const;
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

function unitFor(
  rule: NegotiatedExchangeEffectImplementation,
): Receipt["unit"] {
  switch (rule.transfer) {
    case "initiator_credits_to_responder":
      return "credits";
    case "initiator_agenda_point_to_responder":
      return "agenda_point";
    case "bank_credits_per_exposure_to_initiator":
      return "exposure";
    case "initiator_scored_points_to_responder":
      return "scored_point";
    case "counterparty_credits_to_initiator":
      return rule.consideration === "remove_bound_corp_virus_counters"
        ? "virus"
        : "publicity";
  }
}

function targetOptions(
  state: GameState,
  actor: Side,
  unit: Receipt["unit"],
): ChoiceOption[] {
  return Object.values(state.cardInstances)
    .flatMap((card) => {
      const id = card.instanceId;
      if (
        unit === "exposure"
          ? !canNegotiateExposure(state, id)
          : !isNegotiableInstalledCard(state, id)
      )
        return [];
      const definition = definitionFor(state, id);
      if (
        definition.type === "identity" ||
        (unit !== "exposure" && definition.type === "agenda")
      )
        return [];
      const known = negotiatedTargetKnownTo(card, actor);
      return [
        {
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
    })
    .map((option, index) => ({ ...option, id: `installed_${index + 1}` }));
}

function eligibleOptions(
  state: GameState,
  receipt: Receipt,
  effect: NegotiatedExchangeEffectImplementation,
): ChoiceOption[] {
  if (receipt.unit === "publicity" || receipt.unit === "scored_point")
    return [];
  return receipt.unit === "virus"
    ? negotiatedVirusOptions(state, effect.maximumTargets)
    : targetOptions(state, receipt.initiator, receipt.unit);
}

function creditPayer(receipt: Receipt): Side {
  return receipt.unit === "virus" || receipt.unit === "publicity"
    ? counterparty(receipt.initiator)
    : receipt.initiator;
}

function presentationFor(
  unit: Receipt["unit"],
  stage: Stage,
): NonNullable<PendingChoice["presentationKey"]> {
  if (stage === "amount") {
    if (unit === "virus") return "negotiated_exchange_virus_amount";
    if (unit === "publicity") return "negotiated_exchange_publicity_amount";
    if (unit === "scored_point") return "negotiated_exchange_scored_amount";
    if (unit !== "credits")
      throw Error("negotiated_exchange_unexpected_amount_window");
    return "negotiated_exchange_amount";
  }
  switch (unit) {
    case "credits":
      return `negotiated_exchange_${stage}`;
    case "agenda_point":
      return `negotiated_exchange_agenda_${stage}`;
    case "exposure":
      return `negotiated_exchange_exposure_${stage}`;
    case "virus":
      return `negotiated_exchange_virus_${stage}`;
    case "scored_point":
      if (stage !== "response")
        throw Error("negotiated_exchange_unexpected_scored_window");
      return "negotiated_exchange_scored_response";
    case "publicity":
      if (stage !== "response")
        throw Error("negotiated_exchange_unexpected_publicity_window");
      return "negotiated_exchange_publicity_response";
  }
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
    presentationKey: presentationFor(receipt.unit, stage),
    kind: stage === "targets" ? "select_cards" : "select_option",
    prompt:
      stage === "amount"
        ? receipt.unit === "virus"
          ? "Wähle den Betrag, den die Korp zahlen soll."
          : "Wähle die angebotenen Credits."
        : stage === "targets"
          ? receipt.unit === "exposure"
            ? "Binde die zu exponierenden Karten."
            : receipt.unit === "virus"
              ? "Binde die zu entfernenden Virusmarker."
              : "Binde die zu entfernenden Karten."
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
  exposed?: CardDefinitionId[],
  exposure?: ReturnType<typeof revealBoundInstallations>,
  facedownTrashCount?: number,
): void {
  (action.resolvedEffects ??= []).push({
    effectId: `${family}:${stage}:${action.actionId}`,
    kind: "negotiated_exchange",
    visibility: "public",
    side: receipt.initiator,
    amount: receipt.amount ?? 0,
    negotiationStage: stage,
    negotiationTargetCount:
      receipt.unit === "publicity" && receipt.badPublicityBefore !== undefined
        ? 1
        : (receipt.virusCounters?.length ?? receipt.targets?.length ?? 0),
    ...(receipt.unit !== "credits" ? { negotiationUnit: receipt.unit } : {}),
    ...(exposure
      ? {
          negotiationExposedDefinitionIds: exposure.defs,
          negotiationBaseCredits: exposure.baseAmount,
          negotiationCreditsGained: exposure.credited,
          negotiationCreditsAfter: exposure.creditsAfter,
        }
      : {}),
    ...(receipt.unit === "credits" && exposed?.[0] !== undefined
      ? { targetCardDefinitionId: exposed[0] }
      : {}),
    ...(stage === "accepted" && receipt.unit === "scored_point"
      ? {
          negotiationFacedownTrashCount: facedownTrashCount ?? 0,
          negotiationPayerAgendaPointsAfter: agendaPoints(state, "runner"),
          negotiationPayeeAgendaPointsAfter: agendaPoints(state, "corp"),
        }
      : {}),
    ...(stage === "accepted" && receipt.unit === "agenda_point"
      ? {
          negotiationExposedDefinitionIds: exposed ?? [],
          negotiationPayerAgendaPointsAfter: agendaPoints(
            state,
            receipt.initiator,
          ),
          negotiationPayeeAgendaPointsAfter: agendaPoints(
            state,
            counterparty(receipt.initiator),
          ),
        }
      : {}),
    ...(stage === "accepted" &&
    (receipt.unit === "credits" ||
      receipt.unit === "virus" ||
      receipt.unit === "publicity")
      ? {
          negotiationPayerCreditsAfter: state[creditPayer(receipt)].credits,
          negotiationPayeeCreditsAfter:
            state[counterparty(creditPayer(receipt))].credits,
          ...(receipt.unit === "publicity"
            ? {
                negotiationRemovedBadPublicity: 1,
                corpBadPublicityAfter: state.corp.badPublicity,
              }
            : {}),
          ...(receipt.unit === "virus"
            ? {
                negotiationRemovedCounterCount:
                  receipt.virusCounters?.length ?? 0,
              }
            : {}),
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
    (effect.transfer === "initiator_scored_points_to_responder"
      ? definition.side !== "runner" ||
        effect.maximumTargets !== 0 ||
        !Number.isSafeInteger(effect.maximumTrash) ||
        effect.maximumTrash < 1
      : effect.transfer === "counterparty_credits_to_initiator"
        ? definition.side !== "runner" || effect.maximumTargets > 3
        : effect.transfer !== "initiator_credits_to_responder" &&
          definition.side !== "corp") ||
    (effect.transfer === "bank_credits_per_exposure_to_initiator" &&
      (!Number.isSafeInteger(effect.creditsPerExposure) ||
        effect.creditsPerExposure <= 0 ||
        effect.maximumTargets > 5)) ||
    !Number.isSafeInteger(effect.minimumTargets) ||
    !Number.isSafeInteger(effect.maximumTargets) ||
    effect.minimumTargets < 0 ||
    effect.maximumTargets < effect.minimumTargets
  )
    throw Error("negotiated_exchange_terms_invalid");
  return { definition, binding, effect };
}

function pointFunding(state: GameState): Receipt["agendaFunding"] {
  if ((state.corpBonusAgendaPoints ?? 0) >= 1) return { kind: "corp_bonus" };
  const id = state.corp.scoreArea
    .filter((id) => scoredAgendaPointValue(state, id) > 0)
    .sort(
      (a, b) =>
        scoredAgendaPointValue(state, a) - scoredAgendaPointValue(state, b) ||
        a.localeCompare(b),
    )[0];
  return id === undefined ? undefined : { kind: "scored_card", instanceId: id };
}

function openResponse(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  definitionId: CardDefinitionId,
  receipt: Receipt,
  targets: NonNullable<Receipt["targets"]>,
  allowAcceptance = true,
): void {
  const offer: Receipt = {
    ...receipt,
    stage: "response",
    targets,
    ...(receipt.unit === "exposure"
      ? {
          exposurePositions: targets.map(({ instanceId }) => {
            const pos = negotiableExposurePosition(state, instanceId);
            if (!pos) throw Error("negotiated_exposure_position_unbound");
            return pos;
          }),
        }
      : {}),
  };
  const to = counterparty(receipt.initiator);
  const target =
    receipt.unit !== "exposure" && targets.length === 1
      ? targets[0]
      : undefined;
  const knownTarget =
    target &&
    negotiatedTargetKnownTo(state.cardInstances[target.instanceId]!, to)
      ? {
          targetCardInstanceId: target.instanceId,
          targetDefinitionId: target.definitionId,
        }
      : {};
  const amount = receipt.amount!;
  open(
    state,
    sourceId,
    definitionId,
    offer,
    [
      ...(allowAcceptance
        ? [
            {
              id: "accept",
              value: "accept",
              label: "Annehmen",
              metadata: { amount, ...knownTarget },
            },
          ]
        : []),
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
  report(state, action, definitionId, offer, "offered");
}

function openTargets(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  definitionId: CardDefinitionId,
  receipt: Receipt,
  effect: NegotiatedExchangeEffectImplementation,
): void {
  const options = eligibleOptions(state, receipt, effect);
  if (options.length < effect.minimumTargets)
    throw Error("negotiated_exchange_targets_unavailable");
  if (options.length === 0) {
    openResponse(
      state,
      action,
      sourceId,
      definitionId,
      receipt.unit === "virus" ? { ...receipt, virusCounters: [] } : receipt,
      [],
    );
    return;
  }
  open(
    state,
    sourceId,
    definitionId,
    { ...receipt, stage: "targets" },
    options,
    effect.minimumTargets,
    Math.min(effect.maximumTargets, options.length),
  );
}

function removeBoundTargets(
  state: GameState,
  action: LegalAction,
  targets: NonNullable<Receipt["targets"]>,
): CardDefinitionId[] {
  const selected = targets
    .map((target, order) => {
      const seen = new Set<CardInstanceId>([target.instanceId]);
      let host = state.cardInstances[target.instanceId]?.hostedOn;
      while (host !== undefined) {
        if (seen.has(host)) throw Error("negotiated_exchange_cyclic_hosting");
        seen.add(host);
        host = state.cardInstances[host]?.hostedOn;
      }
      return { ...target, depth: seen.size, order };
    })
    .sort((a, b) => b.depth - a.depth || a.order - b.order);
  // Remove expressly selected children first, before their host can trash them.
  return selected.map(({ instanceId, definitionId }) => {
    removeInstalledCardFromGame(state, instanceId, action);
    return definitionId;
  });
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
    effect.transfer !== rule.effect.transfer ||
    effect.consideration !== rule.effect.consideration ||
    (effect.transfer === "initiator_scored_points_to_responder" &&
      (rule.effect.transfer !== effect.transfer ||
        rule.effect.maximumTrash !== effect.maximumTrash)) ||
    (effect.transfer === "bank_credits_per_exposure_to_initiator" &&
      (rule.effect.transfer !== effect.transfer ||
        effect.creditsPerExposure !== rule.effect.creditsPerExposure)) ||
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
    unit: unitFor(effect),
  };
  if (eligibleOptions(state, receipt, effect).length < effect.minimumTargets) {
    report(state, action, rule.definition.id, receipt, "unavailable");
    return;
  }
  if (effect.transfer === "bank_credits_per_exposure_to_initiator") {
    openTargets(
      state,
      action,
      sourceId,
      rule.definition.id,
      { ...receipt, amount: effect.creditsPerExposure },
      effect,
    );
    return;
  }
  if (receipt.unit === "agenda_point") {
    const funding = pointFunding(state);
    if (!funding) {
      report(state, action, rule.definition.id, receipt, "unavailable");
      return;
    }
    openTargets(
      state,
      action,
      sourceId,
      rule.definition.id,
      { ...receipt, amount: 1, agendaFunding: funding },
      effect,
    );
    return;
  }
  if (receipt.unit === "publicity") {
    const points = state.corp.badPublicity;
    if (!Number.isSafeInteger(points) || points < 1) {
      report(state, action, rule.definition.id, receipt, "unavailable");
      return;
    }
    receipt.badPublicityBefore = points;
  }
  const available =
    receipt.unit === "scored_point"
      ? scoredRunnerOfferMaximum(state)
      : state[creditPayer(receipt)].credits;
  if (!Number.isSafeInteger(available) || available < 0)
    throw Error("negotiated_exchange_credit_pool_invalid");
  const options = Array.from({ length: available + 1 }, (_, amount) => ({
    id:
      receipt.unit === "scored_point"
        ? `points_${amount}`
        : `credits_${amount}`,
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
    binding.sourceAbilityId !== receipt.sourceAbilityId ||
    receipt.unit !== unitFor(effect)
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
      amount < 0
    )
      throw Error("negotiated_exchange_amount_unavailable");
    if (receipt.unit === "scored_point") {
      const scoredPointShares = bindRunnerScoredOffer(state, amount);
      openResponse(
        state,
        action,
        sourceId,
        definition.id,
        { ...receipt, amount, scoredPointShares },
        [],
        effect.transfer === "initiator_scored_points_to_responder" &&
          canSettleScoredOffer(state, effect.maximumTrash),
      );
      return;
    }
    if (
      (receipt.unit !== "credits" &&
        receipt.unit !== "virus" &&
        receipt.unit !== "publicity") ||
      amount > state[creditPayer(receipt)].credits
    )
      throw Error("negotiated_exchange_amount_unavailable");
    if (receipt.unit === "publicity") {
      if (state.corp.badPublicity !== receipt.badPublicityBefore)
        throw Error("negotiated_exchange_publicity_stale");
      openResponse(
        state,
        action,
        sourceId,
        definition.id,
        { ...receipt, amount },
        [],
      );
      return;
    }
    openTargets(
      state,
      action,
      sourceId,
      definition.id,
      { ...receipt, amount },
      effect,
    );
    return;
  }
  const amount = receipt.amount;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0)
    throw Error("negotiated_exchange_amount_unbound");
  if (receipt.stage === "targets" && receipt.unit === "virus") {
    const keys = values.map((value) => {
      if (typeof value !== "string")
        throw Error("negotiated_exchange_counter_selection_unbound");
      return value;
    });
    const virusCounters = bindNegotiatedVirusCounters(state, keys);
    openResponse(
      state,
      action,
      sourceId,
      definition.id,
      { ...receipt, virusCounters },
      [],
    );
    return;
  }
  if (receipt.stage === "targets") {
    const candidates = new Set(
      targetOptions(state, receipt.initiator, receipt.unit).map(
        (item) => item.value,
      ),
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
    openResponse(state, action, sourceId, definition.id, receipt, targets);
    return;
  }
  const answer = values[0];
  const targets = receipt.targets;
  const targetCount =
    receipt.unit === "virus" ? receipt.virusCounters?.length : targets?.length;
  if (
    (answer !== "accept" && answer !== "decline") ||
    !targets ||
    targetCount === undefined ||
    targetCount < effect.minimumTargets ||
    targetCount > effect.maximumTargets
  )
    throw Error("negotiated_exchange_response_unbound");
  if (
    answer === "accept" &&
    effect.transfer === "initiator_scored_points_to_responder"
  ) {
    if (!receipt.scoredPointShares)
      throw Error("negotiated_exchange_scored_points_unbound");
  } else if (answer === "accept" && receipt.unit === "publicity") {
    if (
      amount > state[creditPayer(receipt)].credits ||
      !receipt.badPublicityBefore ||
      state.corp.badPublicity !== receipt.badPublicityBefore
    )
      throw Error("negotiated_exchange_publicity_stale");
  } else if (answer === "accept" && receipt.unit === "virus") {
    if (amount > state[creditPayer(receipt)].credits || !receipt.virusCounters)
      throw Error("negotiated_exchange_offer_stale");
    revalidateNegotiatedVirusCounters(state, receipt.virusCounters);
  } else if (
    answer === "accept" &&
    effect.transfer === "bank_credits_per_exposure_to_initiator"
  ) {
    const positions = receipt.exposurePositions;
    if (
      amount !== effect.creditsPerExposure ||
      positions?.length !== targets.length ||
      targets.some((target, i) => {
        const card = state.cardInstances[target.instanceId];
        return (
          !card ||
          card.definitionId !== target.definitionId ||
          JSON.stringify(card.zone) !== target.zoneKey ||
          JSON.stringify(
            negotiableExposurePosition(state, target.instanceId),
          ) !== JSON.stringify(positions[i])
        );
      })
    )
      throw Error("negotiated_exchange_offer_stale");
  } else if (answer === "accept") {
    const candidates = new Set(
      targetOptions(state, receipt.initiator, receipt.unit).map(
        (item) => item.value,
      ),
    );
    if (
      (receipt.unit === "agenda_point"
        ? amount !== 1 ||
          !receipt.agendaFunding ||
          JSON.stringify(receipt.agendaFunding) !==
            JSON.stringify(pointFunding(state))
        : amount > state[receipt.initiator].credits) ||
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
  returnActingSide(state, receipt.initiator);
  if (answer === "decline") {
    report(state, action, definition.id, receipt, "declined");
    return;
  }
  if (effect.transfer === "initiator_scored_points_to_responder") {
    const count = settleInsiderNegotiation(
      state,
      action,
      definition.id,
      amount,
      receipt.scoredPointShares!,
      effect.maximumTrash,
    );
    report(
      state,
      action,
      definition.id,
      receipt,
      "accepted",
      undefined,
      undefined,
      count,
    );
    return;
  }
  if (effect.transfer === "bank_credits_per_exposure_to_initiator") {
    const exposure = revealBoundInstallations(
      state,
      action,
      sourceId,
      definition.id,
      targets,
      amount,
    );
    report(
      state,
      action,
      definition.id,
      receipt,
      "accepted",
      undefined,
      exposure,
    );
    return;
  }
  if (receipt.unit === "publicity") {
    const payer = creditPayer(receipt);
    state[payer].credits -= amount;
    state[receipt.initiator].credits += amount;
    state.corp.badPublicity -= 1;
    action.payload = {
      ...action.payload,
      badPublicityBefore: receipt.badPublicityBefore!,
      badPublicityAfter: state.corp.badPublicity,
    };
    report(state, action, definition.id, receipt, "accepted");
    return;
  }
  if (receipt.unit === "virus") {
    const payer = creditPayer(receipt);
    state[payer].credits -= amount;
    state[receipt.initiator].credits += amount;
    removeNegotiatedVirusCounters(state, action, receipt.virusCounters!);
    report(state, action, definition.id, receipt, "accepted");
    return;
  }
  if (receipt.unit === "agenda_point") {
    spendCorpAgendaPoints(state, 1);
    state.runnerBonusAgendaPoints = (state.runnerBonusAgendaPoints ?? 0) + 1;
  } else {
    state[receipt.initiator].credits -= amount;
    state[counterparty(receipt.initiator)].credits += amount;
  }
  const exposed = removeBoundTargets(state, action, targets);
  report(state, action, definition.id, receipt, "accepted", exposed);
}
