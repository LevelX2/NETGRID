import type { RunnerRunTargetKind } from "../run-analysis/runner-run-target-types";
import { isRemoteServerId, type LegalAction } from "@netgrid/shared";

export function targetKindForServerId(
  serverId: string,
): RunnerRunTargetKind | undefined {
  if (serverId === "hq") return "hq";
  if (serverId === "rd") return "rd";
  if (serverId === "archives") return "archives";
  if (isRemoteServerId(serverId)) return "remote";
  return undefined;
}

function actionServerId(action: LegalAction): string | undefined {
  const value = action.payload?.serverId;
  return typeof value === "string" ? value : undefined;
}

function isBankPayoutAction(action: LegalAction): boolean {
  return (
    (action.type === "trigger_ability" ||
      action.type === "activated_card_ability") &&
    action.payload?.cardImplementationTakesHostedCredits === true
  );
}

export function conditionalCorpTaxSetupValue(targetKind: RunnerRunTargetKind) {
  return targetKind === "remote" ? 45 : 24;
}
