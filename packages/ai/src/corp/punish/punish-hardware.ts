import type { CorpPunishRouteQuote, VisibleCard } from "@netgrid/shared";
import {
  rankHardwareTrashOptionsByLoss,
  visibleHardwareTrashCollateral,
} from "../defense/hardware-trash-collateral";

/** Only public targets offered by the Engine participate. Use the same
 * marginal loss for the preview and the newly opened target window. */
export function rankPunishHardware(
  rig: readonly VisibleCard[],
  eligible: readonly string[],
  count: number,
) {
  const targets = new Set(eligible);
  const options = rig.flatMap((card) =>
    targets.has(card.instanceId) &&
    card.known &&
    card.type === "hardware" &&
    card.controller === "runner" &&
    card.owner === "runner"
      ? [{ card, optionId: `target_${card.instanceId}` }]
      : [],
  );
  if (options.length !== eligible.length || options.length < count) return;
  return rankHardwareTrashOptionsByLoss(
    options,
    rig,
    count,
    (card) => 20 + (card.installCost ?? 0),
  );
}

export function projectedHardwareLoss(
  route: CorpPunishRouteQuote,
  rig: readonly VisibleCard[],
) {
  const loss = new Map<string, VisibleCard>();
  for (const step of route.steps) {
    const hardware = step.hardwareTrashProjection;
    if (!hardware) continue;
    const ranked = rankPunishHardware(
      rig,
      hardware.eligibleTargetInstanceIds,
      hardware.selectedX,
    );
    if (!ranked) return;
    for (const { card } of ranked) {
      loss.set(card.instanceId, card);
      for (const extra of visibleHardwareTrashCollateral(card, rig))
        loss.set(extra.instanceId, extra);
    }
  }
  return {
    hardwareLost: loss.size,
    hardwareInstallCost: [...loss.values()].reduce(
      (sum, card) => sum + (card.installCost ?? 0),
      0,
    ),
  };
}
