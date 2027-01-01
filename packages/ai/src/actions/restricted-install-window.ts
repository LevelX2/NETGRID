import type { LegalAction } from "@netgrid/shared";

/** Engine-issued pass in the restricted installation interleave, not a run-rez decline. */
export function isRestrictedInstallWindowPass(action: LegalAction): boolean {
  const payload = action.payload;
  return (
    action.type === "trigger_ability" &&
    action.source === "game_rule" &&
    action.timingPoint === "corp_action.main" &&
    payload?.actionEconomyAbility === "pass_restricted_install_window" &&
    payload.restrictedActionGrantActionType === "install_card" &&
    payload.restrictedActionGrantCostProfile === "extra_click" &&
    typeof payload.restrictedActionGrantRemainingActions === "number" &&
    Number.isSafeInteger(payload.restrictedActionGrantRemainingActions) &&
    payload.restrictedActionGrantRemainingActions > 0 &&
    action.costs.length === 0 &&
    action.targetRequirements.length === 0 &&
    (action.choiceRequirements?.length ?? 0) === 0
  );
}
