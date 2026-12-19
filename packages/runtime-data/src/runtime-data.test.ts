import { describe, expect, it } from "vitest";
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
    expect(aiDeckPoolData.schemaVersion).toBeTruthy();
    expect(cardSetAiReadinessData.schemaVersion).toBeTruthy();
    expect(cardSpecAiHintsGeneratedData.schemaVersion).toBeTruthy();
    expect(strategyGoalsData.schemaVersion).toBeTruthy();
    expect(cardSupportAiSupportedData.schemaVersion).toBeTruthy();
    expect(deckFormatProfiles08Data.schemaVersion).toBeTruthy();
    expect(deckFormatProfiles130Data.schemaVersion).toBeTruthy();
    expect(deckSnapshots08Data.schemaVersion).toBeTruthy();
    expect(deckTemplates08Data.schemaVersion).toBeTruthy();
    expect(standardDeckCatalogData.schemaVersion).toBeTruthy();
    expect(standardDeckCurationData.schemaVersion).toBeTruthy();
    expect(standardDeckGuidesData.schemaVersion).toBeTruthy();
    expect(localizedDeCardSkinData.schemaVersion).toBeTruthy();
    expect(maintenanceWindowCardImageData.schemaVersion).toBe(
      "generated-set-card-images-v1",
    );
    expect(runnerPrepCardImageData.schemaVersion).toBe(
      "generated-card-images-v1",
    );
    expect(runnerPrepCardImageData.assetDirectory).toBe(
      "generated-runner-preps",
    );
    expect(runnerPrepCardImageData.cards).toHaveLength(80);
    expect(runnerProgramCardImageData.schemaVersion).toBe(
      "generated-card-images-v1",
    );
    expect(runnerProgramCardImageData.assetDirectory).toBe(
      "generated-runner-programs",
    );
    expect(runnerProgramCardImageData.cards).toHaveLength(105);
    expect(runnerHardwareCardImageData.schemaVersion).toBe(
      "generated-card-images-v1",
    );
    expect(runnerHardwareCardImageData.assetDirectory).toBe(
      "generated-runner-hardware",
    );
    expect(runnerHardwareCardImageData.cards).toHaveLength(40);
    expect(runnerResourceCardImageData.schemaVersion).toBe(
      "generated-card-images-v1",
    );
    expect(runnerResourceCardImageData.assetDirectory).toBe(
      "generated-runner-resources",
    );
    expect(runnerResourceCardImageData.cards).toHaveLength(66);
    expect(corporationIceCardImageData.schemaVersion).toBe(
      "generated-card-images-v1",
    );
    expect(corporationIceCardImageData.assetDirectory).toBe(
      "generated-corporation-ice",
    );
    expect(corporationIceCardImageData.cards).toHaveLength(106);
    expect(corporationNodeCardImageData.schemaVersion).toBe(
      "generated-card-images-v1",
    );
    expect(corporationNodeCardImageData.assetDirectory).toBe(
      "generated-corporation-nodes",
    );
    expect(corporationNodeCardImageData.cards).toHaveLength(56);
    expect(corporationAgendaCardImageData.schemaVersion).toBe(
      "generated-card-images-v1",
    );
    expect(corporationAgendaCardImageData.assetDirectory).toBe(
      "generated-corporation-agendas",
    );
    expect(corporationAgendaCardImageData.cards).toHaveLength(47);
    expect(corporationUpgradeCardImageData.schemaVersion).toBe(
      "generated-card-images-v1",
    );
    expect(corporationUpgradeCardImageData.assetDirectory).toBe(
      "generated-corporation-upgrades",
    );
    expect(corporationUpgradeCardImageData.cards).toHaveLength(44);
    expect(corporationOperationCardImageData.schemaVersion).toBe(
      "generated-card-images-v1",
    );
    expect(corporationOperationCardImageData.assetDirectory).toBe(
      "generated-corporation-operations",
    );
    expect(corporationOperationCardImageData.cards).toHaveLength(38);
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
    expect(releaseSnapshots08Data.snapshots).toEqual([]);
    expect(releaseTemplates08Data.templates).toEqual([]);
  });
});
