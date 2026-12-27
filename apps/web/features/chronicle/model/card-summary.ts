import type { EffectSummary, ChronicleViewer } from "./types";
import {
  numberValue,
  resolvedEffectsFromPayload,
  sideValue,
  stringValue,
} from "./payload";
import {
  creditText,
  creditLabel,
  joinChronicleParts,
  cardCountText,
  sideLabel,
  damageTypeLabel,
} from "./wording";
import type {
  PublicGameEvent,
  PublicEventPayload,
  PublicResolvedGameEffect,
} from "@netgrid/shared";
import { chronicleCounterMutationResult } from "./counter-detail";
import { tagCountText } from "./damage-and-tags";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";

function summarizeEffect(cardText: string | undefined): EffectSummary {
  if (!cardText) return { chips: [] };
  const gain = cardText.match(/Erhalte\s+(\d+)\s+Credits/i);
  if (gain)
    return {
      category: "economy",
      suffix: "Credits erhalten",
      chips: [`+${gain[1]} Credits`],
    };
  const draw = cardText.match(/Ziehe\s+(\d+)\s+Karten/i);
  if (draw)
    return {
      category: "card",
      suffix: "Karten gezogen",
      chips: [`${draw[1]} Karten`],
    };
  const lose = cardText.match(/Runner verliert\s+(\d+)\s+Credits/i);
  if (lose)
    return {
      category: "danger",
      sentence: `Der Runner verliert bis zu ${lose[1]} Credits.`,
      chips: [`-${lose[1]} Runner-Credits`],
    };
  const tag = cardText.match(/Gib dem Runner\s+(\d+)\s+Tag/i);
  if (tag)
    return {
      category: "danger",
      sentence: `Der Runner erhält ${tag[1]} Tag.`,
      chips: [`+${tag[1]} Tag`],
    };
  const coreDamage = cardText.match(/(\d+)\s+Core Damage/i);
  if (coreDamage)
    return {
      category: "danger",
      sentence: `Der Runner erleidet ${coreDamage[1]} Core Damage.`,
      chips: [`${coreDamage[1]} Core`],
    };
  if (/Run auf einen Server/i.test(cardText))
    return { category: "run", suffix: "Run-Druck aufgebaut", chips: ["Run"] };
  return { chips: [] };
}

export function summarizeContextCardEffect(
  actionType: string,
  cardText: string | undefined,
): EffectSummary {
  if (!actionCanUseContextCardEffectSummary(actionType)) return { chips: [] };
  return summarizeEffect(cardText);
}

function actionCanUseContextCardEffectSummary(actionType: string): boolean {
  return (
    actionType === "play_event" ||
    actionType === "play_operation" ||
    actionType === "activated_card_ability"
  );
}

export function scoreAgendaPayloadEffect(
  payload: Record<string, unknown>,
): EffectSummary | undefined {
  const gainedCredits = numberValue(payload.onScoreGainCredits);
  if (gainedCredits !== undefined && gainedCredits > 0)
    return {
      category: "economy",
      suffix: `${creditText(gainedCredits)} erhalten`,
      chips: [`+${gainedCredits} ${creditLabel(gainedCredits)}`],
    };
  if (payload.onScoreLostAllCredits === true)
    return {
      category: "danger",
      suffix: "alle Credits verloren",
      chips: ["Alle Credits verloren"],
    };
  return undefined;
}

export function projectZurichScoreSummary(
  payload: Record<string, unknown>,
): { suffix: string; description: string; chips: string[] } | undefined {
  const overadvancedBy = numberValue(payload.projectZurichOveradvance);
  const recurringCredits = numberValue(payload.overadvanceRecurringCredits);
  if (overadvancedBy === undefined && recurringCredits === undefined)
    return undefined;
  const overadvance = Math.max(0, Math.floor(overadvancedBy ?? 0));
  const credits = Math.max(0, Math.floor(recurringCredits ?? 0));
  const creditPhrase = creditText(credits);
  const overadvanceText =
    overadvance === 1
      ? "1 zusätzlicher Advancement-Counter"
      : `${overadvance} zusätzliche Advancement-Counter`;
  return {
    suffix:
      credits > 0
        ? `${creditPhrase} zu Beginn jedes Korp-Zugs vorbereitet`
        : "keine wiederkehrenden Credits vorbereitet",
    description:
      credits > 0
        ? `Overadvance: ${overadvanceText}. Project Zurich gibt der Korp zu Beginn jedes ihrer Züge ${creditPhrase}.`
        : `Overadvance: ${overadvanceText}; dadurch entstehen keine wiederkehrenden Credits.`,
    chips: [
      "Project Zurich",
      `Overadvance ${overadvance}`,
      `+${credits} ${creditLabel(credits)}/Zug`,
    ],
  };
}

export function mergedCardResolverEventEffect(
  event: PublicGameEvent,
): EffectSummary | undefined {
  const effects = resolvedEffectsFromPayload(
    event.publicPayload.resolvedEffects,
  );
  if (
    effects.length === 0 ||
    !effects.every((effect) => shouldMergeCardResolverEffect(event, effect))
  )
    return undefined;
  const effectSides = new Set(
    effects.map((effect) => sideValue(effect.side)).filter(Boolean),
  );
  const includeSideForGainCredits = effectSides.size > 1;
  const parts = effects
    .map((effect) =>
      cardResolverPlayEffectPart(effect, {
        includeSideForGainCredits,
      }),
    )
    .filter((part): part is EffectSummary => Boolean(part));
  if (parts.length !== effects.length) return undefined;
  const suffix = joinChronicleParts(
    parts
      .map((part) => part.suffix)
      .filter((value): value is string => Boolean(value)),
  );
  const sourceTitle = stringValue(effects[0]?.sourceTitle);
  return {
    category: parts.some((part) => part.category === "danger")
      ? "danger"
      : parts.some((part) => part.category === "economy")
        ? "economy"
        : parts.some((part) => part.category === "turn")
          ? "turn"
          : "card",
    chips: parts.flatMap((part) => part.chips),
    ...(suffix ? { suffix } : {}),
    ...(sourceTitle ? { sourceTitle } : {}),
  };
}

function cardResolverPlayEffectPart(
  effect: PublicResolvedGameEffect,
  options: {
    includeSideForGainCredits?: boolean;
  } = {},
): EffectSummary | undefined {
  if (effect.kind === "counter_change" && effect.counterMutation) {
    const suffix = chronicleCounterMutationResult(effect);
    return { category: "card", suffix, chips: [] };
  }
  const amount = numberValue(effect.amount) ?? 0;
  if (effect.kind === "draw_cards")
    return {
      category: "card",
      suffix: `${cardCountText(amount)} gezogen`,
      chips: [amount === 1 ? "Karte ziehen" : `${amount} Karten`],
    };
  if (effect.kind === "remove_tags")
    return {
      category: "card",
      suffix: `${amount === 0 ? "keine Tags" : tagCountText(amount)} entfernt`,
      chips: [],
    };
  if (effect.kind === "gain_credits")
    return {
      category: "economy",
      suffix: options.includeSideForGainCredits
        ? `${sideLabel(effect.side)} erhält ${creditText(amount)}`
        : `${creditText(amount)} erhalten`,
      chips: [`+${amount} ${creditLabel(amount)}`],
    };
  if (effect.kind === "gain_actions")
    return {
      category: "turn",
      suffix: `${amount} zusätzliche Aktion${amount === 1 ? "" : "en"} erhalten`,
      chips: [`+${amount} Aktion${amount === 1 ? "" : "en"}`],
    };
  if (effect.kind === "lose_credits")
    return {
      category: "danger",
      suffix: `${sideLabel(effect.side)} verliert ${creditText(amount)}`,
      chips: [`${sideLabel(effect.side)} -${amount} ${creditLabel(amount)}`],
    };
  if (effect.kind === "add_tags")
    return {
      category: "danger",
      suffix: `${sideLabel(effect.side)} erhält ${amount} Tag${amount === 1 ? "" : "s"}`,
      chips: [`+${amount} Tag${amount === 1 ? "" : "s"}`],
    };
  if (effect.kind === "damage")
    return {
      category: "danger",
      suffix: `${sideLabel(effect.side)} erleidet ${amount} ${damageTypeLabel(stringValue(effect.damageType))}`,
      chips: [`${amount} ${damageTypeLabel(stringValue(effect.damageType))}`],
    };
  if (effect.kind === "add_hosted_credits")
    return {
      category: "economy",
      suffix: effect.paidCredits === undefined
        ? `${creditText(amount)} auf die Karte gelegt`
        : `${creditText(effect.paidCredits)} für die Aktivierung bezahlt und ${creditText(amount)} aus dem Creditpool eingelagert`,
      chips: [`+${amount} ${creditLabel(amount)} auf Karte`],
    };
  if (effect.kind === "take_hosted_credits" && amount === 0) {
    const remaining = numberValue(effect.remainingCounters);
    if (remaining === undefined)
      throw Error("chronicle_hosted_action_remaining_missing");
    return {
      category: "economy",
      suffix: "auf die Entnahme verzichtet",
      chips: ["keine Entnahme", `${creditText(remaining)} übrig`],
    };
  }
  if (effect.kind === "take_hosted_credits")
    return {
      category: "economy",
      suffix: `${creditText(amount)} von der Karte genommen`,
      chips: [
        `+${amount} ${creditLabel(amount)}`,
        `${amount} ${creditLabel(amount)} von Karte`,
        `${numberValue(effect.remainingCounters) ?? 0} ${creditLabel(numberValue(effect.remainingCounters) ?? 0)} übrig`,
      ],
    };
  if (effect.kind === "trash_source_when_empty")
    return {
      category: "economy",
      suffix: `${stringValue(effect.sourceTitle) ?? "Quelle"} getrasht`,
      chips: ["Quelle getrasht"],
    };
  if (effect.kind === "trash_source")
    return {
      category: "card",
      suffix: `${stringValue(effect.sourceTitle) ?? "Quelle"} getrasht`,
      chips: ["Quelle getrasht"],
    };
  return undefined;
}

export function citySurveillanceOutcome(payload: Record<string, unknown>) {
  const sourceCount =
    numberValue(payload.citySurveillanceSourceCount) ??
    numberValue(payload.drawTaxSourceCount) ??
    0;
  if (sourceCount <= 0) return undefined;
  const creditsPaid =
    numberValue(payload.citySurveillanceCreditsPaid) ??
    numberValue(payload.drawTaxCreditsPaid) ??
    0;
  const tagsAdded =
    numberValue(payload.citySurveillanceTagsAdded) ??
    numberValue(payload.citySurveillanceTags) ??
    numberValue(payload.drawTaxTagsAdded) ??
    numberValue(payload.drawTaxTags) ??
    0;
  if (creditsPaid <= 0 && tagsAdded <= 0) return undefined;
  return { creditsPaid, tagsAdded };
}

export function citySurveillanceChronicleDetails(
  payload: Record<string, unknown>,
  side: ChronicleViewer,
) {
  const receipt = citySurveillanceOutcome(payload);
  if (!receipt) return;
  const { creditsPaid, tagsAdded } = receipt;

  const runnerSubject = side === "runner" ? "Du" : "Der Runner";
  const runnerVerb = runnerSubject === "Du" ? "hast" : "hat";
  const parts: string[] = [];
  if (creditsPaid > 0) parts.push(`${creditText(creditsPaid)} gezahlt`);
  if (tagsAdded > 0) parts.push(`${tagCountText(tagsAdded)} erhalten`);
  else if (creditsPaid > 0) parts.push("keinen Tag erhalten");

  return {
    sentence: `City Surveillance: ${runnerSubject} ${runnerVerb} ${joinChronicleParts(parts) ?? "keinen Effekt erhalten"}.`,
    chips: [
      "City Surveillance",
      ...(creditsPaid > 0
        ? [`-${creditsPaid} ${creditLabel(creditsPaid)}`]
        : []),
      ...(tagsAdded > 0
        ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
        : ["Kein Tag"]),
    ],
    creditsPaid,
    tagsAdded,
  };
}

function isDrawWithTagRemoval(
  payload: PublicEventPayload,
  effect: PublicResolvedGameEffect,
): boolean {
  if (
    (effect.kind !== "draw_cards" && effect.kind !== "remove_tags") ||
    effect.side !== "runner" ||
    cardDefinitionIdValue(payload.cardDefinitionId) === undefined ||
    effect.sourceDefinitionId !== payload.cardDefinitionId
  )
    return false;
  if (effect.kind === "draw_cards" && payload.tagRemovalStatus === "offered")
    return payload.tagRemovalSourceDefinitionId === payload.cardDefinitionId;

  // Without any tags the play resolves both effects immediately, with no choice.
  const otherKind = effect.kind === "draw_cards" ? "remove_tags" : "draw_cards";
  return resolvedEffectsFromPayload(payload.resolvedEffects).some(
    (other) =>
      other.kind === otherKind &&
      other.sourceDefinitionId === payload.cardDefinitionId &&
      other.side === "runner" &&
      other.visibility === "public" &&
      other.reason === "card_resolver",
  );
}

export function shouldMergeCardResolverEffect(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect | undefined,
): boolean {
  if (!effect) return false;
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  const activatedCardAbility =
    actionType === "activated_card_ability" &&
    stringValue(payload.cardImplementationAbility) === "activated";
  const activatedTagRemoval =
    activatedCardAbility && effect.kind === "remove_tags";
  const drawWithTagRemoval =
    actionType === "play_event" && isDrawWithTagRemoval(payload, effect);
  const resolvedDrawChoice =
    actionType === "resolve_choice" &&
    effect.kind === "draw_cards" &&
    cardDefinitionIdValue(effect.sourceDefinitionId) !== undefined &&
    resolvedEffectsFromPayload(payload.resolvedEffects).every(
      (e) =>
        e.kind === "draw_cards" &&
        e.visibility === "public" &&
        e.reason === "card_resolver",
    );
  if (
    actionType !== "play_event" &&
    actionType !== "play_operation" &&
    actionType !== "rez_ice" &&
    actionType !== "rez_card" &&
    actionType !== "install_card" &&
    actionType !== "score_agenda" &&
    !activatedCardAbility &&
    !resolvedDrawChoice
  )
    return false;
  if (
    (actionType === "rez_ice" || actionType === "install_card") &&
    effect.kind !== "add_hosted_credits"
  )
    return false;
  if (
    actionType === "score_agenda" &&
    !["add_hosted_credits", "gain_credits", "lose_credits"].includes(
      effect.kind,
    )
  )
    return false;
  if (effect.kind === "counter_change" && effect.counterMutation) {
    return (
      (activatedCardAbility ||
        (actionType === "play_operation" &&
          effect.counterMutation.counterType === "strain" &&
          effect.counterMutation.operation === "remove")) &&
      effect.visibility === "public" &&
      effect.reason === "card_resolver" &&
      cardDefinitionIdValue(effect.sourceDefinitionId) !== undefined &&
      effect.sourceDefinitionId ===
        cardDefinitionIdValue(payload.cardDefinitionId) &&
      effect.counterMutation.amount > 0
    );
  }
  if (
    (!activatedTagRemoval &&
      !drawWithTagRemoval &&
      ![
        "draw_cards",
        "gain_credits",
        "gain_actions",
        "lose_credits",
        "add_tags",
        "damage",
        "add_hosted_credits",
        "take_hosted_credits",
        "trash_source_when_empty",
        "trash_source",
      ].includes(effect.kind)) ||
    effect.visibility !== "public"
  )
    return false;
  if (effect.reason !== "card_resolver") return false;
  const actor = sideValue(payload.actor);
  if (
    !["lose_credits", "add_tags", "damage"].includes(effect.kind) &&
    actor &&
    effect.side &&
    actor !== effect.side
  )
    return false;
  const amount = numberValue(effect.amount);
  if (amount === undefined || amount < 0) return false;
  if (
    effect.kind !== "lose_credits" &&
    amount <= 0 &&
    !(effect.kind === "gain_credits" && effect.lastCorpScoredPoints !== undefined) &&
    !(activatedCardAbility &&
      (effect.kind === "take_hosted_credits" || effect.kind === "add_hosted_credits")) &&
    !resolvedDrawChoice &&
    !activatedTagRemoval &&
    !drawWithTagRemoval
  )
    return false;
  const playedDefinitionId = cardDefinitionIdValue(payload.cardDefinitionId);
  const sourceDefinitionId = cardDefinitionIdValue(effect.sourceDefinitionId);
  if (
    playedDefinitionId &&
    sourceDefinitionId &&
    playedDefinitionId !== sourceDefinitionId &&
    !resolvedDrawChoice
  )
    return false;
  const playedTitle = stringValue(payload.title);
  const sourceTitle = stringValue(effect.sourceTitle);
  if (
    !playedDefinitionId &&
    !sourceDefinitionId &&
    playedTitle &&
    sourceTitle &&
    playedTitle !== sourceTitle
  )
    return false;
  return true;
}
