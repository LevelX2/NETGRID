import { isRemoteServerId, type PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import type {
  ChronicleItem,
  ChronicleTranslate,
  ChronicleViewer,
} from "./types";
import { chronicleServerLabel } from "./chronicle-public-location";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";

export function withdrawalQuestion(
  event: PublicGameEvent,
  translate: ChronicleTranslate,
  cards?: PublicCardPresentationsById,
) {
  const opened = event.publicPayload.hostedCreditWithdrawal?.opened;
  if (!opened) return;
  const source = publicCardTitle(opened.sourceDefinitionId, cards);
  if (!source) throw Error("chronicle_withdrawal_source_missing");
  return {
    cardDefinitionId: opened.sourceDefinitionId, cardTitle: source,
    title: translate("details.hostedWithdrawalOpened", {
      source, maximum: opened.maximum, stored: opened.storedCredits,
    }),
  };
}

function scoredAgendaDrawQuestion(
  event: PublicGameEvent,
  translate: ChronicleTranslate,
  cards?: PublicCardPresentationsById,
) {
  const opened = event.publicPayload.scoredAgendaStartDrawOpened;
  if (!opened) return;
  const source = publicCardTitle(opened.sourceDefinitionId, cards);
  if (!source) throw Error("chronicle_scored_agenda_draw_source_missing");
  return {
    cardDefinitionId: opened.sourceDefinitionId, cardTitle: source,
    title: "amount" in opened
      ? translate("details.extraDrawOpened", { source, amount: opened.amount })
      : translate("details.baseDrawSkipOpened", { source, count: opened.franchiseCounters }),
  };
}

export function corpTurnStartQuestion(
  event: PublicGameEvent,
  translate: ChronicleTranslate,
  cards?: PublicCardPresentationsById,
): ChronicleItem | undefined {
  const draw = scoredAgendaDrawQuestion(event, translate, cards);
  const question = draw ?? (event.publicPayload.nextTurnSide === "corp" ? withdrawalQuestion(event, translate, cards) : undefined);
  if (!question) return;
  return {
    ...question,
    id: `${event.eventId}:${draw ? "start-draw" : "withdrawal"}-opened`,
    actor: "corp", turnStartSide: "corp",
    category: "card", importance: "normal", visibility: "public",
    chips: [question.cardTitle], cardDetailLines: [], groupLabel: translate("group.card"),
  };
}

/** A new turn's choice can open within the previous turn's end or discard event. */
export function turnStartOrderChronicleItem(
  event: PublicGameEvent,
  viewer: ChronicleViewer,
  translate: ChronicleTranslate,
  presentations?: PublicCardPresentationsById,
): ChronicleItem | undefined {
  const payload = event.publicPayload;
  const corp = payload.corpStartOrderSourceDefinitionIds !== undefined;
  const runner = payload.runnerStartOrderOpened === true;
  if (!corp && !runner) return undefined;
  if (corp && runner) throw Error("chronicle_turn_start_order_side_ambiguous");
  const actor = corp ? "corp" : "runner";
  const opened = payload.turnStartOrderOpened;
  if (
    !opened ||
    opened.side !== actor ||
    opened.stateVersion !== event.stateVersionAfter
  )
    throw Error("chronicle_turn_start_order_context_missing");
  let sources: string[];
  if (corp) {
    const ids = cardDefinitionIdsFromCsv(
      payload.corpStartOrderSourceDefinitionIds,
    );
    const locations =
      typeof payload.corpStartOrderSourceLocations === "string"
        ? payload.corpStartOrderSourceLocations.split(",")
        : undefined;
    if (!locations || ids.length < 2 || locations.length !== ids.length)
      throw Error("chronicle_corp_start_order_binding_missing");
    sources = ids.map((id, index) => {
      const title = publicCardTitle(id, presentations);
      const location = locations[index]!;
      if (
        !title ||
        !(
          isRemoteServerId(location) ||
          ["hq", "rd", "archives", "scoreArea"].includes(location)
        )
      )
        throw Error("chronicle_corp_start_order_source_missing");
      return location === "scoreArea"
        ? title
        : `${title} (${chronicleServerLabel(location, translate)})`;
    });
  } else {
    const ids = cardDefinitionIdsFromCsv(
      payload.runnerStartOrderSourceDefinitionIds,
    );
    const hiddenCount = payload.runnerStartOrderHiddenSourceCount;
    if (
      typeof hiddenCount !== "number" ||
      !Number.isSafeInteger(hiddenCount) ||
      hiddenCount < 0 ||
      ids.length + hiddenCount < 2
    )
      throw Error("chronicle_runner_start_order_binding_missing");
    sources = ids.map((id) => {
      const title = publicCardTitle(id, presentations);
      if (!title) throw Error("chronicle_runner_start_order_source_missing");
      return title;
    });
    sources.push(...Array<string>(hiddenCount).fill(translate("card.unknown")));
  }
  return {
    id: `${event.eventId}:turn-start-order`,
    actor,
    turnStartSide: actor,
    category: "turn",
    importance: "normal",
    visibility: "public",
    title: translate("details.corpStartOrderOpened", {
      subject: translate(actor === viewer ? "actor.you" : `actor.${actor}`),
      sources: sources.join(", "),
    }),
    chips: [translate(`side.${actor}`), translate("category.turn")],
    cardDetailLines: [],
    groupLabel: translate("group.partialTurn", { side: translate(`side.${actor}`) }),
  };
}
