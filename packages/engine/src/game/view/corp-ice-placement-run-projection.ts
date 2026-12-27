import type { GameState, LegalAction } from "@netgrid/shared";
import {
  projectIcePlacementRunQuotes,
  type CorpIceInstallChoicePlacement,
} from "./visible-post-rez-run-quote";

/** Ordinary installations and exact choice options carry the same proof domains. */
export function corpIcePlacementRunProjectionPayload(
  state: GameState,
  action: LegalAction,
  choicePlacement?: CorpIceInstallChoicePlacement,
): LegalAction["payload"] | undefined {
  const projection = projectIcePlacementRunQuotes(
    state,
    action,
    choicePlacement,
  );
  if (!projection) return;
  const { fort, branches } = projection;
  return {
    postInstallRezQuoteDomain: fort.iceOrder
      .filter((id) => id !== fort.cardId)
      .every((id) => state.cardInstances[id]?.rezzed === true)
      ? "single_source_rez"
      : "joint_rez_composition",
    postInstallFortRunQuoteJson: JSON.stringify(fort),
    postInstallSourceRezBranchesQuoteJson: JSON.stringify(branches),
  };
}
