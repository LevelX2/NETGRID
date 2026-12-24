import { describe, expect, it } from "vitest";
import chrysalidMatrixCardImageDataSource from "../../../data/card-assets/chrysalid-matrix/cards.images.json";
import repeatIntrusionPatternsCardImageDataSource from "../../../data/card-assets/repeat-intrusion-patterns/cards.images.json";
import maintenanceWindowCardImageDataSource from "../../../data/card-assets/maintenance-window/cards.images.json";
import corporationOperationCardImageDataSource from "../../../data/card-assets/corporation-operations/cards.images.json";
import corporationUpgradeCardImageDataSource from "../../../data/card-assets/corporation-upgrades/cards.images.json";
import corporationAgendaCardImageDataSource from "../../../data/card-assets/corporation-agendas/cards.images.json";
import corporationNodeCardImageDataSource from "../../../data/card-assets/corporation-nodes/cards.images.json";
import corporationIceCardImageDataSource from "../../../data/card-assets/corporation-ice/cards.images.json";
import runnerResourceCardImageDataSource from "../../../data/card-assets/runner-resources/cards.images.json";
import runnerHardwareCardImageDataSource from "../../../data/card-assets/runner-hardware/cards.images.json";
import runnerProgramCardImageDataSource from "../../../data/card-assets/runner-programs/cards.images.json";
import runnerPrepCardImageDataSource from "../../../data/card-assets/runner-preps/cards.images.json";
import localizedDeCardSkinDataSource from "../../../data/card-assets/localized/de/cards.de.json";
import standardDeckGuidesDataSource from "../../../data/decks/standard-deck-guides-2.0.0.json";
import standardDeckCurationDataSource from "../../../data/decks/standard-deck-curation-2026-07-18.json";
import standardDeckCatalogDataSource from "../../../data/decks/standard-deck-catalog-1.0.0.json";
import deckTemplates08DataSource from "../../../data/decks/deck-templates-0.8.json";
import deckSnapshots08DataSource from "../../../data/decks/deck-snapshots-0.8.json";
import deckFormatProfiles130DataSource from "../../../data/decks/deck-format-profiles-1.3.0.json";
import deckFormatProfiles08DataSource from "../../../data/decks/deck-format-profiles-0.8.json";
import cardSupportAiSupportedDataSource from "../../../data/scenarios/card-support-ai-supported-current.json";
import strategyGoalsDataSource from "../../../data/ai/strategy-goals-v1.json";
import cardSpecAiHintsGeneratedDataSource from "../../../data/ai/card-spec-ai-hints-generated.json";
import cardSetAiReadinessDataSource from "../../../data/ai/card-set-ai-readiness-v1.json";
import aiDeckPoolDataSource from "../../../data/ai/ai-deck-pool-1.1.0.json";
import { aiDeckPoolData } from "./ai-deck-pool";
import { cardSetAiReadinessData } from "./card-set-ai-readiness";
import { cardSpecAiHintsGeneratedData } from "./card-spec-ai-hints";
import { cardSupportAiSupportedData } from "./card-support";
import {
  deckFormatProfiles08Data,
  deckFormatProfiles130Data,
} from "./deck-format-profiles";
import { deckSnapshots08Data, deckTemplates08Data } from "./legacy-demo-decks";
import {
  standardDeckCatalogData,
  standardDeckCurationData,
  standardDeckGuidesData,
} from "./standard-decks";
import {
  localizedDeCardSkinData,
  maintenanceWindowCardImageData,
  repeatIntrusionPatternsCardImageData,
  chrysalidMatrixCardImageData,
  runnerPrepCardImageData,
  runnerProgramCardImageData,
  runnerHardwareCardImageData,
  runnerResourceCardImageData,
  corporationIceCardImageData,
  corporationNodeCardImageData,
  corporationAgendaCardImageData,
  corporationUpgradeCardImageData,
  corporationOperationCardImageData,
} from "./display-assets";
import {
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
} from "./product-default-decks";
import {
  deckFormatProfiles08Data as releaseProfiles08Data,
  deckSnapshots08Data as releaseSnapshots08Data,
  deckTemplates08Data as releaseTemplates08Data,
} from "./release-deck-fixtures";
import { strategyGoalsData } from "./strategy-goals";

describe("product runtime data authority", () => {
  it("points product defaults at curated standard snapshots", () => {
    const activeDecks = standardDeckCatalogData.decks.filter(
      (deck) => deck.status === "active",
    );
    expect(
      activeDecks.find(
        (deck) =>
          `standard_${deck.standardDeckId}_${deck.version}` ===
          PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
      ),
    ).toMatchObject({
      standardDeckId: "standard_runner_bit_denial_lock",
      side: "runner",
    });
    expect(
      activeDecks.find(
        (deck) =>
          `standard_${deck.standardDeckId}_${deck.version}` ===
          PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
      ),
    ).toMatchObject({
      standardDeckId: "standard_corp_cheap_bag_tricks",
      side: "corp",
    });
  });

  it("exports the complete explicitly classified product data set", () => {
    const datasets = [
      ["aiDeckPoolData", aiDeckPoolData, aiDeckPoolDataSource],
      [
        "cardSetAiReadinessData",
        cardSetAiReadinessData,
        cardSetAiReadinessDataSource,
      ],
      [
        "cardSpecAiHintsGeneratedData",
        cardSpecAiHintsGeneratedData,
        cardSpecAiHintsGeneratedDataSource,
      ],
      ["strategyGoalsData", strategyGoalsData, strategyGoalsDataSource],
      [
        "cardSupportAiSupportedData",
        cardSupportAiSupportedData,
        cardSupportAiSupportedDataSource,
      ],
      [
        "deckFormatProfiles08Data",
        deckFormatProfiles08Data,
        deckFormatProfiles08DataSource,
      ],
      [
        "deckFormatProfiles130Data",
        deckFormatProfiles130Data,
        deckFormatProfiles130DataSource,
      ],
      ["deckSnapshots08Data", deckSnapshots08Data, deckSnapshots08DataSource],
      ["deckTemplates08Data", deckTemplates08Data, deckTemplates08DataSource],
      [
        "standardDeckCatalogData",
        standardDeckCatalogData,
        standardDeckCatalogDataSource,
      ],
      [
        "standardDeckCurationData",
        standardDeckCurationData,
        standardDeckCurationDataSource,
      ],
      [
        "standardDeckGuidesData",
        standardDeckGuidesData,
        standardDeckGuidesDataSource,
      ],
      [
        "localizedDeCardSkinData",
        localizedDeCardSkinData,
        localizedDeCardSkinDataSource,
      ],
    ] as const;
    for (const [name, loaded, source] of datasets) {
      expect(loaded.schemaVersion, name).toBeTruthy();
      expect(loaded, name).toEqual(source);
    }

    const setImages = [
      [
        "maintenance-window",
        maintenanceWindowCardImageData,
        maintenanceWindowCardImageDataSource,
      ],
      [
        "repeat-intrusion-patterns",
        repeatIntrusionPatternsCardImageData,
        repeatIntrusionPatternsCardImageDataSource,
      ],
      [
        "chrysalid-matrix",
        chrysalidMatrixCardImageData,
        chrysalidMatrixCardImageDataSource,
      ],
    ] as const;
    for (const [setId, loaded, source] of setImages) {
      expect(loaded.schemaVersion, setId).toBe("generated-set-card-images-v1");
      expect(loaded.setId, setId).toBe(setId);
      expect(loaded, setId).toEqual(source);
    }

    // These are card-type collections spanning multiple sets, not closed set
    // inventories. Keep the established minimum and require every current
    // source identity and all its recorded variants, allowing future additions.
    const familyImages = [
      [
        "generated-runner-preps",
        runnerPrepCardImageData,
        runnerPrepCardImageDataSource,
        80,
      ],
      [
        "generated-runner-programs",
        runnerProgramCardImageData,
        runnerProgramCardImageDataSource,
        105,
      ],
      [
        "generated-runner-hardware",
        runnerHardwareCardImageData,
        runnerHardwareCardImageDataSource,
        40,
      ],
      [
        "generated-runner-resources",
        runnerResourceCardImageData,
        runnerResourceCardImageDataSource,
        66,
      ],
      [
        "generated-corporation-ice",
        corporationIceCardImageData,
        corporationIceCardImageDataSource,
        106,
      ],
      [
        "generated-corporation-nodes",
        corporationNodeCardImageData,
        corporationNodeCardImageDataSource,
        56,
      ],
      [
        "generated-corporation-agendas",
        corporationAgendaCardImageData,
        corporationAgendaCardImageDataSource,
        47,
      ],
      [
        "generated-corporation-upgrades",
        corporationUpgradeCardImageData,
        corporationUpgradeCardImageDataSource,
        44,
      ],
      [
        "generated-corporation-operations",
        corporationOperationCardImageData,
        corporationOperationCardImageDataSource,
        38,
      ],
    ] as const;
    for (const [directory, loaded, source, minimum] of familyImages) {
      expect(loaded.schemaVersion, directory).toBe("generated-card-images-v1");
      expect(loaded.assetDirectory, directory).toBe(directory);
      expect(loaded.cards.length, directory).toBeGreaterThanOrEqual(minimum);
      const identity = (card: { cardId: number; printingId: string }) =>
        `${card.cardId}:${card.printingId}`;
      const byIdentity = (
        left: { cardId: number; printingId: string },
        right: { cardId: number; printingId: string },
      ) => identity(left).localeCompare(identity(right));
      expect(new Set(loaded.cards.map(identity)).size, directory).toBe(
        loaded.cards.length,
      );
      expect([...loaded.cards].sort(byIdentity), directory).toEqual(
        [...source.cards].sort(byIdentity),
      );
    }
  });

  it("binds all three localized faces to their printing, illustration and content hashes", () => {
    const data = maintenanceWindowCardImageData;
    expect(data.setId).toBe("maintenance-window");
    expect(data.imageFormat).toBe("full_card");
    expect(data.frameSHA256).toMatch(/^[a-f0-9]{64}$/);
    expect(data.cards.length).toBeGreaterThan(0);
    expect(new Set(data.cards.map((c) => c.cardId)).size).toBe(
      data.cards.length,
    );
    expect(new Set(data.cards.map((c) => c.printingId)).size).toBe(
      data.cards.length,
    );
    const sourceFields = ["artworkSHA256", "artifactHash"] as const;
    for (const card of data.cards) {
      expect(card.cardId).toBeGreaterThan(0);
      // The publisher records either the raw artwork or the Studio artifact.
      const sources = sourceFields.filter((field) =>
        Object.hasOwn(card, field),
      );
      expect(sources, card.printingId).toHaveLength(1);
      expect(card[sources[0]!], card.printingId).toMatch(/^[a-f0-9]{64}$/);
      for (const language of ["de", "en", "fr"] as const) {
        const asset = card[language];
        expect(card.title[language].trim()).not.toBe("");
        expect(asset.sha256).toMatch(/^[a-f0-9]{64}$/);
        expect(asset.file).toBe(
          `generated-maintenance-window/${card.printingId}-${language}-${asset.sha256.slice(0, 16)}.webp`,
        );
      }
    }
  });

  it("provides release substitutions without legacy demo decks", () => {
    expect(
      releaseProfiles08Data.profiles.map((profile) => profile.profileId),
    ).toEqual(["local-demo-v0.8"]);
    expect(releaseProfiles08Data.profiles).toEqual(
      deckFormatProfiles08DataSource.profiles.filter(
        (profile) => profile.profileId === "local-demo-v0.8",
      ),
    );
    expect(releaseSnapshots08Data.snapshots).toEqual([]);
    expect(releaseTemplates08Data.templates).toEqual([]);
  });
});
