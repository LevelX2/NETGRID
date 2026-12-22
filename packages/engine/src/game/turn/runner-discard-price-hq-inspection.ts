import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  DISCARD_PRICE_HQ_SELECT,
  DISCARD_PRICE_HQ_VIEW,
  type CardInstanceId,
  type PublicChronicleSequence,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import { runnerGripDiscardPrices } from "../payment/runner-grip-discard-price";
import { definitionFor } from "../state/card-server-lookup";
import { discardHandCard } from "../state/zone-mutation";
import { selectedChoiceIds } from "../choices/choice-validation";
import type { buildLegalAction } from "./action-builders";

function binding(state: GameState, id: CardInstanceId) {
  const c = state.cardInstances[id];
  if (
    !c?.faceup ||
    c.controller !== "runner" ||
    c.maintenance ||
    !state.runner.rig.resources.includes(id)
  )
    return undefined;
  const rule = engineCardByDefinitionId(c.definitionId)?.engine
    .runnerDiscardPriceInspection;
  if (rule?.kind !== "discard_grip_then_corp_reveals_hq") return undefined;
  return {
    rule,
    definition: definitionFor(state, id),
    capabilityId: canonicalCapabilityId(c.definitionId, rule.capabilityKey),
  };
}
function runnerMain(state: GameState) {
  return (
    state.phase === "runner_action_phase" &&
    state.timingPoint === "runner_action.main" &&
    state.activeSide === "runner" &&
    !state.run
  );
}

export function buildDiscardPriceHqActions(
  state: GameState,
  build: typeof buildLegalAction,
) {
  if (!runnerMain(state) || state.runner.clicks < 1 || state.pendingChoice)
    return [];
  const prices = runnerGripDiscardPrices(state);
  return state.runner.rig.resources.flatMap((id) => {
    const source = binding(state, id);
    if (!source) return [];
    return prices.map((price) => {
      const action = build(
        state,
        "runner",
        "trigger_ability",
        `${source.definition.title}: ${price.title} abwerfen`,
        id,
        [{ clicks: 1 }],
        {
          cardId: id,
          sourceDefinitionId: source.definition.id,
          runnerDiscardPriceInspection: true,
          runnerDiscardPriceInspectionTarget: price.id,
          runnerDiscardPriceInspectionTargetDefinitionId: price.definitionId,
          runnerDiscardPriceInspectionQuote: price.price,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: source.rule.capabilityKey,
          cardImplementationAbilityId: source.capabilityId,
        },
        {
          abilityRef: {
            sourceCardInstanceId: id,
            sourceAbilityId: source.capabilityId,
          },
        },
      );
      action.actionId += `:hq-discard:${price.id}`;
      action.visibility = "private_to_actor";
      return action;
    });
  });
}

export function openDiscardPriceHqInspection(
  state: GameState,
  legal: LegalAction,
  spendClick: (state: GameState, side: "runner") => void,
) {
  const bound = binding(state, legal.source);
  const p = legal.payload;
  const price = runnerGripDiscardPrices(state).find(
    (entry) => entry.id === p?.runnerDiscardPriceInspectionTarget,
  );
  const turnSerial = state.turnSerial;
  if (
    !runnerMain(state) ||
    state.pendingChoice ||
    state.runner.clicks < 1 ||
    legal.side !== "runner" ||
    legal.expiresAtStateVersion !== state.stateVersion ||
    !bound ||
    p?.cardId !== legal.source ||
    legal.abilityRef?.sourceAbilityId !== bound.capabilityId ||
    legal.abilityRef?.sourceCardInstanceId !== legal.source ||
    !price ||
    price.price !== p.runnerDiscardPriceInspectionQuote ||
    price.definitionId !== p.runnerDiscardPriceInspectionTargetDefinitionId ||
    typeof turnSerial !== "number" ||
    legal.costs[0]?.clicks !== 1
  )
    throw Error("discard_price_hq_inspection_offer_unbound");
  spendClick(state, "runner");
  discardHandCard(state, "runner", price.id);
  const count = Math.min(price.price, state.corp.hq.length);
  const chronicleOriginStateVersion = state.stateVersion + 1;
  const chronicleSequence = {
    family: "paid_hq_review",
    originStateVersion: chronicleOriginStateVersion,
    step: 0,
    role: count ? "start" : "single",
    status: count ? "open" : "completed",
    source: bound.definition.id,
    owner: "runner",
    replacesAction: true,
    data: { phase: count ? "choose" : "empty", paidCard: price.definitionId, printedPrice: price.price, count },
  } satisfies PublicChronicleSequence;
  legal.payload = { ...p, hiddenZoneBarrier: true };
  legal.chronicleSequence = chronicleSequence;
  if (!count) return;
  state.pendingChoice = {
    choiceId: `discard_price_hq_select.${state.stateVersion + 1}`,
    source: DISCARD_PRICE_HQ_SELECT,
    side: "corp",
    kind: "select_cards",
    visibility: "hidden_info_barrier",
    presentationKey: "discard_price_hq_select",
    sourceCardInstanceId: legal.source,
    sourceCardDefinitionId: bound.definition.id,
    minSelections: count,
    maxSelections: count,
    stateVersion: state.stateVersion + 1,
    prompt: `Wähle ${count} verschiedene HQ-Karten.`,
    options: state.corp.hq.map((id, index) => ({
      id: `hq_show_${index + 1}`,
      value: id,
      label: definitionFor(state, id).title,
    })),
    discardPriceHqInspection: {
      originActionId: legal.actionId,
      chronicleOriginStateVersion,
      turnSerial,
      discardedId: price.id,
      price: price.price,
      count,
    },
  };
}

export function resolveDiscardPriceHqInspection(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const window = state.pendingChoice;
  const receipt = window?.discardPriceHqInspection;
  const source = window?.sourceCardInstanceId;
  const current = source && binding(state, source);
  if (
    !runnerMain(state) ||
    !window ||
    !receipt ||
    !current ||
    window.kind !== "select_cards" ||
    current.definition.id !== window.sourceCardDefinitionId ||
    window.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== window.choiceId ||
    action.side !== window.side ||
    player.side !== window.side ||
    receipt.turnSerial !== state.turnSerial ||
    !state.runner.heap.includes(receipt.discardedId) ||
    window.visibility !== "hidden_info_barrier" ||
    receipt.count !== Math.min(receipt.price, state.corp.hq.length) ||
    !receipt.originActionId ||
    receipt.count <= 0
  )
    throw Error("discard_price_hq_inspection_choice_unbound");
  const selected = selectedChoiceIds(player.selectedChoices);
  const first = window.source === DISCARD_PRICE_HQ_SELECT;
  if (first) {
    if (
      window.side !== "corp" ||
      selected.length !== receipt.count ||
      new Set(selected).size !== receipt.count ||
      window.minSelections !== receipt.count ||
      window.maxSelections !== receipt.count
    )
      throw Error("discard_price_hq_selection_count_invalid");
    const ids = selected.map((key) => {
      const id = window.options.find((o) => o.id === key)?.value;
      if (typeof id !== "string" || !state.corp.hq.includes(id))
        throw Error("discard_price_hq_selection_target_invalid");
      return id;
    });
    state.pendingChoice = {
      ...window,
      source: DISCARD_PRICE_HQ_VIEW,
      side: "runner",
      presentationKey: "discard_price_hq_view",
      choiceId: `discard_price_hq_view.${state.stateVersion + 1}`,
      prompt: "Sieh dir die gezeigten HQ-Karten an.",
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      options: [
        ...ids.map((id, index) => ({
          id: `hq_seen_${index + 1}`,
          value: id,
          label: definitionFor(state, id).title,
          selectable: false,
        })),
        { id: "done", value: "done", label: "Fertig" },
      ],
    };
  } else {
    if (
      window.source !== DISCARD_PRICE_HQ_VIEW ||
      window.side !== "runner" ||
      selected.length !== 1 ||
      selected[0] !== "done" ||
      window.options.filter((o) => o.selectable === false).length !==
        receipt.count
    )
      throw Error("discard_price_hq_confirmation_invalid");
    delete state.pendingChoice;
  }
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    sourceDefinitionId: current.definition.id,
  };
  action.chronicleSequence = {
      family: "paid_hq_review",
      originStateVersion: receipt.chronicleOriginStateVersion,
      step: first ? 1 : 2,
      role: first ? "progress" : "finish",
      status: first ? "open" : "completed",
      source: current.definition.id,
      owner: "runner",
      replacesAction: true,
      data: {
        phase: first ? "shown" : "done",
        paidCard: definitionFor(state, receipt.discardedId).id,
        printedPrice: receipt.price,
        count: receipt.count,
      },
  } satisfies PublicChronicleSequence;
}
