import type { AiPlayerView } from "@netgrid/shared";
import type { RunActionProjection } from "../run-analysis/runner-run-target-types";

/** Value an observed trigger opportunity, not credits available to fund this run. */
export function visibleRunCrewPayoutEstimate(
  view: AiPlayerView,
  projection: Pick<
    RunActionProjection,
    "targetServerId" | "crewOccurrenceCredits" | "bypassFirstIce"
  >,
  bypassedFirstIce = projection.bypassFirstIce,
): number {
  const amount = projection.crewOccurrenceCredits;
  if (!amount || !Number.isSafeInteger(amount) || amount <= 0) return 0;
  const server = view.servers.find(
    (candidate) => candidate.id === projection.targetServerId,
  );
  const outer = server?.ice.at(-1);
  const openingAp =
    !bypassedFirstIce &&
    outer?.known === true &&
    outer.rezzed === true &&
    outer.subtypes?.some((subtype) => subtype.toLowerCase() === "ap");
  const shownAmbush = server?.root.some(
    (card) =>
      card.known &&
      card.subtypes?.some((subtype) => subtype.toLowerCase() === "ambush"),
  );
  return openingAp || shownAmbush ? amount : 0;
}
