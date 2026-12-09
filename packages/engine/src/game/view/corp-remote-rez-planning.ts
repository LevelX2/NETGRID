import type {
  CorpServer,
  GameState,
  VisibleCard,
  VisibleCorpRemoteRezPlanning,
} from "@netgrid/shared";
import { projectInstalledCorpIceRezCost } from "../payment";
import { corpIceRezPaymentSources } from "../payment/corp-ice-rez-payment";
import { spendCorpInstallRezCredits } from "../payment/corp-install-rez-payment";
import { visibleCorpCard } from "./card-view";
import {
  certifyPostInstallRezComposition,
  visibleFixedRezLayers,
} from "./post-install-rez-composition";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { projectCorpIcePostRezRunState } from "./visible-post-rez-run-quote";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

type Projected = Extract<VisibleCorpRemoteRezPlanning, { kind: "projected" }>;
const MAX_PROJECTED_PREFIXES = 24;

/** Reprice from outer to inner and keep the facts of encounters already passed. */
export function quoteCorpRemoteRezPlanning(
  state: GameState,
  server: CorpServer,
  visibleIce: readonly VisibleCard[],
): VisibleCorpRemoteRezPlanning | undefined {
  if (
    server.kind !== "remote" ||
    visibleIce.every((ice) => ice.rezzed) ||
    state.run ||
    state.trace ||
    state.pendingChoice
  )
    return undefined;
  const binding = {
    stateVersion: state.stateVersion,
    serverId: server.id,
    iceOrder: [...server.ice],
  };
  const noSeparatePayment =
    !state.corpTemporaryInstallRezCredits &&
    corpIceRezPaymentSources(state).length === 0;
  const layers = noSeparatePayment
    ? visibleFixedRezLayers(visibleIce)
    : undefined;
  if (
    layers &&
    layers.every(
      (ice) => ice.rezzed || !ice.effectivePostRezRunQuote.creditGainOnRez,
    ) &&
    certifyPostInstallRezComposition(state, layers).status ===
      "independent_fixed_branches"
  )
    return { ...binding, kind: "independent" };

  if (
    !noSeparatePayment ||
    state.pendingCorpCreditGainReplacement ||
    state.specialZoneHarness ||
    state.eventModificationHarness ||
    hasUnprovenInstalledRunnerVisibility(state)
  )
    return { ...binding, kind: "projected", paths: [], complete: false };

  const paths: Projected["paths"][number][] = [];
  const prefixes = [
    {
      board: state,
      remaining: visibleIce
        .flatMap((ice, index) => (ice.rezzed ? [] : [index]))
        .reverse(),
      encounters: visibleIce.map((ice) =>
        ice.rezzed ? ice.effectiveRunQuote : null,
      ),
      minimumStartingCredits: 0,
    },
  ];
  let attempts = 0;
  let complete = true;
  search: for (const prefix of prefixes) {
    for (const [offset, position] of prefix.remaining.entries()) {
      if (attempts === MAX_PROJECTED_PREFIXES) {
        complete = false;
        break search;
      }
      attempts++;
      const id = server.ice[position]!;
      const cost = projectInstalledCorpIceRezCost(prefix.board, id);
      if (
        cost?.complete !== true ||
        cost.costKind !== "fixed" ||
        cost.mandatoryAdditionalCosts.agendaPoints !== 0 ||
        cost.finalCredits > prefix.board.corp.credits ||
        corpIceRezPaymentSources(prefix.board, cost.finalCredits).length > 0
      ) {
        complete = false;
        continue;
      }
      const paid = { ...prefix.board, corp: { ...prefix.board.corp } };
      spendCorpInstallRezCredits(paid, cost.finalCredits);
      const next = projectCorpIcePostRezRunState(
        paid,
        id,
        visibleCorpCard(paid, id, "corp", "ice"),
      );
      if (!next?.complete) {
        complete = false;
        continue;
      }
      const encounters = server.ice.map((iceId, index) => {
        if (index > position) return prefix.encounters[index];
        if (!next.state.cardInstances[iceId]?.rezzed) return null;
        return visibleEffectiveIceRunQuote(
          next.state,
          iceId,
          visibleCorpCard(next.state, iceId, "corp", "ice"),
        );
      });
      const minimumStartingCredits = Math.max(
        prefix.minimumStartingCredits,
        state.corp.credits - paid.corp.credits,
      );
      if (encounters.every((ice) => ice !== undefined)) {
        paths.push({
          minimumStartingCredits,
          corpBidCreditsAfterRez: next.state.corp.credits,
          rezzedIce: encounters.filter((ice) => ice !== null),
        });
      } else {
        complete = false;
      }
      prefixes.push({
        board: next.state,
        remaining: prefix.remaining.slice(offset + 1),
        encounters,
        minimumStartingCredits,
      });
    }
  }
  return { ...binding, kind: "projected", paths, complete };
}
