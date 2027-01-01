import { runnerHeapTopPlayBinding } from "../play/runner-heap-top-play";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import {
  reserveTradeInstallReady,
  reserveTradeInstallPayload,
} from "../install/reserve-trade-state";
import {
  expandRunnerDeckInstallPaymentActions,
  runnerDeckInstallCreditTotal,
} from "../install/runner-program-install-payment";
import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import { runnerInstallCapabilitiesMet } from "../install/runner-install-capabilities";
import type { RunnerProgramInstallOfferHost } from "./runner-program-install-offers";
import type { buildRunnerHardwareInstallAction } from "./runner-install-actions";
import type { buildRunnerAgendaPointInstallAction } from "./runner-install-context-actions";

import { deckHostHasRoom, isDeckDefinitionId, runnerDeckHostIds } from "../../mechanics/runner-deck-host-state";

type RunnerHardwareInstallOfferHost = Pick<
  RunnerProgramInstallOfferHost,
  "state" | "cards"
> & {
  runner: Pick<
    RunnerProgramInstallOfferHost["runner"],
    "runnerCostPenaltySupportCreditCapacity"
  >;
  actions: {
    buildRunnerHardwareInstallAction: typeof buildRunnerHardwareInstallAction;
    buildRunnerAgendaPointInstallAction: typeof buildRunnerAgendaPointInstallAction;
  };
  install: {
    cardImplementationAgendaPointInstallCost: (
      definition: CardDefinition,
    ) => number;
    pickRunnerAgendaForAgendaPointCost: (
      state: GameState,
    ) => CardInstanceId | undefined;
  };
};

/** Ordinary hardware costs and prerequisites, also used by effect-granted installs. */
export function buildRunnerGripHardwareInstallActions(
  host: RunnerHardwareInstallOfferHost,
  id: CardInstanceId,
  spendAction: boolean,
  from: "grip" | "reserve_trade" | "heap_top" = "grip",
  hardwareBundleDiscount = 0,
): LegalAction[] {
  const { state } = host;
  if (
    !Number.isSafeInteger(hardwareBundleDiscount) ||
    hardwareBundleDiscount < 0 ||
    (hardwareBundleDiscount > 0 && (spendAction || from !== "grip"))
  )
    throw Error("runner_hardware_install_bundle_offer_invalid");
  const card = state.cardInstances[id];
  if (
    !card ||
    card.owner !== "runner" ||
    card.controller !== "runner" ||
    (from === "reserve_trade"
      ? spendAction || !reserveTradeInstallReady(state, id)
      : from === "heap_top"
        ? !spendAction || runnerHeapTopPlayBinding(state)?.cardId !== id
        : card.zone.zone !== "grip" || !state.runner.grip.includes(id))
  )
    return [];
  const definition = host.cards.definitionFor(state, id);
  if (definition.type !== "hardware") return [];
  const printedAndOngoingPrice = runnerInstallCreditCost(state, id, definition);
  const price = Math.max(0, printedAndOngoingPrice - hardwareBundleDiscount);
  if (hardwareBundleDiscount > 0 && price === printedAndOngoingPrice) return [];
  const normalCreditCapacity =
    state.runner.credits +
    host.runner.runnerCostPenaltySupportCreditCapacity(state);
  const deckCreditCapacity = runnerDeckInstallCreditTotal(state, definition);
  if (
    (spendAction && state.runner.clicks < 1) ||
    !runnerInstallCapabilitiesMet(state, definition) ||
    normalCreditCapacity + deckCreditCapacity < price
  )
    return [];
  const points =
    host.install.cardImplementationAgendaPointInstallCost(definition);
  const agenda =
    points > 0
      ? host.install.pickRunnerAgendaForAgendaPointCost(state)
      : undefined;
  if (points > 0 && !agenda) return [];
  const action = agenda
    ? host.actions.buildRunnerAgendaPointInstallAction(state, {
        cardId: id,
        definition,
        installAgendaPointCost: points,
        spentAgendaCardId: agenda,
        targetRequirementId: "hardwareCard",
        // The route was already validated above; the granted installation
        // does not move the card to Grip before the player chooses it.
        sourceZone:
          from === "reserve_trade"
            ? "special.set_aside"
            : from === "heap_top"
              ? "runner.heap"
              : "runner.grip",
      })
    : host.actions.buildRunnerHardwareInstallAction(state, id, definition);
  action.costs = action.costs.map((c) => ({
    ...c,
    clicks: spendAction ? 1 : 0,
    ...(c.credits === undefined ? {} : { credits: price }),
  }));
  if (from === "reserve_trade")
    action.payload = {
      ...action.payload,
      ...reserveTradeInstallPayload(state, id),
    };
  if (hardwareBundleDiscount > 0) {
    action.actionId += ":hardware_bundle_discount";
    action.payload = { ...action.payload, hardwareBundleUseDiscount: true };
  }
  const alternatives = expandRunnerDeckInstallPaymentActions(state, action, definition, price, normalCreditCapacity);
  const deckHosts = isDeckDefinitionId(definition.id) ? runnerDeckHostIds(state) : [];
  if (!deckHosts.length) return alternatives;
  return deckHosts.filter((id) => deckHostHasRoom(state, id)).flatMap((deckHostId) => alternatives.map((candidate) => ({
    ...candidate,
    actionId: `${candidate.actionId}:deck_host:${deckHostId}`,
    payload: { ...candidate.payload, deckHostId, deckHostTargetDefinitionId: host.cards.definitionFor(state, deckHostId).id },
  })));
}
