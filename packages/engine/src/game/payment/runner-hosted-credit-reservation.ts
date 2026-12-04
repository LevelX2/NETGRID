import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { runnerInstalledCardIds } from "../state/card-server-lookup";
import { buildLegalAction } from "../turn/action-builders";

/** Reservation is a payment instruction, never a printed ability or paid action. */
export function isReservableRunnerCreditSource(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const instance = state.cardInstances[cardId];
  if (
    !instance ||
    instance.controller !== "runner" ||
    !instance.faceup ||
    !runnerInstalledCardIds(state).includes(cardId)
  )
    return false;
  const source = cardImplementationForDefinitionId(
    instance.definitionId,
  )?.restrictedHostedCreditSource;
  return Boolean(
    source &&
    source.counterType === "bit" &&
    source.availability === "runner_installed" &&
    !source.refresh &&
    source.usableFor.some((use) =>
      [
        "using_icebreaker_during_run",
        "using_icebreaker_during_run_non_noisy",
        "using_killer_during_run",
      ].includes(use),
    ),
  );
}

export function runnerHostedCreditReservationActions(
  state: GameState,
): LegalAction[] {
  return runnerInstalledCardIds(state).flatMap((cardId) => {
    if (!isReservableRunnerCreditSource(state, cardId)) return [];
    const instance = state.cardInstances[cardId]!;
    if (!instance.hostedCreditsReserved && (instance.counters?.bit ?? 0) <= 0)
      return [];
    const reserve = !instance.hostedCreditsReserved;
    return [
      buildLegalAction(
        state,
        "runner",
        "set_hosted_credit_reservation",
        reserve ? "Vorrat aufbewahren" : "Vorrat freigeben",
        cardId,
        [],
        {
          reserveHostedCredits: reserve,
          sourceCardDefinitionId: instance.definitionId,
        },
      ),
    ];
  });
}

export function setRunnerHostedCreditReservation(
  state: GameState,
  action: LegalAction,
): void {
  const reserve = action.payload?.reserveHostedCredits;
  if (
    action.side !== "runner" ||
    typeof reserve !== "boolean" ||
    !isReservableRunnerCreditSource(state, action.source)
  )
    throw new Error("hosted_credit_reservation_source_invalid");
  const instance = state.cardInstances[action.source]!;
  if (reserve === Boolean(instance.hostedCreditsReserved))
    throw new Error("hosted_credit_reservation_state_unchanged");
  if (reserve) instance.hostedCreditsReserved = true;
  else delete instance.hostedCreditsReserved;
}
