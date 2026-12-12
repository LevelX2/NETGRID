import {
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
  type LegalAction,
} from "@netgrid/shared";
import { isNonNegativeSafeInteger } from "./values";

import type {
  ChoiceContext,
  ChoiceOption,
  OptionMetadata,
} from "./choice-context";

export function sanitizeRunnerDrawOption(
  {
    choice,
    playerViewSide,
    playerViewStateVersion,
    ownRig,
  }: Pick<
    ChoiceContext,
    "choice" | "playerViewSide" | "playerViewStateVersion" | "ownRig"
  >,
  option: ChoiceOption,
  metadata: OptionMetadata,
  sanitizeLegalAction: (action: LegalAction) => LegalAction,
) {
  const normalDraw =
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    (choice.source === "maintenance.normal_completion_draw" ||
      choice.source === "damage.first_suffered_draw") &&
    option.id === "draw";
  let runnerDrawProjection: typeof option.runnerDrawProjection;
  if (normalDraw) {
    const q = option.runnerDrawProjection;
    if (
      choice.stateVersion !== playerViewStateVersion ||
      !q ||
      q.schemaVersion !== RUNNER_DRAW_PROJECTION_SCHEMA_VERSION ||
      ![
        q.projectedGrossDrawCount,
        q.projectedPostDrawDispositionCount,
        q.projectedNetHandDelta,
        q.visibleDrawTaxSourceCount,
      ].every(isNonNegativeSafeInteger) ||
      q.projectedGrossDrawCount - q.projectedPostDrawDispositionCount !==
        q.projectedNetHandDelta ||
      !isNonNegativeSafeInteger(option.metadata?.amount) ||
      option.metadata!.amount! <= 0 ||
      !ownRig.some(
        (c) =>
          c.known &&
          c.instanceId === choice.sourceCardInstanceId &&
          c.definitionId === choice.sourceCardDefinitionId,
      )
    )
      throw Error("invalid_normal_maintenance_draw_quote");
    runnerDrawProjection = {
      schemaVersion: q.schemaVersion,
      projectedGrossDrawCount: q.projectedGrossDrawCount,
      projectedPostDrawDispositionCount: q.projectedPostDrawDispositionCount,
      projectedNetHandDelta: q.projectedNetHandDelta,
      visibleDrawTaxSourceCount: q.visibleDrawTaxSourceCount,
    };
    metadata = { ...metadata, amount: option.metadata!.amount! };
  }
  let runnerInstallAction: LegalAction | undefined;
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    choice.source === "runner.draw_then_optional_grip_install"
  ) {
    const q = option.runnerInstallAction;
    if (
      !q ||
      choice.stateVersion !== playerViewStateVersion ||
      q.expiresAtStateVersion !== playerViewStateVersion ||
      q.side !== "runner" ||
      q.type !== "install_card" ||
      !option.card?.known ||
      option.card.instanceId !== option.value ||
      q.payload?.cardId !== option.value ||
      !["program", "hardware"].includes(option.card.type ?? "") ||
      q.costs.some((cost) => (cost.clicks ?? 0) !== 0)
    )
      throw Error("invalid_runner_optional_grip_install_quote");
    runnerInstallAction = sanitizeLegalAction(q);
  }
  return { metadata, runnerDrawProjection, runnerInstallAction };
}
