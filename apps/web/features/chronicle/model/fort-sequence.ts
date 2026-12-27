import type { PublicGameEvent } from "@netgrid/shared";
import { requirePublicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import { germanChronicleTranslate } from "./german-chronicle";
import type { ChronicleContext, ChronicleTranslate } from "./types";

/** The attempt is public even if an access or a Corp response ends the run.
 * A missing fort instead has its own action with no run to complete. */
export function fortSequenceOutcome(
  event: PublicGameEvent,
  cards: ChronicleContext["cardPresentationsById"],
  t: ChronicleTranslate = germanChronicleTranslate,
  groupServerId?: string | null,
) {
  const end = event.publicPayload.fortSequenceResult;
  if (!end || end.stage === "unavailable") return;
  const source = requirePublicCardTitle(end.sourceDefinitionId, cards);
  const fort = chronicleServerLabel(end.attackedServerId, t);
  const redirected = end.attemptedServerId !== end.attackedServerId;
  const lines: string[] = [];
  if (redirected)
    lines.push(t(end.runSuccessful ? "details.fortSequenceRedirected" : "details.fortSequenceRedirectFailed", {
      attempt: chronicleServerLabel(end.attemptedServerId, t),
    }));
  else if (end.stage !== "scored")
    lines.push(t(end.runSuccessful ? "details.fortSequenceSuccess" : "details.fortSequenceMissed"));
  if (end.stage === "pending") {
    if (end.anyUnsuccessful && end.runSuccessful && !redirected)
      lines.push(t("details.fortSequenceEarlierMiss"));
    if (event.publicPayload.gameEndReason) lines.push(t("details.fortSequenceGameOver"));
    else {
      // A redirect does not consume the queued attempt at the new fort.
      lines.push(t(end.nextServerId === end.attackedServerId
        ? "details.fortSequenceSameNext" : "details.fortSequenceNext",
        { next: chronicleServerLabel(end.nextServerId, t), remaining: end.remaining }));
    }
  } else if (end.stage === "failed") {
    if (end.runSuccessful && !redirected) lines.push(t("details.fortSequenceEarlierMiss"));
    lines.push(t(event.publicPayload.gameEndReason
      ? "details.fortSequenceFinalDebt" : "details.fortSequenceDebt"));
  } else lines.push(t("details.fortSequenceScored", { amount: end.agendaPoints }));
  return {
    id: `${event.eventId}:fort-sequence-result`,
    category: "run" as const, importance: "normal" as const, visibility: "public" as const,
    title: t(end.attackedServerId === groupServerId
      ? "details.fortSequenceOutcome" : "details.fortSequenceOutcomeAt",
      { source, fort, outcome: lines.join(" ") }),
    cardTitle: source, cardDefinitionId: end.sourceDefinitionId,
    chips: [], cardDetailLines: [], groupLabel: t("category.run"),
  };
}
