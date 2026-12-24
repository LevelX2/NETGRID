import { createRuntimeCardsById } from "@netgrid/catalog";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import { describe, expect, it } from "vitest";
import type { AiDeckStrategyProfile } from "@netgrid/ai";
import type { DeckSnapshot, EditableDeck } from "@netgrid/decks";
import benchmarkSnapshotsData from "../../../../../../data/ai/ai-local-realistic-benchmark-deck-snapshots-2026-05-23.json";
import snapshotsData08 from "../../../../../../data/decks/deck-snapshots-0.8.json";
import {
  buildDeckStrategyProfileViewer,
  deckStrategyProfileViewerResponse,
} from "./strategy-profile-data";

const snapshots = snapshotsData08.snapshots as DeckSnapshot[];
const benchmarkSnapshots =
  benchmarkSnapshotsData.snapshots as unknown as DeckSnapshot[];

describe("AI007 DeckDoctrine strategy profile view model", () => {
  it("builds a dynamic Runner viewer with strategy scores and side profiles", () => {
    const response = deckStrategyProfileViewerResponse(
      editableDeckFromSnapshot("onr_origin_runner_ai_snapshot_v1"),
    );
    const viewer = expectAvailable(response);

    expect(viewer.source).toMatchObject({
      label: "Diagnostisches KI-Deckprofil",
      aggregation: "AI006 strategy aggregation",
      plannerEffect: "strategic_intent_input",
    });
    expect(viewer.runnerStrategicIntent?.title).toBe(
      "Abgeleitete KI-Spielabsicht",
    );
    expect(viewer.statusEntries.map((entry) => entry.value)).toContain(
      "AI006-Strategieaggregation aus neuer KI-Semantik",
    );
    expect(viewer.statusEntries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: "Analysequelle",
          value: "Diagnostisches KI-Deckprofil",
        }),
        expect.objectContaining({
          label: "Planungswirkung",
          value: "Eingabe der strategischen Absicht aktiv",
        }),
        expect.objectContaining({
          label: "Diagnostische Metadaten",
          value: "Seitenprofile und Altdaten-Signale",
        }),
      ]),
    );
    expect(viewer.diagnosticNotice).toContain(
      "Eingabe der strategischen Absicht",
    );
    expect(viewer.diagnosticNotice).toContain(
      "diagnostische Erklärdaten ohne eigene Planungswirkung",
    );
    expect(viewer.strategies.map(({ finalScore }) => finalScore)).toEqual(
      viewer.strategies.map(({ finalScore }) => finalScore).sort((a, b) => b - a),
    );
    expect(
      viewer.strategies.some((strategy) =>
        strategy.strategyId.startsWith("runner."),
      ),
    ).toBe(true);
    expect(viewer.sideProfileGroups.map((section) => section.title)).toEqual([
      "Abdeckung",
      "Wirtschaft",
      "Aufbau",
      "Druck",
      "Verteidigung",
    ]);
    expect(flattenEntries(viewer.sideProfileGroups)).toContain("Wall");
    expect(flattenEntries(viewer.sideProfileGroups)).toContain("F&E");
    expect(flattenEntries(viewer.functionSignalCounts)).toContain("breaker.");
  });

  it.each([
    ["standard_runner_umweg_uebers_archiv", "Archiv und Aufklärung"],
    ["standard_runner_restwert_express", "Werkstatt und Wiedereinbau"],
    ["standard_corp_noch_eine_tuer", "Reserve für das Wertungsfort"],
    ["standard_corp_zoll_oder_zunder", "Verdeckte Zugriffsfalle"],
  ])(
    "shows reviewed tactics only for the exact standard preview %s",
    (id, label) => {
      const listed = standardDeckCatalogData.decks.find(
        (d) => d.standardDeckId === id,
      )!;
      const deck = {
        ...editableDeckFromSnapshot("onr_origin_corp_ai_tag_ops_snapshot_v1"),
        deckId: `standard-preview:${id}`,
        side: listed.side,
        name: listed.name,
        identityCardId: listed.identityCardId,
        cards: listed.cards,
        formatProfileId: listed.formatProfileId,
      };
      const section = (current: typeof deck) =>
        expectAvailable(
          deckStrategyProfileViewerResponse(current),
        ).sideProfileGroups.find((g) => g.key === "deck-tactics");
      expect(section(deck)?.entries.some((entry) => entry.label === label)).toBe(true);
      expect(section({ ...deck, cards: [...deck.cards].reverse() })?.entries.some((entry) => entry.label === label)).toBe(true);
      const byId = createRuntimeCardsById();
      const changed = deck.cards.map((entry) => ({ ...entry }));
      const from = changed.findIndex((entry) => entry.quantity > 1 && byId[entry.cardId]?.type !== "agenda");
      const to = changed.findIndex((entry, index) => index !== from && entry.quantity < 3 && byId[entry.cardId]?.type !== "agenda");
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeGreaterThanOrEqual(0);
      changed[from]!.quantity -= 1;
      changed[to]!.quantity += 1;
      // Same name, same standard ID, same size, different actual list.
      expect(section({ ...deck, cards: changed })).toBeUndefined();
      expect(section({ ...deck, deckId: "private-copy" })).toBeUndefined();
      expect(section({ ...deck, name: "Andere Liste" })).toBeUndefined();
    },
  );

  it("explains reviewed Corp preferences only on the matching list", () => {
    const listed = standardDeckCatalogData.decks.find(
      (d) => d.standardDeckId === "standard_corp_trq16_a6_1",
    )!;
    const deck = {
      ...editableDeckFromSnapshot("onr_origin_corp_ai_tag_ops_snapshot_v1"),
      deckId: `standard-preview:${listed.standardDeckId}`,
      name: listed.name,
      identityCardId: listed.identityCardId,
      cards: listed.cards,
      formatProfileId: listed.formatProfileId,
    };
    function section(current: typeof deck) {
      return expectAvailable(
        deckStrategyProfileViewerResponse(current),
      ).sideProfileGroups.find((g) => g.key === "corp-playbook");
    }
    const strategy = section(deck);
    expect(strategy?.entries.map((e) => e.label)).toEqual([
      "Spielplan der KI",
      "Finanzierter Schutz",
      "Markentransfer",
      "Agenda-Auswahl",
      "Letzter Klick",
    ]);
    expect(strategy?.entries[1]?.value).toBe(
      "14 Mietkaufverträge und 9 kurze Agenden",
    );
    const automatic = section({ ...deck, deckId: "private-copy" });
    expect(automatic?.entries[0]?.value).toBe("Automatisch erkannt");
    expect(automatic?.entries).toHaveLength(3);
  });

  it("builds a dynamic Corp viewer with strategy scores and side profiles", () => {
    const response = deckStrategyProfileViewerResponse(
      editableDeckFromSnapshot("onr_origin_corp_ai_tag_ops_snapshot_v1"),
    );
    const viewer = expectAvailable(response);

    expect(viewer.runnerStrategicIntent).toBeUndefined();
    expect(
      viewer.strategies.some((strategy) =>
        strategy.strategyId.startsWith("corp."),
      ),
    ).toBe(true);
    expect(viewer.sideProfileGroups.map((section) => section.title)).toEqual([
      "ICE",
      "Wertung",
      "Wirtschaft",
      "Bestrafung",
      "Fernserver",
    ]);
    expect(flattenEntries(viewer.sideProfileGroups)).toContain("Tag-Quellen");
    expect(flattenEntries(viewer.sideProfileGroups)).toContain("Trace-Dichte");
    expect(viewer.strategies.map((strategy) => strategy.finalScore)).toEqual(
      [...viewer.strategies.map((strategy) => strategy.finalScore)].sort(
        (left, right) => right - left,
      ),
    );
  });

  it("adds a redacted Runner strategic intent view for Blink Pressure Rig", () => {
    const response = deckStrategyProfileViewerResponse(
      editableDeckFromBenchmarkSnapshot(
        "local_realistic_runner_blink_pressure_rig_snapshot_v1",
      ),
    );
    const viewer = expectAvailable(response);
    const intent = viewer.runnerStrategicIntent;
    if (!intent) throw new Error("Missing Runner strategic intent view");
    const sectionText = flattenEntries(intent.sections);
    const statusText = flattenEntries(intent.statusEntries);
    const evidenceText = flattenEntries(intent.evidence);
    const serializedIntent = JSON.stringify(intent);

    expect(statusText).toContain("Abgeleitete KI-Spielabsicht");
    expect(statusText).toContain("Laufzeitnahe Projektion");
    expect(sectionText).toContain("Agenda-Steal");
    expect(sectionText).toContain("Run-Event-Tempo");
    expect(sectionText).toContain("Breaker-Suche");
    expect(sectionText).toContain("Rig-Aufbau");
    expect(sectionText).toContain("Economy-Aufbau vor Druck");
    expect(sectionText).toContain("Zentraler Probe-/Access-Druck");
    expect(sectionText).toContain("Situativer Remote Contest");
    expect(sectionText).toContain("Riskante Universalbreaker-Coverage");
    expect(sectionText).toContain("HQ-Depletion-Muster");
    expect(sectionText).toContain("Bad-Publicity-Druckmuster");
    expect(sectionText).toContain("Dediziertes F&E-Multiaccess-Muster");
    expect(sectionText).toContain("Dediziertes HQ-Multiaccess-Muster");
    expect(evidenceText).toContain("Diagnostisches Deckprofil vorhanden");
    expect(evidenceText).toContain("Deckfähigkeiten vorhanden");
    expect(serializedIntent).not.toMatch(
      /local_realistic_runner_blink_pressure_rig_snapshot_v1|Blink Pressure Rig|onr_v1_|cardInstances|privatePayload|fullGameState/i,
    );
  });

  it("exposes anchor evidence, support evidence, gaps and legacy counts separately", () => {
    const evidenceResponse = deckStrategyProfileViewerResponse(
      editableDeckFromSnapshot("onr_origin_runner_ai_snapshot_v1"),
    );
    const evidenceViewer = expectAvailable(evidenceResponse);
    const gapResponse = deckStrategyProfileViewerResponse(
      editableDeckFromSnapshot("king_of_the_road_runner_ai_snapshot_v1"),
    );
    const gapViewer = expectAvailable(gapResponse);
    const evidenceText = JSON.stringify(evidenceViewer.evidenceGroups);

    expect(evidenceViewer.evidenceGroups.length).toBeGreaterThan(0);
    expect(evidenceText).toMatch(/anchorEvidence/);
    expect(evidenceText).toMatch(/supportEvidence/);
    expect(
      evidenceViewer.evidenceGroups.some(
        (group) => group.anchorEvidence.length > 0,
      ),
    ).toBe(true);
    expect(
      evidenceViewer.evidenceGroups.some(
        (group) => group.supportEvidence.length > 0,
      ),
    ).toBe(true);
    expect(gapViewer.strategies.some((strategy) => strategy.gapCount > 0)).toBe(
      true,
    );
    const legacyGroupTitles = gapViewer.legacySignalGroups.map(
      (group) => group.title,
    );
    expect(legacyGroupTitles).toEqual(
      expect.arrayContaining(["Alte Rollen", "Alte Planrollen"]),
    );
    expect(legacyGroupTitles.some((title) => title.includes("Legacy"))).toBe(
      false,
    );
  });

  it("does not expose planner, action-score or runtime-only fields", () => {
    const response = deckStrategyProfileViewerResponse(
      editableDeckFromSnapshot("onr_origin_corp_ai_snapshot_v1"),
    );
    expect(response.status).toBe("available");
    const serialized = JSON.stringify(response);

    expect(serialized).not.toMatch(
      /"(?:planWeights|actionScores|actionScore|legalActions|playerActions|stateHash|stateVersion|cardInstances|privatePayload|GameState)"\s*:/i,
    );
  });

  it("returns a non-crashing unavailable response for empty or malformed decks", () => {
    const emptyDeck = {
      ...editableDeckFromSnapshot("onr_origin_runner_ai_snapshot_v1"),
      cards: [],
    };

    expect(deckStrategyProfileViewerResponse(emptyDeck)).toMatchObject({
      status: "unavailable",
      reason: "Deck enthält keine Karten",
    });
    expect(
      deckStrategyProfileViewerResponse({ side: "unknown", cards: [] }),
    ).toMatchObject({
      status: "unavailable",
      reason: "Deckprofil konnte nicht berechnet werden",
    });
  });

  it("renders a partial AI006 profile without side-profile fields", () => {
    const profile: AiDeckStrategyProfile = {
      schemaVersion: "ai-deck-strategy-profile-v1",
      taskId: "AI006",
      deckId: "partial-runner",
      side: "runner",
      cardCount: 1,
      strategyScores: {
        "runner.rnd_pressure": {
          anchorScore: 70,
          supportScore: 20,
          finalScore: 50,
          anchorEvidence: [
            {
              cardId: 351,
              quantity: 1,
              source: "derivedStrategyAnchor",
              strategyId: "runner.rnd_pressure",
              reason: "test_anchor",
            },
          ],
          supportEvidence: [
            {
              cardId: 233,
              quantity: 1,
              source: "functionSignal",
              signal: "breaker.wall",
              reason: "support:breakerCoverage",
            },
          ],
          supportGaps: ["weak_sentry_coverage"],
          confidence: "medium",
        },
      },
      primaryStrategies: ["runner.rnd_pressure"],
      secondaryStrategies: [],
      functionSignalCounts: { "breaker.wall": 1 },
      legacySignalCounts: { "role:program": 1 },
      warnings: [],
      source: {
        mode: "ai_internal_strategy_profile",
        strategyGoals: "data/ai/strategy-goals-v1.json",
        activeHints: "effective-ai-hints:legacy-json+generated-card-spec-v1",
        plannerEffect: "strategic_intent_input",
      },
    };

    const viewer = buildDeckStrategyProfileViewer(
      profile,
      { name: "Partial Runner", deckHash: "fnv1a:test" },
      {
        deckId: "partial-runner",
        name: "Partial Runner",
        side: "runner",
      },
    );

    expect(viewer.sideProfileGroups).toEqual([]);
    expect(viewer.evidenceGroups[0]?.supportGaps).toMatchObject([
      {
        gapName: "weak_sentry_coverage",
        strategyId: "runner.rnd_pressure",
        tone: "warning",
      },
    ]);
  });
});

function editableDeckFromSnapshot(snapshotId: string): EditableDeck {
  const snapshot = snapshots.find(
    (candidate) => candidate.deckSnapshotId === snapshotId,
  );
  if (!snapshot) throw new Error(`Missing snapshot ${snapshotId}`);
  return editableDeckFromDeckSnapshot(snapshot);
}

function editableDeckFromBenchmarkSnapshot(snapshotId: string): EditableDeck {
  const snapshot = benchmarkSnapshots.find(
    (candidate) => candidate.deckSnapshotId === snapshotId,
  );
  if (!snapshot) throw new Error(`Missing benchmark snapshot ${snapshotId}`);
  return editableDeckFromDeckSnapshot(snapshot);
}

function editableDeckFromDeckSnapshot(snapshot: DeckSnapshot): EditableDeck {
  return {
    deckId: snapshot.sourceDeckId,
    deckVersion: snapshot.deckVersion,
    name: snapshot.name,
    side: snapshot.side,
    identityCardId: snapshot.identityCardId,
    cardPoolSnapshotId: snapshot.cardPoolSnapshotId,
    ...(snapshot.cardPoolVersion
      ? { cardPoolVersion: snapshot.cardPoolVersion }
      : {}),
    formatProfileId: snapshot.formatProfileId,
    ...(snapshot.formatProfileVersion
      ? { formatProfileVersion: snapshot.formatProfileVersion }
      : {}),
    cards: snapshot.cards.map((card) => ({
      cardId: card.cardId,
      quantity: card.quantity,
    })),
    createdAt: "2026-05-31T00:00:00.000Z",
    updatedAt: "2026-05-31T00:00:00.000Z",
  };
}

function expectAvailable(
  response: ReturnType<typeof deckStrategyProfileViewerResponse>,
) {
  expect(response.status).toBe("available");
  if (response.status !== "available") throw new Error(response.reason);
  return response.viewer;
}

function flattenEntries(
  value:
    | Array<{ entries: Array<{ label: string; value: string }> }>
    | Array<{ label: string; value: string }>,
): string {
  const entries =
    "entries" in (value[0] ?? {})
      ? (
          value as Array<{ entries: Array<{ label: string; value: string }> }>
        ).flatMap((section) => section.entries)
      : (value as Array<{ label: string; value: string }>);
  return entries.map((entry) => `${entry.label} ${entry.value}`).join("\n");
}
