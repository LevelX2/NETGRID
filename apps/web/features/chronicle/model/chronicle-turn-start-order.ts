export { isTurnStartTagRollEffect, readTurnStartTagRollResult } from "@netgrid/shared";
import {
  isCardDefinitionId, isRemoteServerId, readTurnStartTagRollReceipts,
  publicEventIdentity, samePublicEvent, sameTurnStartTagRollBinding,
  type ChronicleRejectedGroup, type ChronicleStep, type projectChronicleSequences,
  type PublicGameEvent, type PublicTurnStartTagRollBinding, type PublicTurnStartTagRollReceived,
} from "@netgrid/shared";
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

/** Shared receipt validation is structural; only the presentation catalog
 * decides whether the already public source has a canonical visible title. */
export function turnStartTagRollReceipts(event: PublicGameEvent, cards?: PublicCardPresentationsById) {
  const receipt = readTurnStartTagRollReceipts(event);
  const known = (binding: PublicTurnStartTagRollBinding) => !cards || !!publicCardTitle(binding.sourceDefinitionId, cards)?.trim();
  if (receipt.opened && !known(receipt.opened)) { receipt.invalid = true; receipt.opened = undefined; }
  if (receipt.decision && !known(receipt.decision)) { receipt.invalid = true; receipt.decision = undefined; }
  if (receipt.received && !known(receipt.received)) { receipt.invalid = true; receipt.received = undefined; }
  for (const [id, result] of receipt.results) {
    if (!known(result.binding)) { receipt.invalid = true; receipt.results.delete(id); }
  }
  return receipt;
}

/** Interpret only this family's individually checked claims in the common
 * rejected groups. A lone terminal at a cut or damaged opener is still a fact. */
export function turnStartTagRollRejectedClaims(groups: readonly ChronicleRejectedGroup[]) {
  const claims: ChronicleStep[] = [];
  for (const group of groups) {
    const terminals = group.steps.filter(({ part }) => part.receipt.kind === "turnStartTagRoll" &&
      (part.receipt.phase === "result" || part.receipt.phase === "declined"));
    if (terminals.length > 1) claims.push(...terminals);
    const failed = group.failedTransition?.step;
    if (failed?.part.receipt.kind === "turnStartTagRoll" &&
        (failed.part.receipt.phase === "pending" || failed.part.receipt.phase === "declined") &&
        !claims.some(claim => samePublicEvent(claim.event, failed.event) && claim.slot === failed.slot)) claims.push(failed);
  }
  return claims;
}

export function turnStartTagRollConflictAt(event: PublicGameEvent, claims: readonly ChronicleStep[]) {
  const identity = publicEventIdentity(event);
  const effectIds = new Set<number>();
  let decision = false;
  for (const step of claims) {
    if (!samePublicEvent(step.event, identity) || step.part.receipt.kind !== "turnStartTagRoll") continue;
    const receipt = step.part.receipt;
    if (receipt.phase === "result") effectIds.add(receipt.effectId);
    else if (receipt.phase === "declined" || receipt.phase === "pending") decision = true;
  }
  return { decision, effectIds };
}

/** Direct receipt has its original decision in the same event. A later
 * receipt needs an actual visible, checked pending step; a cut is not proof
 * of its card source. Only an exact adjacent terminal can replace progress. */
export function turnStartTagRollReceivedPresentation(
  event: PublicGameEvent, receipt: PublicTurnStartTagRollReceived, projection: ReturnType<typeof projectChronicleSequences> | undefined,
  events: readonly PublicGameEvent[], cards?: PublicCardPresentationsById,
) {
  const direct = event.publicPayload.turnStartTagRollDecision !== undefined;
  // A directly corroborated fact is independent; later claims never acquire
  // a source without the common accepted-history projection.
  if (!projection) return { bound: direct, contradictory: false, settled: false };
  const { sequences, history } = projection;
  const identity = publicEventIdentity(event);
  const claims = events.filter(candidate => {
    const marker = turnStartTagRollReceipts(candidate, cards).received;
    return marker && marker.originStateVersion === receipt.originStateVersion &&
      history.eventAt(publicEventIdentity(candidate)) === candidate;
  });
  if (!direct && claims.length > 1) return { bound: false, contradictory: true, settled: false };
  let bound = direct;
  let settled = false;
  let fragment = false;
  for (const group of sequences) {
    const sameOrigin = group.steps.some(step => step.part.originStateVersion === receipt.originStateVersion &&
      step.part.receipt.kind === "turnStartTagRoll");
    if (!sameOrigin) continue;
    if (group.condition === "fragment") { fragment = true; continue; }
    const pending = group.steps.find(step => step.part.originStateVersion === receipt.originStateVersion &&
      step.part.receipt.kind === "turnStartTagRoll" && step.part.receipt.phase === "pending");
    if (!pending) continue;
    const first = history.eventAt(pending.event);
    if (!first || !history.continuous(pending.event, identity, receipt.turnSerial)) continue;
    const decision = turnStartTagRollReceipts(first, cards).decision;
    if (decision?.decision !== "use" || !decision.pending || !sameTurnStartTagRollBinding(decision, receipt) ||
        decision.rolls.some((roll, index) => roll !== receipt.rolls[index]))
      return { bound: false, contradictory: true, settled: false };
    bound = true;
    const end = group.steps.at(-1);
    if (end?.part.receipt.kind !== "turnStartTagRoll" || end.part.receipt.phase !== "result") continue;
    const terminal = history.eventAt(end.event);
    const order = history.compare(identity, end.event);
    if (terminal && order !== undefined && order >= 0)
      return { bound: false, contradictory: true, settled: false };
    if (!terminal || !history.continuous(identity, end.event, receipt.turnSerial)) continue;
    const actual = turnStartTagRollReceipts(terminal, cards).results.get(end.part.receipt.effectId);
    if (!actual || !sameTurnStartTagRollBinding(actual.binding, receipt) || actual.tags !== receipt.receivedTags ||
        actual.rolls.some((roll, index) => roll !== receipt.rolls[index]))
      return { bound: false, contradictory: true, settled: false };
    if (claims.length === 1 && samePublicEvent(publicEventIdentity(claims[0]!), publicEventIdentity(event))) settled = true;
  }
  const origin = history.eventAtVersion(receipt.originStateVersion);
  return { bound, contradictory: !bound && !fragment && !!origin && history.continuous(publicEventIdentity(origin), identity, receipt.turnSerial), settled };
}

export function turnStartTagRollOwnsReceived(event: PublicGameEvent & { boundRollReceived?: boolean }, receipt: PublicTurnStartTagRollReceived | undefined) {
  return !!receipt && (event.publicPayload.turnStartTagRollDecision !== undefined || event.boundRollReceived === true);
}

export function turnStartTagRollDecisionItem(event: PublicGameEvent & { settledRollReceived?: boolean; boundRollReceived?: boolean }, translate: ChronicleTranslate, cards?: PublicCardPresentationsById): ChronicleItem | undefined {
  const { decision, received } = turnStartTagRollReceipts(event, cards);
  if (received && turnStartTagRollOwnsReceived(event, received)) {
    if (event.settledRollReceived) return;
    const source = publicCardTitle(received.sourceDefinitionId, cards);
    if (!source) return;
    return {
      id: `${event.eventId}:turn-start-tag-roll-received`,
      title: translate("details.turnStartTagRollReceived", {
        source, count: received.runAttempts, rolls: received.rolls.join(", "), tags: received.receivedTags,
      }),
      actor: "runner", turnStartSide: "corp", category: "card", importance: "normal", visibility: "public",
      cardTitle: source, cardDefinitionId: received.sourceDefinitionId, chips: [source], cardDetailLines: [], groupLabel: translate("group.card"),
    };
  }
  if (!decision || (decision.decision === "use" && !decision.pending)) return;
  const source = publicCardTitle(decision.sourceDefinitionId, cards);
  if (!source) return;
  const title = decision.decision === "decline"
    ? translate("details.turnStartTagRollDeclined", { source, count: decision.runAttempts })
    : translate("details.turnStartTagRollPending", {
        source, count: decision.runAttempts, rolls: decision.rolls.join(", "),
        hits: decision.rolls.filter(roll => roll === decision.tagOn).length,
      });
  return {
    id: `${event.eventId}:turn-start-tag-roll-decision`, title, actor: "corp", turnStartSide: "corp",
    category: "card", importance: "normal", visibility: "public", cardTitle: source,
    cardDefinitionId: decision.sourceDefinitionId, chips: [source], cardDetailLines: [], groupLabel: translate("group.card"),
  };
}

export function corpTurnStartQuestion(
  event: PublicGameEvent,
  translate: ChronicleTranslate,
  cards?: PublicCardPresentationsById,
): ChronicleItem | undefined {
  const draw = scoredAgendaDrawQuestion(event, translate, cards);
  const { opened } = turnStartTagRollReceipts(event, cards);
  const rollSource = opened && publicCardTitle(opened.sourceDefinitionId, cards);
  const roll = opened && rollSource ? {
    cardDefinitionId: opened.sourceDefinitionId, cardTitle: rollSource,
    title: translate("details.turnStartTagRollOpened", { source: rollSource, count: opened.runAttempts, faces: opened.dieFaces, tagOn: opened.tagOn }),
  } : undefined;
  const question = draw ?? roll ?? (event.publicPayload.nextTurnSide === "corp" ? withdrawalQuestion(event, translate, cards) : undefined);
  if (!question) return;
  return {
    ...question,
    id: `${event.eventId}:${draw ? "start-draw" : roll ? "start-tag-roll" : "withdrawal"}-opened`,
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
