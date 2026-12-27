import {
  canonicalSerialize,
  planningCardByDefinitionId,
  type PlanningCardView,
} from "@netgrid/cards/planning";
import {
  classicFormatProfile,
  normalizeDeckCards,
  validateEditableDeck,
  validateDeckSnapshot,
  type DeckSnapshot,
  type DeckValidationResult,
  type DeckCardEntry,
  type EditableDeck,
} from "@netgrid/decks";
import {
  BAD_PUBLICITY_LOSS_THRESHOLD,
  RULES_FORMAT_REVISION,
  type ApiMatchCardPool,
  type RulesFormatId,
  type TraceRulesProfile,
} from "@netgrid/shared";
import { RUNTIME_CARDS } from "./ai-hints";
import { runnerSupport, tracePublicity } from "./first-blood-support";
import { uses, runnerMechanics, corpMechanics } from "./first-blood-mechanics";
import {
  catalogAiHintReadModelForCardId,
  type AiCardHint,
} from "./catalog-ai-hint-authority";
import {
  fixedTagOperation,
  fixedTaggedDamageOperation,
} from "./runtime/corp-fixed-tag-damage-operation-facts";

/** Private list analysis. Never an input to a match or to plan selection. */
export const FIRST_BLOOD_REVISION = "fb02-facts-v5";

export type FirstBloodRules = {
  format: RulesFormatId;
  // null means the editor has no selected match pool.
  pool: ApiMatchCardPool | null;
  agendaPointsToWin: number;
  // An editor without a match cannot presume a tie rule.
  traceRules: TraceRulesProfile | null;
};

function ordered(values: readonly string[]) {
  return [...new Set(values.filter(Boolean))].sort();
}

// Same role sources as DeckDoctrine V2. No ranked goals or readiness filter.
function roleEvidence(hint: AiCardHint | undefined) {
  if (!hint) return null;
  return {
    roles: ordered([
      ...(hint.roles ?? []),
      ...(hint.planRoles ?? []),
      ...(hint.lineSupport ?? []),
      ...(hint.strategicRole ?? []),
    ]),
    functionSignals: ordered(hint.functionSignals ?? []),
  };
}

function directPublicity(card: PlanningCardView) {
  if (card.side !== "runner" || card.cardType !== "event") return [];
  return (card.engine.abilities ?? []).flatMap((ability) => {
    if (
      ability.kind !== "on_play" ||
      ability.costs !== "printed" ||
      ability.condition !== undefined ||
      ability.playSelection !== undefined
    )
      return [];
    return ability.effects.flatMap((effect) => {
      if (effect.kind !== "add_bad_publicity") return [];
      return [
        {
          points: effect.amount,
          selfDamage: ability.effects.flatMap((other) =>
            other.kind === "damage" && other.recipient === "runner"
              ? [
                  {
                    type: other.damageType,
                    amount: other.amount,
                    preventable: other.preventable,
                  },
                ]
              : [],
          ),
        },
      ];
    });
  });
}

function cardFacts(
  entry: DeckCardEntry,
  card: PlanningCardView,
  hint: AiCardHint | undefined,
) {
  const { characteristics, runnerEventLongtail } = card.engine;
  const common = {
    ...entry,
    cardType: card.cardType,
    playCost: characteristics.playCost,
    installCost: characteristics.numeric.installCost,
    agendaPoints: characteristics.numeric.agendaPoints,
    evidence: roleEvidence(hint),
    uses: uses(card),
  };
  if (card.side === "runner") {
    return {
      ...common,
      side: card.side,
      mechanics: runnerMechanics(card),
      directPublicity: directPublicity(card),
      tracePublicity: tracePublicity(card),
      support: runnerSupport(card),
      connectionPublicity:
        runnerEventLongtail?.kind ===
        "trash_installed_runner_connections_then_add_bad_publicity"
          ? {
              points: runnerEventLongtail.badPublicity,
              consumed: runnerEventLongtail.count,
            }
          : null,
    } as const;
  }
  return {
    ...common,
    side: card.side,
    mechanics: corpMechanics(card),
    tagOperation: fixedTagOperation(entry.cardId) ?? null,
    taggedMeatDamage: fixedTaggedDamageOperation(entry.cardId) ?? null,
    // Preserve zone exclusions, payment and activation on their own trigger.
    access: (card.engine.accessEffects ?? []).filter((trigger) =>
      trigger.effects.some(
        (effect) => effect.kind === "add_tags" || effect.kind === "damage",
      ),
    ),
  } as const;
}

type CardFacts = ReturnType<typeof cardFacts>;

export type FirstBloodProfile = {
  readonly revision: typeof FIRST_BLOOD_REVISION;
  readonly binding: string;
  readonly side: EditableDeck["side"];
  readonly rules: Readonly<FirstBloodRules>;
  readonly cards: readonly CardFacts[];
  readonly totalCards: number;
  readonly agendaPoints: number | null;
  // Single pass from zero. No assumptions about survival, prevention or reuse.
  readonly directPublicity: {
    readonly printedPoints: number;
    readonly threshold: number;
  } | null;
};

/**
 * The optional candidate belongs to the caller's trusted catalogue or private
 * editing session. Never accept a profile from a deck import. No global cache.
 */
export function analyzeFirstBlood(
  deck: EditableDeck,
  rules: FirstBloodRules,
  prepared?: FirstBloodProfile,
) {
  const input = prepareFirstBlood(deck, rules);
  if (input.status === "unavailable") return input;
  const { status, issues, binding } = input;
  const reused =
    prepared?.revision === FIRST_BLOOD_REVISION && prepared.binding === binding;
  return {
    status,
    issues,
    profile: reused ? prepared : input.calculate(),
    reused,
  } as const;
}

/** Validate and bind before looking up a catalogue entry or an editor token. */
export function prepareFirstBlood(
  deck: EditableDeck,
  rules: FirstBloodRules,
  cardsById = RUNTIME_CARDS,
) {
  const profile = classicFormatProfile(rules.format);
  const validation = validateEditableDeck(deck, {
    cardsById,
    profile,
    ...(rules.pool === null ? {} : { matchCardPool: rules.pool }),
  });
  const errors = validation.errorCodes ?? [];
  if (
    errors.some(
      (code) =>
        code !== "minimum_deck_size" &&
        code !== "minimum_agenda_points" &&
        code !== "deck_name_required",
    )
  ) {
    return { status: "unavailable", issues: validation.issues } as const;
  }
  return bindFacts(deck, rules, profile.cardPoolSnapshotId, validation);
}

/** Match studies require the complete immutable snapshot. No editor drafts. */
export function prepareFirstBloodSnapshot(
  deck: DeckSnapshot,
  rules: FirstBloodRules & { pool: ApiMatchCardPool },
) {
  const profile = classicFormatProfile(rules.format);
  const validation = validateDeckSnapshot(deck, {
    cardsById: RUNTIME_CARDS,
    profile,
    matchCardPool: rules.pool,
    requireAiSupported: true,
  });
  if (!validation.ok)
    return { status: "unavailable", issues: validation.issues } as const;
  return bindFacts(deck, rules, profile.cardPoolSnapshotId, validation);
}

function bindFacts(
  deck: Pick<EditableDeck, "side" | "identityCardId" | "cards">,
  rules: FirstBloodRules,
  cardPoolSnapshotId: string,
  validation: DeckValidationResult,
) {
  const sources: {
    entry: DeckCardEntry;
    card: PlanningCardView;
    model: ReturnType<typeof catalogAiHintReadModelForCardId>;
  }[] = [];
  for (const entry of normalizeDeckCards(deck.cards)) {
    const card = planningCardByDefinitionId(entry.cardId);
    if (!card) {
      return {
        status: "unavailable",
        issues: [{ code: "missing_card_facts", cardId: entry.cardId }],
      } as const;
    }
    const model = catalogAiHintReadModelForCardId(entry.cardId);
    sources.push({ entry, card, model });
  }

  const binding = canonicalSerialize({
    revision: FIRST_BLOOD_REVISION,
    side: deck.side,
    identityCardId: deck.identityCardId,
    cardPoolSnapshotId,
    formatRevision: RULES_FORMAT_REVISION,
    rules,
    publicityThreshold: BAD_PUBLICITY_LOSS_THRESHOLD,
    cards: sources.map(({ entry, card, model }) => ({
      ...entry,
      mechanics: card.cardRulesFingerprint,
      annotations: card.planningAnnotationsFingerprint,
      hints: model
        ? [
            model.provenance.compilerVersion,
            model.provenance.evidenceFingerprint,
          ]
        : null,
    })),
  });
  const status = validation.ok ? ("ready" as const) : ("draft" as const);
  const side = deck.side;
  const boundRules = { ...rules };
  const calculate = (): FirstBloodProfile => {
    const cards = sources.map(({ entry, card, model }) =>
      cardFacts(entry, card, model?.hint),
    );
    const result: FirstBloodProfile = {
      revision: FIRST_BLOOD_REVISION,
      binding,
      side,
      rules: boundRules,
      cards,
      totalCards: validation.totalCards,
      agendaPoints: validation.agendaPoints,
      directPublicity:
        side === "runner"
          ? {
              printedPoints: cards.reduce(
                (sum, card) =>
                  card.side === "runner"
                    ? sum +
                      card.quantity *
                        card.directPublicity.reduce(
                          (n, effect) => n + effect.points,
                          0,
                        )
                    : sum,
                0,
              ),
              threshold: BAD_PUBLICITY_LOSS_THRESHOLD,
            }
          : null,
    };
    return result;
  };
  return { status, issues: validation.issues, binding, calculate } as const;
}
