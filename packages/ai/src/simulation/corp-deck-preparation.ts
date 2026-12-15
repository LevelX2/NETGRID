import type { DeckSnapshot } from "@netgrid/decks";
import { CURRENT_RULES_BASELINE, type RulesFormatId } from "@netgrid/shared";
import { buildCorpDeckPlaybook } from "../corp-deck-playbook";
import { buildDeckDoctrineRuntimeContext } from "../deck-doctrine-runtime-context";
import {
  DECK_STRATEGY_PROFILE_ANALYSIS_REVISION,
  type DeckStrategyEvidence,
} from "../deck-doctrine-strategy";
import { corpDeckCombinations } from "./corp-deck-combinations";
import { corpDeckInventory, corpToolGroup } from "./corp-deck-tools";
import { bindSimulationDecks } from "./simulation-config-helpers";

type Inventory = ReturnType<typeof corpDeckInventory>;
type Pool = ReturnType<typeof corpToolGroup>;

// Describe opportunities to investigate, not executable plans. The same
// physical copy can be a resource for several competing uses.
function opportunities(inventory: Inventory) {
  const pool = (...tools: Pool["tools"]) => corpToolGroup(inventory, ...tools);
  const ice = pool("ice"),
    agenda = pool("agenda"),
    short = pool("shortAgenda");
  const ways = [
    {
      goal: "central_protection",
      needs: { ice },
      budget: ["install", "rez", "reserve_for_score"],
      reconsider: [
        "central_pressure_changed",
        "visible_breaker_changed",
        "access_value_changed",
      ],
    },
    {
      goal: "protected_score",
      needs: { ice, agenda },
      budget: ["install", "rez", "advance", "reserve_for_centrals"],
      reconsider: [
        "remote_breached",
        "central_pressure_changed",
        "score_window_changed",
      ],
    },
    {
      goal: "installment_score",
      needs: { ice, short, financing: pool("installment") },
      budget: [
        "install",
        "play_operation",
        "future_term_payments",
        "advance",
        "reserve_for_centrals",
      ],
      reconsider: [
        "term_unfunded",
        "visible_breaker_changed",
        "score_window_changed",
      ],
    },
    {
      goal: "banked_score",
      needs: { short, bank: pool("transfer") },
      budget: [
        "install",
        "rez",
        "banked_counters",
        "transfer_action",
        "remaining_advances",
      ],
      reconsider: ["bank_exposed", "bank_lost", "score_window_changed"],
    },
    {
      goal: "accelerated_score",
      needs: {
        agenda,
        acceleration: pool(
          "distribute",
          "extraActions",
          "agendaDiscount",
          "moveCounters",
        ),
      },
      budget: [
        "install",
        "enable_accelerator",
        "compatible_agenda",
        "score_source_if_required",
        "same_fort_if_required",
        "existing_counters_for_transfer",
        "remaining_advances",
        "reserve_for_centrals",
      ],
      reconsider: ["accelerator_unavailable", "score_window_changed"],
    },
    {
      goal: "fund_setup",
      needs: {
        income: pool(
          "operationIncome",
          "assetIncome",
          "scoredIncome",
          "counterIncome",
        ),
      },
      budget: [
        "income_startup",
        "time_to_payout",
        "remote_occupancy_if_installed",
        "score_if_required",
        "counters_if_required",
      ],
      reconsider: ["income_at_risk", "funding_gap_closed", "deadline_changed"],
    },
    {
      goal: "find_material",
      needs: { draw: pool("draw") },
      budget: ["draw_source", "hand_capacity", "agenda_exposure"],
      reconsider: [
        "needed_partner_found",
        "hq_pressure_changed",
        "deck_running_low",
      ],
    },
  ] as const;
  const rows = ways.map((way) => {
    const groups: [string, Pool][] = Object.entries(way.needs);
    const missing = groups
      .filter(([, group]) => group.copies === 0)
      .map(([name]) => name);
    // Rarest required group by copy count, not a draw probability.
    const minCopies = Math.min(...groups.map(([, group]) => group.copies));
    const scarce = groups
      .filter(([, group]) => group.copies === minCopies)
      .map(([name]) => name);
    return { ...way, missing, minCopies, scarce };
  });
  const scoring = rows.filter(
    (way) => "agenda" in way.needs || "short" in way.needs,
  );
  return rows.map((way) => {
    const own = new Set(Object.values(way.needs).flatMap((g) => g.sources));
    return {
      ...way,
      otherScoreRoutes: scoring.some((other) => other === way)
        ? scoring
            .filter((other) => other !== way && !other.missing.length)
            .map((other) => other.goal)
        : [],
      // These are possible competing plans, not proof of a conflict in play.
      sharedTools: rows.flatMap((other) => {
        if (way === other || way.missing.length || other.missing.length)
          return [];
        const common = Array.from(
          new Set(
            Object.values(other.needs)
              .flatMap((g) => g.sources)
              .filter((id) => own.has(id)),
          ),
        );
        return common.length ? [{ goal: other.goal, sources: common }] : [];
      }),
    };
  });
}

function coverage(inventory: Inventory, evidence: DeckStrategyEvidence[]) {
  const sources = new Set(evidence.map((e) => e.cardId));
  const rows = inventory.cards.filter((card) => sources.has(card.cardId));
  return {
    sources: rows.map((c) => c.cardId),
    copies: rows.reduce((n, c) => n + c.quantity, 0),
  };
}

/** Independent inspection of an editor or standard snapshot. Corp only. */
export function prepareCorpDeck(
  deck: DeckSnapshot,
  rulesFormatId: RulesFormatId,
) {
  bindSimulationDecks({ rulesFormatId, deckSnapshots: { corp: deck } });
  return prepareBoundCorpDeck(deck);
}

/** Called only after bindSimulationDecks has validated the complete list. */
export function prepareBoundCorpDeck(deck: DeckSnapshot) {
  const context = buildDeckDoctrineRuntimeContext({
    side: "corp",
    deckSnapshot: deck,
  });
  const profile = context.strategyProfile;
  const { source, counts, financed, banking, ...preferences } =
    buildCorpDeckPlaybook(deck, profile);
  const inventory = corpDeckInventory(deck);
  const strategies = Object.entries(profile.strategyScores).map(
    ([strategyId, score]) => {
      if (!score.runtimeStatus || !score.runtimeBlockers)
        throw Error("corp_preparation:missing_strategy_status:" + strategyId);
      return {
        strategyId,
        status: score.runtimeStatus,
        score: score.finalScore,
        confidence: score.confidence,
        anchors: coverage(inventory, score.anchorEvidence),
        support: coverage(inventory, score.supportEvidence),
        missing: [...score.supportGaps],
        blockers: [...score.runtimeBlockers],
      };
    },
  );

  return {
    schema: "corp-deck-preparation-v1" as const,
    binding: {
      deckHash: deck.deckHash,
      rulesBaselineId: deck.rulesBaselineId,
      rulesVersion: CURRENT_RULES_BASELINE.rulesVersion,
      cardImplementationVersion:
        CURRENT_RULES_BASELINE.cardImplementationVersion,
      pool: deck.cardPoolSnapshotId,
      format: deck.formatProfileId,
      formatRevision: deck.formatProfileVersion,
      profileRevision: DECK_STRATEGY_PROFILE_ANALYSIS_REVISION,
      hintSource: profile.source.activeHints,
      strategyGoals: profile.source.strategyGoals,
    },
    automatic: {
      cardCount: profile.cardCount,
      hasStrategyAnchor:
        profile.primaryStrategies.length + profile.secondaryStrategies.length >
        0,
      primary: [...profile.primaryStrategies],
      secondary: [...profile.secondaryStrategies],
      strategies,
      coverage: context.rolesStatus,
      cardRoles: context.v2Diagnostic.cardRoles,
      inventory,
      combinations: corpDeckCombinations(inventory),
      playbook: { counts, financed, banking },
      opportunities: opportunities(inventory),
    },
    // Never use a name, deck ID, or a guide as evidence of a capability.
    reviewed: source === "curated" ? preferences : null,
  };
}

export type CorpDeckPreparation = ReturnType<typeof prepareCorpDeck>;
