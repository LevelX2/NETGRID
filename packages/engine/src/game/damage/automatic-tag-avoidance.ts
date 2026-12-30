import { AUTOMATIC_TAG_AVOIDANCE_CHOICE } from "@netgrid/shared";
import type {
  ChoiceRequest,
  EventModificationCandidate,
  GameState,
  ImminentEvent,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpGeneralCredits } from "../payment/corp-run-credit-payment";
import { definitionFor, numberPayload } from "./damage-runtime-context";

export function automaticTagAvoidanceCandidate(
  state: GameState,
  event: ImminentEvent,
) {
  if (
    event.eventType !== "add_tag" ||
    event.affectedSide !== "runner" ||
    event.payload.automaticTagAvoidanceResolved === true ||
    numberPayload(event, "amount") <= 0
  )
    return;
  for (const id of state.runner.rig.hardware) {
    const instance = state.cardInstances[id];
    if (
      !instance?.faceup ||
      instance.controller !== "runner" ||
      instance.maintenance
    )
      continue;
    const definition = definitionFor(state, id);
    const source = cardImplementationForDefinitionId(
      definition.id,
    )?.automaticTagAvoidance;
    if (!source) continue;
    if (
      !Number.isSafeInteger(source.corpCostPerTag) ||
      source.corpCostPerTag < 1
    )
      throw Error("automatic_tag_avoidance_invalid_unit_cost");
    return {
      candidateId: `automatic_tag_avoidance_${id}`,
      eventId: event.eventId,
      kind: "avoid",
      controller: "corp",
      sourceRef: {
        kind: "card",
        instanceId: id,
        definitionId: definition.id,
        label: definition.title,
      },
      priority: 1,
      visibility: "public",
      optional: false,
      tagAvoidanceBypassCostPerTag: source.corpCostPerTag,
    } satisfies EventModificationCandidate;
  }
}

function maxPassableTags(
  state: GameState,
  event: ImminentEvent,
  price: number,
) {
  return Math.min(
    numberPayload(event, "amount"),
    Math.floor(corpGeneralCreditAvailability(state) / price),
  );
}

export function automaticTagAvoidanceChoice(
  state: GameState,
  event: ImminentEvent,
  candidate: EventModificationCandidate,
  windowId: number,
  stateVersion: number,
): ChoiceRequest {
  const price = candidate.tagAvoidanceBypassCostPerTag;
  if (
    !price ||
    !candidate.sourceRef.instanceId ||
    candidate.sourceRef.definitionId === undefined
  )
    throw Error("automatic_tag_avoidance_choice_invalid");
  return {
    choiceId: `automatic_tag_avoidance_${windowId}`,
    source: AUTOMATIC_TAG_AVOIDANCE_CHOICE,
    side: "corp",
    sourceCardInstanceId: candidate.sourceRef.instanceId,
    sourceCardDefinitionId: candidate.sourceRef.definitionId,
    kind: "select_option",
    presentationKey: "damage_prevention",
    prompt: "Automatische Tag-Vermeidung umgehen?",
    options: Array.from(
      { length: maxPassableTags(state, event, price) + 1 },
      (_, amount) => ({
        id: `buy_through_${amount}`,
        label: `${amount * price} Credits: ${amount} Tags durchlassen`,
        value: amount,
        metadata: {
          optionKind: "buy_through_tag_avoidance",
          amount,
          creditCost: amount * price,
        },
      }),
    ),
    minSelections: 1,
    maxSelections: 1,
    stateVersion,
    visibility: "public",
  };
}

export function automaticTagAvoidanceReceipt(
  event: ImminentEvent,
  candidate: EventModificationCandidate,
  passed: number,
) {
  const incoming = numberPayload(event, "amount");
  if (
    candidate.sourceRef.definitionId === undefined ||
    candidate.tagAvoidanceBypassCostPerTag === undefined
  )
    throw Error("automatic_tag_avoidance_receipt_unbound");
  return {
    tagShieldDefinitionId: candidate.sourceRef.definitionId,
    tagShieldIncoming: incoming,
    tagShieldPassed: passed,
    tagShieldAvoided: incoming - passed,
    preventedTags: incoming - passed,
    tagShieldCreditsPaid: passed * candidate.tagAvoidanceBypassCostPerTag,
  };
}

export function resolveAutomaticTagAvoidanceChoice(
  state: GameState,
  event: ImminentEvent,
  action: LegalAction,
  player: PlayerAction,
): ImminentEvent {
  const candidate = automaticTagAvoidanceCandidate(state, event);
  const choice = state.pendingChoice;
  const window = state.eventModificationWindow;
  const selectedIds = selectedChoiceIds(player.selectedChoices);
  const selected = choice?.options.find(
    (option) => option.id === selectedIds[0],
  );
  const amount = selected?.value;
  const price = candidate?.tagAvoidanceBypassCostPerTag;
  if (
    !candidate ||
    !price ||
    event.controller !== "corp" ||
    window?.candidates[0]?.candidateId !== candidate.candidateId ||
    window.eventId !== event.eventId ||
    choice?.source !== AUTOMATIC_TAG_AVOIDANCE_CHOICE ||
    selectedIds.length !== 1 ||
    choice.choiceId !== player.selectedChoices?.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    choice.sourceCardInstanceId !== candidate.sourceRef.instanceId ||
    choice.sourceCardDefinitionId !== candidate.sourceRef.definitionId ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > maxPassableTags(state, event, price) ||
    selected?.id !== `buy_through_${amount}` ||
    selected.metadata?.creditCost !== amount * price
  )
    throw Error("automatic_tag_avoidance_choice_stale_or_unaffordable");
  if (amount > 0) spendCorpGeneralCredits(state, amount * price);
  action.payload = {
    ...action.payload,
    ...automaticTagAvoidanceReceipt(event, candidate, amount),
  };
  return {
    ...event,
    payload: { ...event.payload, amount, automaticTagAvoidanceResolved: true },
  };
}
