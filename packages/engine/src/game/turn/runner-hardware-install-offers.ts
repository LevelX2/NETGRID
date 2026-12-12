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
import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import { runnerInstallCapabilitiesMet } from "../install/runner-install-capabilities";
import type { RunnerProgramInstallOfferHost } from "./runner-program-install-offers";
import type { buildRunnerHardwareInstallAction } from "./runner-install-actions";
import type { buildRunnerAgendaPointInstallAction } from "./runner-install-context-actions";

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
  from: "grip" | "reserve_trade" = "grip",
): LegalAction[] {
  const { state } = host;
  const card = state.cardInstances[id];
  if (
    !card ||
    card.owner !== "runner" ||
    card.controller !== "runner" ||
    (from === "reserve_trade"
      ? spendAction || !reserveTradeInstallReady(state, id)
      : card.zone.zone !== "grip" || !state.runner.grip.includes(id))
  )
    return [];
  const definition = host.cards.definitionFor(state, id);
  if (
    definition.type !== "hardware" ||
    (spendAction && state.runner.clicks < 1) ||
    !runnerInstallCapabilitiesMet(state, definition) ||
    state.runner.credits +
      host.runner.runnerCostPenaltySupportCreditCapacity(state) <
      runnerInstallCreditCost(state, id)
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
      })
    : host.actions.buildRunnerHardwareInstallAction(state, id, definition);
  action.costs = action.costs.map((c) => ({
    ...c,
    clicks: spendAction ? 1 : 0,
    ...(c.credits === undefined
      ? {}
      : { credits: runnerInstallCreditCost(state, id) }),
  }));
  if (from === "reserve_trade")
    action.payload = {
      ...action.payload,
      ...reserveTradeInstallPayload(state, id),
    };
  return [action];
}
