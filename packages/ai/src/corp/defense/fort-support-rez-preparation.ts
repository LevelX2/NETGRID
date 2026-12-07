import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentRootRezPreparationFacts } from "../../actions/root-rez-preparation-facts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import { corpRedirectServerExposure } from "./server-exposure";
import { corpRepeatableActionIncomeProfile } from "../economy/repeatable-income-profile";
import { corpHandArchiveCurrentNeed } from "../hand-management/hand-archive-owner";
import { corpPreferredRezDiscountSubtype } from "./rez-subtype";

/** Defense prepares a conditional receiver, not an imaginary future run/action. */
export function corpFortSupportRezPreparationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal[] {
  return input.legalActions.flatMap((action) => {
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
    return assessCorpFortSupportPreparation(
      input,
      action,
      candidate,
      facts,
      scoreProjects,
      allocation,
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
  const installing = q.stage === "prepare_source_install";
  const setupCredits = q.sourceRezCredits + (q.sourceInstallCost?.credits ?? 0);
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
    const need =
      server.id === "rd"
        ? input.playerView.own.stackOrRdCount > 0
        : server.id === "hq"
          ? input.playerView.own.gripOrHq.some((c) => c.type === "agenda")
          : server.root.some((c) => c.known && c.type === "agenda");
    if (!need || q.creditCost === 0) return [];
    const expiring = run
      ? (run.badPublicityCredits ?? 0) +
        (run.runnerRunTemporaryCredits?.remaining ?? 0)
      : (input.playerView.runnerNextRunBadPublicityCredits ?? 0);
    const usefulPrice = Math.max(0, q.creditCost - expiring);
    if (usefulPrice === 0) return [];
    // Conditional access deterrence, not a promise of future tags or a win.
    value = 110 + Math.min(60, usefulPrice * 20 + q.tags * 5) - expense * 5;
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
        input.playerView.own.credits -
          (input.playerView.own.installRezOnlyCredits ?? 0),
        input.playerView.own.credits - setupCredits,
      ) < q.activationCredits
    )
      return [];
    const exposure = corpRedirectServerExposure(input, server.id, allocation);
    for (const donor of q.donors) {
      const origin = input.playerView.servers.find(
          (s) => s.id === donor.serverId,
        )!,
        ice = origin.ice[donor.icePosition]!;
      if (ice.maintenance) continue;
      const protection =
        exposure -
        corpRedirectServerExposure(input, server.id, allocation, [
          ...server.ice,
          ice,
        ]);
      const donorExposure = corpRedirectServerExposure(
        input,
        origin.id,
        allocation,
        origin.ice.filter((c) => c.instanceId !== ice.instanceId),
      );
      const gain =
        Math.min(protection, exposure - Math.max(0, donorExposure)) -
        q.activationCredits * 250;
      if (gain > value) {
        value = gain;
        receiverId = ice.instanceId;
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
      defenseId: `root-preparation:${action.source}`,
      serverId: server.id,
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
