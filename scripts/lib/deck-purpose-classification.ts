import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import {
  buildDeckStrategyProfile,
  DECK_STRATEGY_PROFILE_ANALYSIS_REVISION,
} from "../../packages/ai/src/deck-doctrine-strategy";
import {
  computeStandardDeckGuideAnalysisHash,
  computeStandardDeckGuideAnalysisInputHash,
  resolveStandardDeckGuide,
} from "../../packages/decks/src/standard-deck-guides";
import { createRuntimeCardsById } from "../../packages/catalog/src/index";
import type { StandardDeckGuideDeckSource } from "../../packages/decks/src/standard-deck-guides";
const strategyLabelsById: Readonly<Record<string, string>> = {
  "corp.tag_trace_punish": "Tag-/Trace-Bestrafung",
  "corp.ambush_bluff": "Fallen/Bluff",
  "corp.damage_kill": "Flatline-Druck",
  "corp.remote_scoring": "Remote-Wertung",
  "corp.rush_score": "Frühwertung/Rush",
  "corp.ice_tax_glacier": "taxierender ICE-Aufbau/Glacier",
  "corp.asset_economy": "Asset-Wirtschaft",
  "corp.fast_advance": "Fast Advance",
  "corp.overadvance_value": "Overadvance",
  "corp.draw_engine": "Kartennachschub",
  "corp.action_tempo": "zusätzliche Aktionen",
  "corp.central_stabilize": "Zentralenschutz",
  "corp.economy_rez_reserve": "Rez-/Trace-Reserve",
  "corp.deck_recycle_engine": "Deckrecycling",
  "runner.hq_pressure": "HQ-Druck",
  "runner.rnd_pressure": "F&E-Druck",
  "runner.interface_closeout": "Mehrfachzugriff/Interface-Abschluss",
  "runner.rig_first": "Rig-Aufbau",
  "runner.run_event_tempo": "Run-Event-Tempo",
  "runner.search.breaker": "Breaker-Suche",
  "runner.survival_defense": "Schutz/Überleben",
  "runner.remote_contest": "Remote Contest",
  "runner.remote_trash": "Remote-Zerstörung",
};

export const purposeClasses = [
  "tournament",
  "allround",
  "beginner",
  "fun",
  "experimental",
  "card_test",
] as const;
type PurposeClass = (typeof purposeClasses)[number];

type CatalogEntry = {
  standardDeckId: string;
  version: string;
  name: string;
  side: string;
  status: string;
  formatProfileId: string;
  formatProfileVersion: string;
  cards: readonly { cardId: number; quantity: number }[];
  source: unknown;
  identityCardId: number;
};
type GuideEntry = {
  standardDeckId: string;
  sourceDeckVersion: string;
  sourceDeckHash: string;
  sourceAnalysisHash: string;
  sourceAnalysisInputHash?: string;
  contentByLocale: Record<
    string,
    { keyCards: readonly { cardId: number; title: string }[] }
  >;
  analysis: {
    primaryStrategyIds: readonly string[];
    secondaryStrategyIds: readonly string[];
  };
};
type ClassificationEntry = {
  deckId: string;
  version: string;
  name: string;
  side: string;
  formatProfileId: string;
  formatProfileVersion: string;
  primaryClass: string | null;
  purposeStatus: string;
  purposeEvidenceStatus: string;
  candidatePurpose?: string | null;
  alternativePurpose?: string | null;
  experiment?: {
    question: string;
    comparison: string;
    observableResult: string;
    falsification: string;
    retrospective: boolean;
    source: unknown;
  } | null;
  cardTestOpportunities?: readonly {
    kind?: string;
    card?: string;
    cards?: readonly { cardId: number; title: string; displayName: string }[];
    mechanic?: string;
    opportunity: string;
    observableResult: string;
  }[];
  secondaryPurpose: string | null;
  strategies: readonly string[];
  strategyLabels: readonly string[];
  additionalStrategyDescriptions?: readonly string[];
  difficulty: string;
  tempo: string;
  reliability: string;
  aiSuitability: string;
  origin: string;
  developmentStatus: string;
  confidence: string;
  rationale: string;
  provisional: boolean;
  evidence: {
    source: unknown;
    guideSourceDeckHash: string;
    guideKey: string;
    cardListSha256: string;
    cardCount: number;
    guideKeyCards: readonly {
      cardId: number;
      title: string;
      quantity: number;
    }[];
  };
};

export function deckCardListSha256(cards: CatalogEntry["cards"]) {
  const ids = new Set<number>();
  for (const { cardId, quantity } of cards) {
    if (
      !Number.isSafeInteger(cardId) ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      ids.has(cardId)
    )
      throw new Error(`Invalid or duplicated card ${cardId} × ${quantity}`);
    ids.add(cardId);
  }
  return createHash("sha256")
    .update(
      JSON.stringify(
        [...cards]
          .sort((a, b) => a.cardId - b.cardId)
          .map(({ cardId, quantity }) => [cardId, quantity]),
      ),
    )
    .digest("hex");
}

export function validatePurposeClassification(
  catalog: {
    catalogId: string;
    version: string;
    decks: readonly CatalogEntry[];
  },
  guides: { guides: readonly GuideEntry[] },
  classification: {
    catalogId: string;
    catalogVersion: string;
    decks: readonly ClassificationEntry[];
    distribution: unknown;
    statusDistribution?: unknown;
  },
) {
  const issues: string[] = [];
  if (
    catalog.catalogId !== classification.catalogId ||
    catalog.version !== classification.catalogVersion
  )
    issues.push("catalog_version_mismatch");
  const active = catalog.decks.filter((d) => d.status === "active");
  const activeMap = new Map(active.map((d) => [d.standardDeckId, d]));
  if (activeMap.size !== active.length)
    issues.push("duplicate_active_catalog_id");
  const guideMap = new Map(guides.guides.map((g) => [g.standardDeckId, g]));
  if (guideMap.size !== guides.guides.length) issues.push("duplicate_guide_id");
  const seen = new Set<string>();
  const empty = () =>
    Object.fromEntries(purposeClasses.map((c) => [c, 0])) as Record<
      PurposeClass,
      number
    >;
  const distribution = {
    corp: { ...empty(), open: 0 },
    runner: { ...empty(), open: 0 },
  };
  const statuses = ["direct", "inferred", "open"] as const;
  const emptyStatuses = () => ({ direct: 0, inferred: 0, open: 0 });
  const statusDistribution = { corp: emptyStatuses(), runner: emptyStatuses() };
  const confidenceByStatus = {
    direct: "high",
    inferred: "medium",
    open: "low",
  } as const;
  const cardsById = createRuntimeCardsById();
  // Exact reviewed aliases, bound to canonical CardSpec IDs (not fuzzy names).
  const aliasesById: Readonly<Record<number, string>> = {
    42: "Gypsy Schedule Analyzer",
    714: "Kavitation",
    1051: "TENEBRUM Roundhouse",
    1053: "Runabout",
    1054: "Sidecar",
    1061: "Headmaster",
  };
  const nonempty = (x: unknown): x is string =>
    typeof x === "string" && x.trim().length > 0;
  for (const c of classification.decks) {
    const id = c.deckId;
    if (seen.has(id)) issues.push(`duplicate_classification:${id}`);
    seen.add(id);
    const d = activeMap.get(id);
    if (!d) {
      issues.push(`unknown_or_inactive:${id}`);
      continue;
    }
    if (c.version !== d.version) issues.push(`version_mismatch:${id}`);
    if (
      c.name !== d.name ||
      c.side !== d.side ||
      c.formatProfileId !== d.formatProfileId ||
      c.formatProfileVersion !== d.formatProfileVersion
    )
      issues.push(`metadata_mismatch:${id}`);
    const status = c.purposeStatus;
    const validStatus = statuses.find((s) => s === status);
    if (!Object.hasOwn(c, "purposeStatus") || !nonempty(status))
      issues.push(`purpose_status_missing:${id}`);
    else if (!validStatus) issues.push(`purpose_status_invalid:${id}`);
    if (validStatus && (d.side === "corp" || d.side === "runner")) {
      statusDistribution[d.side][validStatus]++;
      if (c.confidence !== confidenceByStatus[validStatus])
        issues.push(`purpose_confidence_mismatch:${id}`);
    }
    const validClass = (x: string | null | undefined) =>
      purposeClasses.includes(x as PurposeClass);
    const open = status === "open";
    if (
      !["direct", "inferred", "open"].includes(status) ||
      c.purposeEvidenceStatus !==
        (status === "direct" ? "documented" : status) ||
      c.provisional !== (status !== "direct") ||
      (open
        ? c.primaryClass !== null || c.confidence !== "low"
        : !validClass(c.primaryClass)) ||
      (c.secondaryPurpose !== null &&
        (!validClass(c.secondaryPurpose) ||
          c.secondaryPurpose === c.primaryClass)) ||
      (c.candidatePurpose != null && !validClass(c.candidatePurpose)) ||
      (c.alternativePurpose != null &&
        (!validClass(c.alternativePurpose) ||
          c.alternativePurpose === c.candidatePurpose))
    )
      issues.push(`purpose_invalid:${id}`);
    else if (c.side === "corp" || c.side === "runner") {
      if (open) distribution[c.side].open++;
      else distribution[c.side][c.primaryClass as PurposeClass]++;
    }
    if (
      c.primaryClass === "experimental" &&
      (!c.experiment ||
        ![
          c.experiment.question,
          c.experiment.comparison,
          c.experiment.observableResult,
          c.experiment.falsification,
        ].every((v) => typeof v === "string" && v.trim()) ||
        !c.experiment.source ||
        typeof c.experiment.retrospective !== "boolean")
    )
      issues.push(`experiment_missing:${id}`);
    const opportunities = c.cardTestOpportunities;
    if (
      (c.primaryClass === "card_test" || c.secondaryPurpose === "card_test") &&
      (!Array.isArray(opportunities) || opportunities.length === 0)
    )
      issues.push(`card_test_opportunity_missing:${id}`);
    if (opportunities !== undefined && !Array.isArray(opportunities))
      issues.push(`card_test_opportunity_invalid:${id}`);
    for (const o of Array.isArray(opportunities) ? opportunities : []) {
      if (!o || !nonempty(o.opportunity) || !nonempty(o.observableResult)) {
        issues.push(`card_test_opportunity_invalid:${id}`);
        continue;
      }
      if (o.kind === "mechanic") {
        if (
          !nonempty(o.mechanic) ||
          Object.hasOwn(o, "cards") ||
          Object.hasOwn(o, "card")
        )
          issues.push(`card_test_mechanic_invalid:${id}`);
        continue;
      }
      if (
        o.kind !== "cards" ||
        !Array.isArray(o.cards) ||
        !o.cards.length ||
        !nonempty(o.card)
      ) {
        issues.push(`card_test_opportunity_invalid:${id}`);
        continue;
      }
      const names: string[] = [];
      const seenCards = new Set<number>();
      const actual = new Set(d.cards.map((x) => x.cardId));
      for (const ref of o.cards) {
        const cardId = ref?.cardId;
        if (
          !Number.isSafeInteger(cardId) ||
          !actual.has(cardId) ||
          seenCards.has(cardId) ||
          cardsById[cardId]?.title !== ref.title ||
          !nonempty(ref.displayName) ||
          (ref.displayName !== ref.title &&
            ref.displayName !== aliasesById[cardId])
        )
          issues.push(`card_test_card_mismatch:${id}:${String(cardId)}`);
        seenCards.add(cardId);
        names.push(ref?.displayName ?? "");
      }
      if (o.card !== names.join(" / "))
        issues.push(`card_test_display_mismatch:${id}`);
    }
    if (
      (!c.strategyLabels.length && !c.additionalStrategyDescriptions?.length) ||
      !c.rationale.trim()
    )
      issues.push(`purpose_evidence_missing:${id}`);
    if (
      !["easy", "medium", "hard", "unknown"].includes(c.difficulty) ||
      !["fast", "medium", "slow", "unknown"].includes(c.tempo) ||
      !["high", "medium", "low", "unknown"].includes(c.reliability)
    )
      issues.push(`purpose_attribute_invalid:${id}`);
    if (
      !c.aiSuitability ||
      !c.origin ||
      !c.developmentStatus ||
      !c.confidence ||
      typeof c.provisional !== "boolean"
    )
      issues.push(`purpose_attribute_missing:${id}`);
    if (
      !isDeepStrictEqual(c.evidence.source, d.source) ||
      c.evidence.cardListSha256 !== deckCardListSha256(d.cards) ||
      c.evidence.cardCount !== d.cards.reduce((s, x) => s + x.quantity, 0)
    )
      issues.push(`card_or_source_mismatch:${id}`);
    const source = d.source as {
      sourceDeckId?: string;
      periodical?: { title?: string };
    };
    const origin =
      source.periodical?.title === "Top Runners’ Quarterly"
        ? "historical_trq"
        : source.sourceDeckId?.startsWith("modellcup_")
          ? "model_cup"
          : "local_curated";
    if (c.origin !== origin) issues.push(`origin_mismatch:${id}`);
    const actualById = new Map(d.cards.map((x) => [x.cardId, x.quantity]));
    const g = guideMap.get(id);
    if (d.side !== "corp" && d.side !== "runner") {
      issues.push(`unknown_side:${id}`);
      continue;
    }
    const deck = {
      ...d,
      side: d.side,
      cards: [...d.cards],
    } as StandardDeckGuideDeckSource;
    const profile = buildDeckStrategyProfile({
      deckSnapshotId: `standard_${d.standardDeckId}_${d.version}`,
      side: d.side,
      cards: [...d.cards],
    });
    const resolution = resolveStandardDeckGuide({
      deck,
      manifest: guides,
      currentAnalysisHash: computeStandardDeckGuideAnalysisHash(profile),
      currentAnalysisInputHash: computeStandardDeckGuideAnalysisInputHash({
        deck,
        strategyProfileRevision: DECK_STRATEGY_PROFILE_ANALYSIS_REVISION,
      }),
    });
    const strategyIds = [
      ...new Set([
        ...profile.primaryStrategies,
        ...profile.secondaryStrategies,
      ]),
    ];
    if (
      resolution.status !== "available" ||
      !g ||
      c.evidence.guideKey !== id ||
      g.sourceDeckHash !== c.evidence.guideSourceDeckHash ||
      !isDeepStrictEqual(
        g.analysis.primaryStrategyIds,
        profile.primaryStrategies,
      ) ||
      !isDeepStrictEqual(
        g.analysis.secondaryStrategyIds,
        profile.secondaryStrategies,
      ) ||
      !isDeepStrictEqual(c.strategies, strategyIds) ||
      !isDeepStrictEqual(
        c.strategyLabels,
        strategyIds.map((k) => strategyLabelsById[k]),
      )
    )
      issues.push(`guide_mismatch:${id}`);
    const exactKeys = g?.contentByLocale.en?.keyCards.map((k) => ({
      cardId: k.cardId,
      title: k.title,
      quantity: actualById.get(k.cardId),
    }));
    if (
      !exactKeys ||
      !isDeepStrictEqual(c.evidence.guideKeyCards, exactKeys) ||
      exactKeys.some(
        (k) =>
          k.quantity === undefined || cardsById[k.cardId]?.title !== k.title,
      ) ||
      Object.values(g!.contentByLocale).some(
        (lang) =>
          !isDeepStrictEqual(
            lang.keyCards.map((k) => ({ cardId: k.cardId, title: k.title })),
            exactKeys.map((k) => ({ cardId: k.cardId, title: k.title })),
          ),
      )
    )
      issues.push(`guide_card_mismatch:${id}`);
  }
  for (const d of active)
    if (!seen.has(d.standardDeckId))
      issues.push(`missing_classification:${d.standardDeckId}`);
  if (!isDeepStrictEqual(distribution, classification.distribution))
    issues.push("classification_distribution_mismatch");
  const declared = classification.statusDistribution as
    | Record<string, unknown>
    | undefined;
  for (const side of ["corp", "runner"] as const) {
    if (!isDeepStrictEqual(statusDistribution[side], declared?.[side]))
      issues.push(`purpose_status_distribution_mismatch:${side}`);
  }

  return {
    ok: issues.length === 0,
    issues,
    distribution,
    statusDistribution,
    activeCount: active.length,
  };
}
