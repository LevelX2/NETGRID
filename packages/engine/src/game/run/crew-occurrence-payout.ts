import type { GameState, LegalAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { credits } from "../state/economy-mutation";

type Kind = "ap_encounter" | "ambush_access";
type Rule = NonNullable<NonNullable<GameState["run"]>["crewOccurrencePayout"]>;

export function qualifyingRunCrewCount(
  state: GameState,
  subtypes: Rule["eligibleResourceSubtypes"],
): number {
  return state.runner.rig.resources.filter((id) => {
    const card = state.cardInstances[id];
    if (
      !card?.faceup ||
      card.controller !== "runner" ||
      card.zone.side !== "runner" ||
      card.zone.zone !== "rig"
    )
      return false;
    const definition = CARD_DEFINITIONS_BY_ID[card.definitionId];
    return (
      definition?.type === "resource" &&
      definition.subtypes?.includes("cyberpunk") &&
      subtypes.some((subtype) => definition.subtypes?.includes(subtype))
    );
  }).length;
}

/** Each call represents a real new encounter/access, not an offer or a resumed window. */
export function grantRunCrewOccurrencePayout(
  state: GameState,
  kind: Kind,
  action?: LegalAction,
): void {
  const run = state.run;
  const grant = run?.crewOccurrencePayout;
  if (!run || !grant) return;
  if (
    !Number.isSafeInteger(grant.creditsPerResource) ||
    grant.creditsPerResource <= 0 ||
    !Number.isSafeInteger(grant.gainCount) ||
    grant.gainCount < 0 ||
    grant.eligibleResourceSubtypes.length === 0
  )
    throw Error("run_crew_payout_contract_invalid");
  const count = qualifyingRunCrewCount(state, grant.eligibleResourceSubtypes);
  if (!count) return;
  const amount = count * grant.creditsPerResource;
  const gainOrdinal = ++grant.gainCount;
  const reason =
    kind === "ap_encounter"
      ? "run_crew_ap_encounter"
      : "run_crew_ambush_access";
  const gain = credits(state, "runner", amount, {
    kind: "card_effect",
    sourceDefinitionId: grant.sourceDefinitionId,
    gainOrdinal,
    reason,
  });
  const sourceTitle = CARD_DEFINITIONS_BY_ID[grant.sourceDefinitionId]?.title;
  if (action)
    (action.resolvedEffects ??= []).push({
      kind: "gain_credits",
      visibility: "public",
      effectId: `run-crew-payout:${run.runId}:${gainOrdinal}`,
      side: "runner",
      amount: gain.creditedAmount,
      sourceDefinitionId: grant.sourceDefinitionId,
      ...(sourceTitle ? { sourceTitle } : {}),
      crewResourceCount: count,
      reason,
    });
}
