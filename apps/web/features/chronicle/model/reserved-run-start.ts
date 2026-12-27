import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { publicCardTitle, requirePublicCardTitle } from "../../cards/public-card-presentation";
import type { cardRunOpening } from "./card-run-opening";
import { chronicleServerLabel } from "./chronicle-public-location";
import { chronicleResourceSacrificeRemoteRun } from "./resource-sacrifice-remote-run";
import type { ChronicleContext, ChronicleTranslate } from "./types";
import { germanChronicleTranslate } from "./german-chronicle";

/** Kept separate even if an access or a second grant shares this event. */
export function runEndBonusOffer(
  event: PublicGameEvent,
  cards: ChronicleContext["cardPresentationsById"],
  t: ChronicleTranslate = germanChronicleTranslate,
) {
  const cardDefinitionId = event.publicPayload.runEndBonusRunOfferDefinitionId;
  if (cardDefinitionId === undefined) return;
  const cardTitle = requirePublicCardTitle(cardDefinitionId, cards);
  return {
    id: `${event.eventId}:bonus-offer`,
    category: "run" as const, importance: "normal" as const, visibility: "public" as const,
    title: t("details.bonusRunOffered", { source: cardTitle }),
    cardTitle, cardDefinitionId, chips: [], cardDetailLines: [], groupLabel: t("category.run"),
  };
}

export function additionalRunActionReceipt(
  p: PublicGameEvent["publicPayload"],
  { cardPresentationsById, translate: t }: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
) {
  const sequence = p.fortSequenceStart;
  if (sequence) {
    if (sequence.first)
      return { text: t("details.fortSequenceOpening", { count: sequence.remaining + 1 }) };
    const source = requirePublicCardTitle(sequence.sourceDefinitionId, cardPresentationsById);
    return {
      text: t("details.fortSequenceFollowup", { source }),
      publicTitleSource: { cardDefinitionId: sequence.sourceDefinitionId, title: source },
    };
  }
  const bonus = p.optionalBonusRunSourceDefinitionId;
  const mandatory = p.mandatoryRunOnlyAction === true;
  const id = bonus ?? (mandatory ? p.mandatoryRunSourceDefinitionId : p.sourceDefinitionId);
  const source = publicCardTitle(cardDefinitionIdValue(id), cardPresentationsById);
  if (!source) throw Error("chronicle_run_action_source_missing");
  if (bonus !== undefined)
    return {
      text: t("details.bonusRunReceipt", { source }),
      publicTitleSource: { cardDefinitionId: bonus, title: source },
    };
  if (mandatory) return { text: t("details.mandatoryRunOnlyReceipt", { source }) };
  const limit = p.runSpendingCap;
  if (typeof limit !== "number" || !Number.isSafeInteger(limit) || limit < 0)
    throw Error("chronicle_run_action_limit_missing");
  return { text: t("details.limitedRunOnlyReceipt", { source, limit }) };
}

/** The grant is spent on the declared fort. A die can change the attacked
 * fort afterwards. Present the grant before any roll or immediate result. */
export function reservedRunActionReceipt(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
  opening: NonNullable<ReturnType<typeof cardRunOpening>>,
) {
  const ownTitle = (text: string) => ({ text, replacesTitle: true });
  const p = event.publicPayload;
  const t = context.translate;
  const declared = opening.redirectedFrom ?? p.serverId;
  const name = (id: unknown) => {
    const title = publicCardTitle(cardDefinitionIdValue(id), context.cardPresentationsById);
    if (!title) throw Error("chronicle_reserved_run_card_unbound");
    return title;
  };
  const target = (id: unknown) => {
    if (typeof id !== "string" || id !== declared)
      throw Error("chronicle_reserved_run_declaration_unbound");
    return chronicleServerLabel(id, t);
  };
  const grouped = !opening.redirectedFrom && declared != null && declared === context.runGroupServerId;
  if (p.distinctFortRunProgrammeStage === "run_started") {
    const ordinal = p.distinctFortRunOrdinal;
    const remaining = p.distinctFortRunRemaining;
    if (typeof ordinal !== "number" || typeof remaining !== "number")
      throw Error("chronicle_reserved_run_count_unbound");
    return ownTitle(t(opening.redirectedFrom ? "details.runnerProgrammeDeclared" :
      grouped ? "details.groupedRunnerProgrammeRun" : "details.runnerProgrammeRun", {
      title: name(p.runnerConnectionProgrammeDefinitionId),
      ordinal, remaining, server: target(p.distinctFortRunServerId),
    }));
  }
  if (p.storedAccessTrashStage === "run_started")
    return ownTitle(t(grouped ? "details.groupedStoredAccessTrashRun" : "details.storedAccessTrashRun", {
      title: name(p.storedAccessTrashSourceDefinitionId), server: target(p.storedAccessTrashServerId),
    }));
  if (opening.restriction)
    return ownTitle(t(grouped ? "details.groupedHardwareTrashRunStarted" : "details.hardwareTrashRunStarted", {
      source: name(opening.restriction.sourceDefinitionId), server: target(opening.restriction.serverId),
    }));
  const sacrifice = p.resourceSacrificeRemoteRun;
  if (sacrifice && sacrifice.stage !== "banked") {
    target(sacrifice.serverId);
    return ownTitle(chronicleResourceSacrificeRemoteRun(p, context).join(" "));
  }
  const marker = p.strengthMarkerCentralRun;
  if (marker && marker.stage !== "banked") {
    const source = name(marker.sourceDefinitionId);
    const server = target(marker.serverId);
    if (marker.stage === "spent")
      return ownTitle(t(grouped ? "details.groupedStrengthMarkerCentralRunSpent" : "details.strengthMarkerCentralRunSpent",
        { source, server }));
    // The marker names the breaker. The ordinary declaration supplies the fort.
    return { text: t("details.strengthMarkerCentralRun", {
      source, breaker: name(marker.breakerDefinitionId),
    }) };
  }
  throw Error("chronicle_reserved_run_grant_missing");
}
