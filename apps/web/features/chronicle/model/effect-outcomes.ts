import type {
  PublicResolvedGameEffect,
  PublicGameEvent,
  Side,
} from "@netgrid/shared";
import {
  numberValue,
  stringValue,
  sideValue,
  numberValueFromRecord,
} from "./payload";
import {
  creditText,
  ensurePeriod,
  phrase,
  cardCountText,
  uniqueChips,
  baseChips,
  joinChronicleParts,
  subjectFor,
  creditLabel,
} from "./wording";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";
import type {
  ChronicleItem,
  ChronicleTranslate,
  ChronicleVisibility,
  ChronicleCategory,
  ChronicleImportance,
  ChronicleViewer,
} from "./types";
import { titleForDefinitionId, titlesForDefinitionIds } from "./card-titles";
import { groupLabelFor } from "./grouping";
import { displayServerLabel } from "./locations";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { isPattelAccessCounterType, counterLabel } from "./counters";

export function scorePayoutText(effect: PublicResolvedGameEffect, t: ChronicleTranslate) {
  if (effect.kind !== "gain_credits" || effect.lastCorpScoredPoints === undefined ||
      effect.visibility !== "public") return;
  if (effect.amount === undefined || !Number.isSafeInteger(effect.amount) || effect.amount < 0 ||
      !Number.isSafeInteger(effect.lastCorpScoredPoints) || effect.lastCorpScoredPoints < 0)
    throw Error("chronicle_score_payout_unbound");
  return t("details.runnerLastCorpScorePayout", {
    points: effect.lastCorpScoredPoints, gained: t("details.compactGain", { amount: effect.amount }),
  });
}

export function isSelfStrengthChange(
  effect: PublicResolvedGameEffect,
): boolean {
  return (
    effect.kind === "icebreaker_strength_change" &&
    !!effect.sourceCardInstanceId &&
    effect.sourceCardInstanceId === effect.targetCardInstanceId
  );
}

export function revealedEffectSource(
  { publicPayload: p }: PublicGameEvent,
  { sourceDefinitionId }: PublicResolvedGameEffect,
) {
  const source = cardDefinitionIdValue(sourceDefinitionId);
  return source !== undefined && (
    (p.actionType === "access_card" && p.cardDefinitionId === source &&
      stringValue(p.title) !== undefined) ||
    (p.publicRevealKind === "reveal" &&
      (p.publicRevealDefinitionId === source || p.cardDefinitionId === source ||
       p.ambushDefinitionId === source))
  );
}

// A hidden effect's reason alone never authorizes its source.
export function publicAccessConsequence(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
) {
  if (effect.visibility !== "hidden_info_barrier") return false;
  const source = cardDefinitionIdValue(effect.sourceDefinitionId);
  if (source === undefined) return false;
  const p = event.publicPayload;
  const ambush = cardDefinitionIdValue(p.ambushDefinitionId) ??
    cardDefinitionIdValue(p.accessEffectSourceDefinitionId);
  if (effect.kind === "counter_change") return source === ambush;
  if (effect.reason !== "access_effect") return false;
  if (effect.kind === "trash_card") return source === ambush;
  return effect.kind === "damage" && (source === ambush ||
    (p.damageResolved === true && revealedEffectSource(event, effect)));
}

export function accessAmbushTrashInstalledChronicleItem(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  actor: Side | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): ChronicleItem | null {
  if (effect.kind !== "trash_card" || effect.reason !== "access_effect")
    return null;
  const payload = event.publicPayload ?? {};
  const sourceDefinitionId =
    cardDefinitionIdValue(effect.sourceDefinitionId) ??
    cardDefinitionIdValue(payload.ambushDefinitionId) ??
    cardDefinitionIdValue(payload.accessEffectSourceDefinitionId);
  const isAccessAmbushTrash =
    stringValue(payload.hiddenZoneAction) ===
      "v1919_access_ambush_trash_installed" || Boolean(sourceDefinitionId);
  if (!isAccessAmbushTrash) return null;
  const source =
    stringValue(effect.sourceTitle) ??
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    "Access-Ambush";
  const trashedTitles = titlesForDefinitionIds(
    stringValue(payload.trashedCardDefinitionIds) ??
      cardDefinitionIdValue(effect.cardDefinitionId),
    cardPresentationsById,
  );
  const trashedCount =
    numberValue(payload.trashedCount) ??
    (trashedTitles.length > 0
      ? trashedTitles.length
      : (numberValue(effect.amount) ?? 0));
  const counterCount =
    numberValue(payload.advancementCounterCount) ??
    numberValue(payload.targetTrashCount);
  const counterText =
    counterCount !== undefined
      ? `${counterCount} Advancement-Counter`
      : "Advancement-Counter";
  const targetText =
    trashedTitles.length > 0
      ? joinChronicleParts(trashedTitles)
      : trashedCount > 0
        ? `${trashedCount} Programm${trashedCount === 1 ? "" : "e"}`
        : "kein Programm";
  const trashVerb = trashedCount === 1 ? "trashte" : "trashten";
  const title =
    trashedCount > 0
      ? `${source} wurde beim Zugriff ausgelöst: ${counterText} ${trashVerb} ${targetText}`
      : `${source} wurde beim Zugriff ausgelöst: ${counterText} trashte kein Programm`;
  const serverLabel = displayServerLabel(effect.serverLabel);
  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category: "run",
    importance: trashedCount > 0 ? "important" : "normal",
    visibility: "public",
    ...(actor ? { actor } : {}),
    title: ensurePeriod(title),
    chips: uniqueChips([
      ...baseChips(actor, false),
      "Access-Ambush",
      source,
      ...(counterCount !== undefined ? [counterText] : []),
      ...(trashedTitles.length > 0
        ? trashedTitles
        : trashedCount > 0
          ? [`${trashedCount} Programm${trashedCount === 1 ? "" : "e"}`]
          : ["Kein Programm"]),
    ]),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    cardTitle: source,
    cardDetailLines: [],
    groupLabel: groupLabelFor("run", actor, undefined, serverLabel, undefined),
  };
}

export function pattelAccessCounterChronicleText(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  cardPresentationsById?: PublicCardPresentationsById,
): { title: string; description?: string; targetChips?: string[] } | null {
  if (
    effect.kind !== "counter_change" ||
    !isPattelAccessCounterType(effect.counterType)
  )
    return null;
  const payload = event.publicPayload ?? {};
  const isPattelAccessCounter =
    effect.reason === "access_effect" ||
    stringValue(payload.hiddenZoneAction) ===
      "proteus_breaker_strength_penalty_access_counters";
  if (!isPattelAccessCounter) return null;
  const targetTitles = titlesForDefinitionIds(
    stringValue(payload.targetCardDefinitionIds),
    cardPresentationsById,
  );
  const added = numberValue(effect.addedCounterAmount) ?? 0;
  const targetCount =
    numberValue(payload.targetCount) ??
    (targetTitles.length > 0 ? targetTitles.length : added);
  if (targetCount <= 0 || added <= 0) {
    return {
      title:
        "Es wurden keine Pattel-Counter auf Icebrecher gelegt, da keine im Spiel waren",
      targetChips: ["Keine Icebrecher"],
    };
  }
  const targetText =
    targetTitles.length > 0
      ? joinChronicleParts(targetTitles)
      : targetCount === 1
        ? "einen Icebrecher"
        : `${targetCount} Icebrecher`;
  return {
    title: `1 Pattel-Counter auf ${targetText} gelegt`,
    ...(targetCount > 1
      ? {
          description: `Jeder betroffene Icebrecher hat 1 Pattel-Counter erhalten.`,
        }
      : {}),
    targetChips: [
      targetCount === 1 ? "1 Icebrecher" : `${targetCount} Icebrecher`,
      ...targetTitles,
    ],
  };
}

export function endTurnCreditPayoutChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  if (actionType !== "end_turn") return undefined;
  const gainedCredits =
    numberValue(payload.gainedCredits) ??
    numberValue(payload.gainCreditsAmount);
  if (gainedCredits === undefined || gainedCredits <= 0) return undefined;
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  const sourceTitle =
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.sourceTitle) ??
    stringValue(payload.title);
  const actor = sideValue(payload.actor);
  const recipient = subjectFor(actor, side, false);
  const rezzedIceCount =
    numberValue(payload.corpRezzedIceThisTurnCount) ??
    numberValueFromRecord(payload.amounts, "corpRezzedIceThisTurnCount");
  const iceClause =
    rezzedIceCount !== undefined && rezzedIceCount > 0
      ? `Die Korp hat in diesem Zug ${rezzedIceCount} ICE gerezzt. `
      : "Die Korp hat in diesem Zug ICE gerezzt. ";
  const recipientClause =
    recipient === "Du" ? "Du erhältst" : `${recipient} erhält`;
  const sourceClause = sourceTitle ? ` durch ${sourceTitle}` : "";
  return {
    id: `${event.eventId}:end-turn-credit-payout`,
    category: "economy",
    importance: "important",
    visibility: "public",
    ...(actor ? { actor } : {}),
    title: translate
      ? translate("details.endTurnPayout", {
          source: sourceTitle ?? translate("card.unknown"),
          amount: gainedCredits,
          count: rezzedIceCount ?? translate("details.unknown"),
        })
      : `${iceClause}${recipientClause}${sourceClause} ${creditText(gainedCredits)}.`,
    chips: translate
      ? [translate("details.endTurn"), ...(sourceTitle ? [sourceTitle] : [])]
      : uniqueChips([
          "Zugende",
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
          ...(rezzedIceCount !== undefined && rezzedIceCount > 0
            ? [`${rezzedIceCount} ICE gerezzt`]
            : []),
          ...(sourceTitle ? [sourceTitle] : []),
        ]),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    ...(sourceTitle ? { cardTitle: sourceTitle } : {}),
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.economy", { server: translate("server.newRemote") })
      : groupLabelFor("economy", actor, undefined, undefined, undefined),
  };
}

export function chronicleEffectVisibility(
  effect: PublicResolvedGameEffect,
  viewerSide: ChronicleViewer,
): ChronicleVisibility {
  if (effect.visibility === "public") return "public";
  if (effect.visibility === "private_to_side" && effect.side === viewerSide)
    return "side";
  return "redacted";
}

export function redactedAccessAmbushCounterChronicleItem(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  actor: Side | undefined,
  subject: string,
  cardPresentationsById?: PublicCardPresentationsById,
): ChronicleItem | null {
  if (effect.kind !== "counter_change") return null;
  const payload = event.publicPayload ?? {};
  const sourceDefinitionId =
    cardDefinitionIdValue(effect.sourceDefinitionId) ??
    cardDefinitionIdValue(payload.ambushDefinitionId) ??
    cardDefinitionIdValue(payload.accessEffectSourceDefinitionId);
  if (!sourceDefinitionId) return null;
  const source =
    stringValue(effect.sourceTitle) ??
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    "Access-Ambush";
  const counterText = counterLabel(effect.counterType);
  const added =
    numberValue(effect.addedCounterAmount) ?? numberValue(effect.amount) ?? 0;
  if (added <= 0) return null;
  const remaining = numberValue(effect.remainingCounters);
  const title =
    subject === "Du"
      ? `Du hast ${added} ${counterText} durch ${source} erhalten`
      : `${subject} hat ${added} ${counterText} durch ${source} erhalten`;
  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category: "card",
    importance: "important",
    visibility: "public",
    ...(actor ? { actor } : {}),
    title: ensurePeriod(title),
    chips: uniqueChips([
      ...baseChips(actor, false),
      "Access-Ambush",
      source,
      `+${added} ${counterText}`,
      ...(remaining !== undefined ? [`${remaining} gesamt`] : []),
    ]),
    cardDefinitionId: sourceDefinitionId,
    cardTitle: source,
    cardDetailLines: [],
    groupLabel: groupLabelFor(
      "card",
      actor,
      undefined,
      displayServerLabel(effect.serverLabel),
      undefined,
    ),
  };
}

export function redactedChronicleEffectItem(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  actor: Side | undefined,
  subject: string,
  amount: number,
): ChronicleItem {
  const chips = uniqueChips([
    ...baseChips(actor, false),
    "Verdeckt",
    "Automatisch",
  ]);
  const zoneLabel =
    actor === "corp"
      ? "ins Archiv"
      : actor === "runner"
        ? "in die Ablage"
        : "abgelegt";
  let category: ChronicleCategory = "hidden";
  let importance: ChronicleImportance = "normal";
  let title = "Ein verdeckter Effekt wurde aufgelöst";

  switch (effect.kind) {
    case "draw_cards":
      category = "card";
      title = phrase(subject, `${cardCountText(amount)} verdeckt gezogen`);
      break;
    case "trash_card":
      importance = "important";
      title =
        effect.redactedKind === "region_replacement"
          ? "Ein verdecktes Region Upgrade wurde ersetzt"
          : `Eine verdeckte Karte wurde ${zoneLabel} gelegt`;
      break;
    case "damage":
      category = "danger";
      importance = "critical";
      title = phrase(subject, `${amount} Schaden erlitten`);
      break;
  }

  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category,
    importance,
    visibility: "redacted",
    ...(actor ? { actor } : {}),
    title: ensurePeriod(title),
    chips,
    cardDetailLines: [],
    groupLabel: groupLabelFor(
      category,
      actor,
      undefined,
      displayServerLabel(effect.serverLabel),
      undefined,
    ),
  };
}
