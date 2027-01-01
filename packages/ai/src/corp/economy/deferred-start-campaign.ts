import { settleCorpCreditGainDebt } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import type { campaignIceProtection } from "../defense/corp-server-protection-reserve";
import { corpRemoteContestabilityAssessment } from "../defense/corp-remote-contestability";
import { visibleRunnerExposureCreditValue } from "../../runtime/visible-runner-action-economy";

/** Current visible next-turn route only. A paid trash is not Corp income,
 * and no hidden resource, future breaker, or Runner preference is inferred. */
export function campaignTrashEffort(
  input: AiDecisionInput,
  serverId: string,
  trashCredits: number,
  iceProtection?: ReturnType<typeof campaignIceProtection>,
) {
  const server = input.playerView.servers.find((s) => s.id === serverId);
  const assessment =
    server?.ice.length &&
    server.ice.every((ice) => ice.rezzed && !ice.maintenance)
      ? corpRemoteContestabilityAssessment(input, serverId)
      : undefined;
  const protectedNow = assessment?.contestable === false;
  const availableClicks = input.playerView.runnerNextTurnBasicClicks;
  const creditClicks = input.playerView.runnerNextTurnCreditClicks;
  // Evaluate deliberately leaving all ICE unrezzed as an exposed investment
  // on its own merits. Never spend the same reserve twice or credit a stop
  // for an incomplete quote or an affordable visible breaker.
  const exposed =
    (iceProtection?.status === "shortfall" ||
      iceProtection?.status === "contestable") &&
    iceProtection.available >= iceProtection.reserved &&
    server?.ice.every((ice) => !ice.rezzed && !ice.maintenance);
  const emptyPath =
    serverId === "new_remote" || server?.ice.length === 0 || exposed;
  const breakCredits = emptyPath ? 0 : assessment?.visibleBreakCost;
  const visibleCash = input.playerView.opponent.credits;
  let fundingClicks: number | null = null;
  if (
    breakCredits !== undefined &&
    creditClicks !== undefined &&
    availableClicks !== undefined &&
    availableClicks > 0
  ) {
    // Use only general visible cash here, not restricted run-credit pools.
    // A nonempty path is a conditional all-general-credit payment estimate.
    for (let clicks = 0; clicks <= creditClicks; clicks++) {
      if (
        visibleCash + visibleRunnerExposureCreditValue(input, clicks) >=
        trashCredits + breakCredits
      ) {
        fundingClicks = clicks;
        break;
      }
    }
  }
  const visibleTrashBudget =
    visibleCash + visibleRunnerExposureCreditValue(input, creditClicks ?? 0);
  const effort = fundingClicks === null ? null : fundingClicks + 1;
  const route =
    iceProtection?.status === "funded"
      ? ("funded_ice" as const)
      : protectedNow
        ? ("visible_protected" as const)
        : breakCredits === undefined ||
            creditClicks === undefined ||
            availableClicks === undefined ||
            availableClicks < 1
          ? ("unknown" as const)
          : !emptyPath
            ? ("unknown" as const)
            : effort === null
              ? ("not_visible_payable" as const)
              : effort >= availableClicks
                ? ("full_turn_paid_trash" as const)
                : ("readily_paid_trash" as const);
  return {
    route,
    ...(iceProtection ? { iceProtection } : {}),
    trashCredits,
    visibleCash,
    visibleTrashBudget,
    availableClicks,
    breakCredits,
    fundingClicks,
    totalClicks: effort,
    paymentIfTrashed: trashCredits,
    paymentIfRetained: 0 as const,
  };
}

/** A bounded option, not an income quote or a reservation for the next rez. */
export function deferredStartCampaign(params: {
  input: AiDecisionInput;
  serverId: string;
  pool: number;
  payout: number;
  installCredits: number;
  futureRezCredits: number;
  currentRezCredits: number;
  setupClicks: number;
  trashCredits: number;
  futureRezFundingGap: number;
  fundingDelayTurns: number;
  iceProtection?: ReturnType<typeof campaignIceProtection>;
  requiredLiquidReserve: number;
}) {
  const {
    input,
    pool,
    payout,
    installCredits,
    futureRezCredits,
    currentRezCredits,
    setupClicks,
    trashCredits,
    futureRezFundingGap,
    fundingDelayTurns,
  } = params;
  if (
    ![
      pool,
      payout,
      installCredits,
      futureRezCredits,
      currentRezCredits,
      setupClicks,
      trashCredits,
      futureRezFundingGap,
      fundingDelayTurns,
      params.requiredLiquidReserve,
    ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    pool <= 0 ||
    payout <= 0
  )
    return;
  const trashEffort = campaignTrashEffort(
    input,
    params.serverId,
    trashCredits,
    params.iceProtection,
  );
  const totalSetup =
    installCredits + futureRezCredits + currentRezCredits + setupClicks;
  const debt = input.playerView.own.corpCreditGainDebt ?? 0;
  const maxPayouts = Math.min(
    Math.ceil(pool / payout),
    Math.max(0, input.playerView.own.stackOrRdCount - fundingDelayTurns),
  );
  // Find the shortest positive conditional investment rather than extending
  // every campaign to a common horizon. RD is only an upper bound.
  for (let turns = 1; turns <= maxPayouts; turns++) {
    const conditionalCredits = settleCorpCreditGainDebt(
      Math.min(pool, turns * payout),
      debt,
    ).poolGain;
    if (conditionalCredits <= totalSetup) continue;
    return {
      futureRezCredits,
      futureRezFundingGap,
      fundingDelayTurns,
      conditionalCredits,
      conditionalNetCredits: conditionalCredits - totalSetup,
      netBeforePayback:
        settleCorpCreditGainDebt(Math.min(pool, (turns - 1) * payout), debt)
          .poolGain - totalSetup,
      requiredPayouts: turns,
      maximumPayouts: maxPayouts,
      trashCredits,
      visibleTrashBudget: trashEffort.visibleTrashBudget,
      trashEffort,
      requiredLiquidReserve: params.requiredLiquidReserve,
      ifTrashedBeforeRezNet: -installCredits - setupClicks,
      ifTrashedAfterRezNet: -totalSetup,
      conditionalMaximumNetCredits:
        settleCorpCreditGainDebt(Math.min(pool, maxPayouts * payout), debt)
          .poolGain - totalSetup,
      // Neither access nor a future lack of access is guaranteed. Paid trash
      // before payout yields zero, and no printed trash price is Corp income.
      ifIgnoredCredits: conditionalCredits,
      ifAccessedAndRetainedCredits: conditionalCredits,
      ifTrashedBeforePayoutCredits: 0 as const,
    };
  }
}

// Ordinary Economy proposal and paid reaction windows only. The free
// comparison gets the quote, including the actual route, without a vote.
export function ordinaryCampaignProtection(
  effort: ReturnType<typeof campaignTrashEffort>,
) {
  switch (effort.route) {
    case "visible_protected":
    case "funded_ice":
      return effort.route;
    case "not_visible_payable":
    case "full_turn_paid_trash":
      return "visible_trash_deterrence";
    case "unknown":
    case "readily_paid_trash":
      return undefined;
  }
}

// The initial reserve and the projected defense can cover the same ICE.
// Check both bounds on the selected ending, never add them together.
export function inactiveCampaignTerms(
  campaign: NonNullable<ReturnType<typeof deferredStartCampaign>>,
  end: { cash: number; free: number },
) {
  return {
    initialGap: campaign.futureRezFundingGap,
    fundingGapAfterReserve: Math.max(
      0,
      campaign.futureRezCredits + campaign.requiredLiquidReserve - end.cash,
    ),
    fundingGapAfterDefense: Math.max(0, campaign.futureRezCredits - end.free),
    lossBeforeRez: campaign.ifTrashedBeforeRezNet,
    payouts: campaign.requiredPayouts,
    netBeforePayback: campaign.netBeforePayback,
  };
}
