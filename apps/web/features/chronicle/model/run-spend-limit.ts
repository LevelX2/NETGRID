import type { CardDefinitionId, PublicEventPayload, PublicGameEvent } from "@netgrid/shared";
import { requirePublicCardTitle } from "../../cards/public-card-presentation";
import { germanChronicleTranslate } from "./german-chronicle";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleDetail } from "./detail-types";
import type { EventDetailContext } from "./event-detail-context";
import type { ChronicleContext, ChronicleTranslate } from "./types";

type Source = NonNullable<PublicEventPayload["runSpendLimitOffer"]>["sources"][number];

function label(
  sources: readonly Source[],
  serverId: string,
  grouped: boolean,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  if (!sources.length) throw Error("chronicle_spend_limit_sources_missing");
  const source = sources.map(({ sourceDefinitionId, sourceRootPosition }) => {
    const card = name(sourceDefinitionId);
    if (!card) throw Error("chronicle_spend_limit_source_missing");
    return t("details.namedRootSlot", { card, position: sourceRootPosition + 1 });
  }).join(", ");
  return grouped ? source : t("details.spendLimitAt", { source, fort: chronicleServerLabel(serverId, t) });
}

// Automatic requests and offers can share another card's action. Neither
// replaces the action. Its result remains when a later choice is shown.
export function spendLimitWindow(
  p: PublicEventPayload,
  named: (id: string) => boolean,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  const request = p.runSpendLimitRequest;
  if (request?.kind === "automatic")
    return t("details.spendLimitRequired", {
      source: label([request], request.serverId, named(request.serverId), name, t),
    });
  const offer = p.runSpendLimitOffer;
  if (offer)
    return t("details.spendLimitOffered", {
      source: label(offer.sources, offer.serverId, named(offer.serverId), name, t),
    });
}

export function spendLimitDecision(facts: EventDetailContext): ChronicleDetail | undefined {
  const { p, name, t, say, context } = facts;
  const request = p.runSpendLimitRequest;
  const action = p.runSpendLimitDeclaration ?? (request?.kind !== "automatic" ? request : undefined);
  if (!action) return;
  const { serverId, sourceDefinitionId } = action;
  const source = label([action], serverId, context.runGroupServerId === serverId, name, t);
  const title = "amount" in action
    ? say("spendLimitDeclared", { source, amount: action.amount }, undefined, "run")
    : action.kind === "rez"
      ? say("spendLimitRezzed", { source, amount: action.rezCost }, undefined, "run")
      : say("spendLimitEnforced", { source }, undefined, "run");
  return {
    ...title,
    replaceCardContext: true,
    cardDefinitionId: sourceDefinitionId, cardTitle: name(sourceDefinitionId)!,
    groupLabel: t("group.run", { server: chronicleServerLabel(serverId, t) }),
    chips: [],
  };
}

// A pass with no public option must not identify a face-down upgrade.
export function runStartWindowPass(facts: EventDetailContext): ChronicleDetail | undefined {
  const closed = facts.p.runStartWindowPassed;
  if (!closed) return;
  const fort = chronicleServerLabel(closed.serverId, facts.t);
  return {
    ...facts.say(closed.serverId === facts.context.runGroupServerId
      ? "groupedRunStartWindowPassed" : "runStartWindowPassed", { fort }, undefined, "run"),
    groupLabel: facts.t("group.run", { server: fort }),
    replaceCardContext: true, chips: [],
  };
}

// The final fort belongs to the run. The upgrade may have been trashed or
// left behind on a different fort, so no current position can represent it.
export function runSpendLimitSettlement(
  event: PublicGameEvent,
  cards: ChronicleContext["cardPresentationsById"],
  t: ChronicleTranslate = germanChronicleTranslate,
  groupServerId?: string | null,
) {
  const settlement = event.publicPayload.runSpendLimitSettlement;
  if (!settlement) return;
  const { sourceDefinitionId, serverId, announced, spent, shortfall, lostCredits: lost } = settlement;
  const cardTitle = requirePublicCardTitle(sourceDefinitionId, cards);
  const source = serverId === groupServerId ? cardTitle
    : t("details.spendLimitAtRunEnd", { source: cardTitle, fort: chronicleServerLabel(serverId, t) });
  const outcome = shortfall === 0 ? t("details.spendLimitNoLoss")
    : lost === 0 ? t("details.spendLimitExhausted", { shortfall })
    : lost < shortfall ? t("details.spendLimitPartialLoss", { shortfall, lost })
    : t("details.spendLimitLoss", { lost });
  return {
    id: `${event.eventId}:run-spend-limit`,
    category: "run" as const, importance: "normal" as const, visibility: "public" as const,
    title: t("details.spendLimitSummary", { source, announced, spent, outcome }),
    cardTitle, cardDefinitionId: sourceDefinitionId,
    chips: [], cardDetailLines: [], groupLabel: t("category.run"),
  };
}
