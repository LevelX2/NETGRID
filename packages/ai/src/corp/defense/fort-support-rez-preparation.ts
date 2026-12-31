import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { deckTactic } from "../../deck-tactics";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { assessCorpBoardProtectionDelta } from "./board-protection-delta";
import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import { corpFundedCentralProtectionReserve } from "./corp-server-protection-reserve";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentRootRezPreparationFacts } from "../../actions/root-rez-preparation-facts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import { corpRepeatableActionIncomeProfile } from "../economy/repeatable-income-profile";
import { corpHandArchiveCurrentNeed } from "../hand-management/hand-archive-owner";
import { corpPreferredRezDiscountSubtype } from "./rez-subtype";
import { closingRootRezConsumesTerminalReserve } from "./defense-rez-discovery";

/** Defense prepares a conditional receiver, not an imaginary future run/action. */
export function corpFortSupportRezPreparationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal[] {
  const tolls = new Map<
    CorpGenericDefenseSignal,
    { source: string; priority: number }
  >();
  const signals = input.legalActions.flatMap((action) => {
    const facts = currentRootRezPreparationFacts(input, action),
      candidate = candidates.find((c) => c.actionId === action.actionId);
    if (
      !facts ||
      !["prepare_source_rez", "prepare_source_install"].includes(
        facts.quote.stage,
      ) ||
      facts.quote.kind === "unavailable" ||
      !candidate ||
      candidate.costProfile.costKnownStatus !== "known" ||
      candidate.costProfile.additionalCosts.length ||
      candidate.costProfile.creditCost !==
        (facts.quote.stage === "prepare_source_install"
          ? facts.quote.sourceInstallCost?.credits
          : facts.quote.sourceRezCredits)
    )
      return [];
    const admitted = assessCorpFortSupportPreparation(
      input,
      action,
      candidate,
      facts,
      scoreProjects,
      allocation,
    );
    if (
      facts.quote.kind === "successful_run_tag_toll" &&
      facts.quote.stage === "prepare_source_install" &&
      allocation?.status === "known"
    ) {
      const { server } = facts;
      const central =
        server.id === "hq" || server.id === "rd"
          ? allocation.evidence[server.id]
          : undefined;
      const decisive = central
        ? central.threat === "terminal" &&
          central.expectedAgendaLoss.numerator > 0
        : server.root.some(
            (c) =>
              c.known &&
              c.type === "agenda" &&
              c.agendaPoints !== undefined &&
              c.agendaPoints >=
                input.playerView.agendaPointsToWin -
                  input.playerView.opponent.agendaPoints,
          );
      const repeat =
        central?.threat === "acute" &&
        central.recentSuccessfulAccessRunnerTurns > 0 &&
        central.expectedAgendaLoss.numerator > 0;
      for (const signal of admitted)
        tolls.set(signal, {
          source: action.source,
          priority: decisive ? 2 : repeat ? 1 : 0,
        });
    }
    return admitted;
  });
  // Unlike another ICE layer, a toll only applies on success. Compare
  // funded placements of this copy before general central allocation.
  return signals.filter((signal) => {
    const current = tolls.get(signal);
    return (
      !current ||
      ![...tolls.values()].some(
        (other) =>
          other.source === current.source && other.priority > current.priority,
      )
    );
  });
}

export function assessCorpFortSupportPreparation(
  input: AiDecisionInput,
  action: import("@netgrid/shared").LegalAction,
  candidate: ActionSemanticCandidate,
  facts: NonNullable<ReturnType<typeof currentRootRezPreparationFacts>>,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal[] {
  if (facts.quote.kind === "unavailable") return [];
  const { quote: q, server } = facts;
  // The conditional receiver is not a paid current ICE or a certified
  // repricing of the present reserve. Use the same closing-rez admission
  // proof as exact root support before advertising a preparatory route.
  if (
    q.stage === "prepare_source_rez" &&
    closingRootRezConsumesTerminalReserve(input, candidate, scoreProjects, allocation)
  ) return [];
  const installing = q.stage === "prepare_source_install";
  const setupCredits = q.sourceRezCredits + (q.sourceInstallCost?.credits ?? 0);
  let installedAccessReceiver: CorpGenericDefenseSignal["installedAccessReceiver"];
  let value = 0,
    expense = setupCredits,
    receiverId: string | undefined;
  if (q.kind === "successful_run_tag_toll") {
    const run = input.playerView.run;
    if (
      run &&
      (run.attackedServerId !== server.id || run.successful || run.breach)
    )
      return [];
    const remote = isRemoteServerId(server.id);
    const agenda =
      remote && server.root.some((c) => c.known && c.type === "agenda");
    const central =
      server.id === "rd"
        ? input.playerView.own.stackOrRdCount > 0
        : server.id === "hq" &&
          input.playerView.own.gripOrHq.some((c) => c.type === "agenda");
    const bait =
      remote && !agenda && deckTactic(input) === "access_traps"
        ? server.root.find(
            (c) => c.known && c.type === "asset" && !c.maintenance,
          )
        : undefined;
    if (bait?.definitionId !== undefined) {
      const effect = projectKnownCorpCardAccessEffect({
        input,
        sourceDefinitionId: bait.definitionId,
        sourceCard: bait,
      });
      if (
        effect.status !== "complete" ||
        effect.threatValue <= 0 ||
        !effect.corpCanPayActivation ||
        !effect.activationCreditCost
      )
        return [];
      // Keep the access payment available after installing and rezzing the toll.
      expense += effect.activationCreditCost;
      const restrictedAfterSetup = Math.max(
        0,
        (input.playerView.own.installRezOnlyCredits ?? 0) - setupCredits,
      );
      if (
        input.playerView.own.credits - expense - restrictedAfterSetup <
        corpFundedCentralProtectionReserve(input, action.source)
      )
        return [];
    } else if (!agenda && !central) return [];
    if (q.creditCost === 0) return [];
    const expiring = run
      ? (run.badPublicityCredits ?? 0) +
        (run.runnerRunTemporaryCredits?.remaining ?? 0)
      : (input.playerView.runnerNextRunBadPublicityCredits ?? 0);
    const usefulPrice = Math.max(0, q.creditCost - expiring);
    if (usefulPrice === 0) return [];
    // Conditional access deterrence, not a promise of future tags or a win.
    const marginalPrice = Math.min(60, usefulPrice * 20 + q.tags * 5);
    // A breach reaches the installed receiver directly. A central draw may miss.
    value = 110 + marginalPrice - setupCredits * 5;
    if (installing && (agenda || bait)) {
      installedAccessReceiver = agenda ? "agenda" : "funded_trap";
      value += Math.min(20, marginalPrice);
    }
    receiverId = server.id;
  } else if (q.kind === "local_ice_rez_discount") {
    const selected = corpPreferredRezDiscountSubtype(input, server, q);
    const currentNeed =
      server.id === "rd"
        ? input.playerView.own.stackOrRdCount > 0
        : server.id === "hq"
          ? input.playerView.own.gripOrHq.some((c) => c.type === "agenda")
          : server.root.some((c) => c.known && c.type === "agenda");
    if (!currentNeed) return [];
    if (
      input.playerView.run &&
      (input.playerView.run.phase !== "approach_ice" ||
        input.playerView.run.attackedServerId !== server.id)
    )
      return [];
    const applicable = selected.receivers
      .filter(
        (r) =>
          (!input.playerView.run ||
            input.playerView.run.approachedIce?.instanceId ===
              r.cardInstanceId) &&
          input.playerView.own.credits >= expense + r.afterCredits,
      )
      .sort(
        (a, b) =>
          a.afterCredits - b.afterCredits ||
          a.cardInstanceId.localeCompare(b.cardInstanceId),
      );
    const first = applicable[0],
      saving = selected.receivers.reduce(
        (sum, r) => sum + r.beforeCredits - r.afterCredits,
        0,
      );
    if (
      !first ||
      saving < setupCredits ||
      input.playerView.own.credits < expense ||
      (installing &&
        (input.playerView.run ||
          input.playerView.own.clicks < (q.sourceInstallCost?.clicks ?? 0)))
    )
      return [];
    expense += first.afterCredits;
    receiverId = first.cardInstanceId;
    value = 120 + Math.min(100, (saving - setupCredits) * 20);
  } else if (q.kind === "local_root_trash_tax") {
    if (
      input.playerView.run ||
      input.playerView.timingPoint !== "corp_action.main"
    )
      return [];
    const receiver = q.receivers.find((r) => {
      const card = server.root.find((c) => c.instanceId === r.cardInstanceId)!;
      return (
        card.rezzed &&
        !card.maintenance &&
        (corpRepeatableActionIncomeProfile(card.definitionId) ||
          corpHandArchiveCurrentNeed(input, card))
      );
    });
    if (!receiver) return [];
    receiverId = receiver.cardInstanceId;
    // Protect an existing useful function. This is a conditional price
    // increase; neither a future access nor a denied trash is guaranteed.
    value =
      80 +
      Math.min(30, receiver.afterCredits - receiver.beforeCredits) -
      expense * 10;
  } else {
    if (
      input.playerView.run ||
      input.playerView.timingPoint !== "corp_action.main"
    )
      return [];
    if (
      Math.min(
        corpGeneralCredits(input.playerView.own),
        input.playerView.own.credits - setupCredits,
      ) < q.activationCredits
    )
      return [];
    if (!q.projection.complete) return [];
    for (const route of q.projection.routes) {
      const assessment = assessCorpBoardProtectionDelta(
        input,
        q.projection.before,
        route.after,
        q.sourceServerId,
        route.target.exchangedIceInstanceId
          ? "swap_active_layers"
          : "whole_board",
      );
      if (!assessment.known) continue;
      const gain =
        assessment.gain -
        (input.playerView.own.credits - route.corpCreditsAfter) * 250;
      if (gain > value) {
        value = gain;
        receiverId = route.target.iceInstanceId;
      }
    }
    if (value <= 0) return [];
    expense += q.activationCredits;
  }
  const priceCandidate = {
    ...candidate,
    costProfile: { ...candidate.costProfile, creditCost: expense },
  };
  if (
    input.playerView.own.credits < expense ||
    !corpCardRoutePreservesScoreReserve(
      input,
      priceCandidate,
      server.id,
      scoreProjects,
    ).preservesReserve ||
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      input.playerView.own.credits - expense,
      input.playerView.own.clicks,
      q.kind === "local_ice_rez_discount"
        ? { kind: "bound_fixed_rez_profile", paidIceInstanceId: receiverId! }
        : undefined,
    )
  )
    return [];
  return [
    {
      kind: "generic",
      defenseId: installing
        ? `root-preparation:${action.source}:${server.id}`
        : `root-preparation:${action.source}`,
      serverId: server.id,
      ...(installedAccessReceiver ? { installedAccessReceiver } : {}),
      phase: installing ? "install_defense_support" : "rez_response",
      sourceDefinitionIds: [q.sourceDefinitionId],
      actionIds: [action.actionId],
      targetIceInstanceId: action.source,
      urgent: input.playerView.run !== undefined,
      rezWindowVerdict: "productive",
      value,
      evidenceCode: `corp_root_preparation:${q.kind}:conditional_receiver:${receiverId}`,
    } satisfies CorpGenericDefenseSignal,
  ];
}
