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

export function resolvedSubroutineOutcomeText(
  subroutineType: string | undefined,
  amount: number,
  effect: PublicResolvedGameEffect,
  payload: Record<string, unknown>,
): string {
  const normalizedAmount = Math.max(0, Math.floor(amount));
  const paidCredits = Math.max(
    0,
    Math.floor(numberValue(effect.paidCredits) ?? 0),
  );
  switch (subroutineType) {
    case "end_the_run":
      return "beendet den Run";
    case "end_the_run_unless_runner_pays":
      return paidCredits > 0
        ? `verlangt ${creditText(normalizedAmount)}; der Runner hat bezahlt und der Run läuft weiter`
        : `verlangt ${creditText(normalizedAmount)}; der Runner hat nicht bezahlt und der Run endet`;
    case "corp_gain_credit":
      return `gibt der Korp ${creditText(normalizedAmount || 1)}`;
    case "runner_lose_actions":
      return `lässt den Runner ${normalizedAmount} verbleibende ${normalizedAmount === 1 ? "Aktion" : "Aktionen"} verlieren; der Run läuft weiter`;
    case "runner_lose_credits":
      return `lässt den Runner bis zu ${creditText(normalizedAmount || 1)} verlieren`;
    case "give_runner_tag":
      return `gibt dem Runner ${normalizedAmount || 1} ${normalizedAmount === 1 ? "Tag" : "Tags"}`;
    case "initiate_trace": {
      const traceLimit = Math.max(
        0,
        Math.floor(numberValue(payload.traceLimit) ?? normalizedAmount),
      );
      return `startet einen Trace mit Limit ${traceLimit}`;
    }
    case "end_the_run_and_trash_source_at_end_of_turn":
      return "beendet den Run und sorgt dafür, dass das ICE am Ende des Zuges getrasht wird";
    case "trash_installed_program":
      return "versucht, ein installiertes Programm zu trashen";
    case "trash_installed_program_unless_runner_pays":
      return paidCredits > 0
        ? `verlangt ${creditText(normalizedAmount)} oder ein installiertes Programm; der Runner hat bezahlt`
        : "trasht ein installiertes Programm";
    case "set_run_encounter_tax":
      return `erhöht für den restlichen Run die Kosten jeder späteren ICE-Begegnung um ${creditText(normalizedAmount)}`;
    case "set_run_unbroken_subroutine_damage":
      return `verursacht für jede spätere ungebrochene Subroutine in diesem Run ${normalizedAmount} Netzwerkschaden`;
    case "set_run_rip_break_subroutine_cost_modifier":
      return `erhöht die Bruchkosten für den Rest des Runs um ${creditText(normalizedAmount)}, solange ein Icebreaker einen RIP-Marker hat`;
    case "set_run_break_subroutine_cost_modifier":
      return `erhöht für den restlichen Run die Kosten zum Brechen jeder Subroutine um ${creditText(normalizedAmount)}`;
    case "set_run_future_end_the_run_subroutine":
      return "gibt für den restlichen Run jedem später begegneten ICE eine zusätzliche „Run beenden“-Subroutine";
    case "set_run_active_ice_program_trash":
      return "sorgt für den restlichen Run dafür, dass der Runner nach jedem passierten gerezzten ICE ein installiertes Programm trasht";
    case "set_run_future_strength_bonus":
      return `erhöht für den restlichen Run die Stärke jedes später begegneten ICE um ${normalizedAmount}`;
    case "set_next_encounter_unless_fully_break_damage":
      return `droht bei der nächsten ICE-Begegnung mit ${normalizedAmount} Net Damage, falls nicht alle Subroutinen gebrochen werden`;
    case "set_next_encounter_lock":
      return "verhindert, dass der Runner bei der nächsten ICE-Begegnung Subroutinen bricht oder vor deren Ende den Run abbricht";
    case "set_next_encounter_no_break_subroutines":
      return "verhindert bei der nächsten ICE-Begegnung das Brechen von Subroutinen";
    case "set_run_jack_out_lock":
      return "verhindert, dass der Runner diesen Run abbricht";
    case "set_runner_forgo_next_action":
      return "lässt den Runner seine nächste Aktion verlieren";
    case "set_run_jack_out_additional_cost":
      return `erhöht die Kosten für den Abbruch dieses Runs um ${creditText(normalizedAmount)}`;
    case "set_run_pass_rezzed_ice_program_trash":
      return "sorgt für den restlichen Run dafür, dass der Runner nach jedem passierten gerezzten ICE ein installiertes Programm trasht";
    case "secret_spend_compare_end_run_unless_corp_spent_at_least_runner":
      return "startet das geheime Gebot von Korp und Runner; gibt die Korp weniger aus, endet der Run";
    case "reveal_corp_rd_top":
      return "deckt die oberste Karte von F&E auf";
    case "reorder_corp_rd_top2":
      return "lässt die Korp die obersten zwei Karten von F&E neu anordnen";
    case "rewind_run_to_rezzed_ice_by_die": {
      const dieRoll = numberValue(effect.dieRoll);
      const rewindApplied = payload.rezzedIceRewindApplied === true;
      return dieRoll === undefined
        ? "würfelt für ein Zurücksetzen des Runs"
        : rewindApplied
          ? `würfelt eine ${dieRoll} und setzt den Run um ${dieRoll} gerezzte ICE zurück`
          : `würfelt eine ${dieRoll}; der Run wird nicht zurückgesetzt`;
    }
    default:
      return "wurde ausgelöst";
  }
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
