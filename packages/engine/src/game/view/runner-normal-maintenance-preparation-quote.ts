import { maintenanceDiscountPreparations } from "./maintenance-discount-preparation";
import {
  runnerMaintenancePayment,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { maxHandSize } from "../../ability-engine/effective-values";
import { runnerDirectDrawProjectionPayload } from "../../ability-engine/runner-draw-projection";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { cloneGameStateForAction } from "../apply-action-state";
import { installationQuotePrivateBoundaryCrossed } from "../action-quote-projection";
import { maintenanceFundingPreparations } from "./maintenance-funding-preparation";
import type { RunnerMaintenanceFundingOption } from "@netgrid/shared";
import {
  executeMaintenanceAction,
  maintenanceRepairActions,
} from "../access/maintenance-access-protection";

/** Project actual installation and actual normal repair; no future action IDs,
 * card identities or invented maintenance prices leave the Engine. */
export function visibleRunnerNormalMaintenancePreparationQuote(
  state: GameState,
  action: LegalAction,
  install: () => GameState,
  quoteRestoredFunction?: (
    before: GameState,
    repair: LegalAction,
    paid: GameState,
  ) => RunnerMaintenanceFundingOption["derez"],
): LegalAction["runnerNormalMaintenancePreparationQuote"] {
  if (
    action.side !== "runner" ||
    state.run ||
    state.pendingChoice ||
    state.timingPoint !== "runner_action.main"
  )
    return;
  const source = state.cardInstances[action.source];
  const implementation =
    source && cardImplementationForDefinitionId(source.definitionId);
  const installReward =
    action.type === "install_card" &&
    source &&
    !!implementation?.normalMaintenanceReward;
  const installFunding =
    action.type === "install_card" &&
    implementation?.restrictedHostedCreditSource?.usableFor.includes(
      "normal_maintenance",
    ) === true;
  const installDiscount =
    action.type === "install_card" &&
    implementation?.modifiers?.some(
      (m) => m.kind === "maintenance_repair_cost",
    ) === true;
  const installing = installReward || installFunding || installDiscount;
  if (!installing && action.type !== "repair_card") return;
  const binding = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    mode: installReward
      ? ("install_reward_source" as const)
      : installFunding
        ? ("install_funding_source" as const)
        : installDiscount
          ? ("install_discount_source" as const)
          : ("normal_repair" as const),
    assumption: "other_optional_rewards_declined" as const,
  };
  if (
    state.normalMaintenanceThisTurn?.turnSerial === state.turnSerial &&
    state.normalMaintenanceThisTurn?.controllers.includes("runner") &&
    !installFunding &&
    !installDiscount
  )
    return { ...binding, complete: true, options: [], fundingOptions: [] };
  if (installing && action.choiceRequirements?.length)
    return {
      ...binding,
      complete: false,
      reason: "installation_response_required",
    };
  const prepared = installing ? install() : state;
  if (
    prepared.pendingChoice ||
    prepared.eventModificationWindow ||
    prepared.run ||
    prepared.winner ||
    (installing &&
      installationQuotePrivateBoundaryCrossed(state, prepared, action.source))
  )
    return {
      ...binding,
      complete: false,
      reason: "installation_response_required",
    };
  const repairs = installing ? maintenanceRepairActions(prepared) : [action];
  const alreadyFunded = new Set(
    installFunding && !installReward
      ? maintenanceRepairActions(state)
          .filter(
            (repair) => runnerMaintenancePayment(repair)?.poolCredits === 0,
          )
          .map((repair) => repair.source)
      : [],
  );
  let interruptedRepair = false;
  const options = repairs.flatMap((repair) => {
    const fundingSourceCredits =
      runnerMaintenancePayment(repair)
        ?.sources.filter((s) => s.sourceCardId === action.source)
        .reduce((sum, s) => sum + s.amount, 0) ?? 0;
    if (
      installFunding &&
      !installReward &&
      (fundingSourceCredits === 0 || alreadyFunded.has(repair.source))
    )
      return [];
    const paid = cloneGameStateForAction(prepared);
    if (!executeMaintenanceAction(paid, structuredClone(repair)))
      throw Error("normal_maintenance_preparation_quote_repair_unbound");
    if (paid.pendingChoice || paid.eventModificationWindow || paid.winner) {
      interruptedRepair = true;
      return [];
    }
    return (paid.pendingNormalMaintenanceRewards?.remaining ?? []).flatMap(
      (reward) => {
        if (installReward && reward.sourceCardId !== action.source) return [];
        const { runnerDrawProjectionSchemaVersion, ...draw } =
          runnerDirectDrawProjectionPayload(paid, [reward.amount]);
        return [
          {
            targetCardId: repair.source,
            rewardSourceCardId: reward.sourceCardId,
            rewardSourceDefinitionId: reward.sourceDefinitionId,
            amount: reward.amount,
            repairCost: {
              clicks: repair.costs.reduce(
                (sum, cost) => sum + (cost.clicks ?? 0),
                0,
              ),
              credits: repair.costs.reduce(
                (sum, cost) => sum + (cost.credits ?? 0),
                0,
              ),
            },
            fundingSourceCredits,
            creditsAfterRepair: paid.runner.credits,
            clicksAfterRepair: paid.runner.clicks,
            handCountAfterPreparation: paid.runner.grip.length,
            handLimitAfterRepair: maxHandSize(paid, "runner"),
            draw: { schemaVersion: runnerDrawProjectionSchemaVersion, ...draw },
          },
        ];
      },
    );
  });
  if (interruptedRepair)
    return { ...binding, complete: false, reason: "repair_response_required" };
  const funding = installFunding
    ? maintenanceFundingPreparations(
        prepared,
        action.source,
        alreadyFunded,
        quoteRestoredFunction,
      )
    : { complete: true as const, options: [] };
  if (!funding.complete)
    return { ...binding, complete: false, reason: funding.reason };
  const discount = installDiscount
    ? maintenanceDiscountPreparations(state, prepared)
    : undefined;
  if (discount && !discount.complete)
    return { ...binding, complete: false, reason: discount.reason };
  return {
    ...binding,
    complete: true,
    options,
    fundingOptions: funding.options,
    ...(discount?.complete ? { discountOptions: discount.options } : {}),
  };
}
