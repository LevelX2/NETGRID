import { validateFullCardImage } from "@netgrid/card-images/full-card-encoding";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { CardImageStore } from "@netgrid/card-images/runtime";
import {
  corporationNodeCardImageData,
  localizedDeCardSkinData,
} from "@netgrid/runtime-data/display-assets";
import {
  cardImageLanguage,
  fullCardImageAsset,
  hasFullCardImageEdition,
  localizedCardTitle,
} from "./card-image-manifest";
import { localCardImageUrl } from "../features/cards/card-image-service";
import { CardView } from "../features/cards/CardView";
import { DeckCardThumb } from "../features/decks/DeckCardThumb";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { lookupCardImage } from "./api/card-images/card-image-lookup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  fortFixture,
  apply,
  offered,
  assertReplay,
} from "../../../tests/maintenance-window/fort-strength-relay/fixture";
import {
  moveCorpCardToHq,
  scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

const cards = createRuntimeCardsById();
const entries = corporationNodeCardImageData.cards;
const messages = { de, en, fr };
const sha256 = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const repoFile = (file: string) => new URL(`../../../${file}`, import.meta.url);

describe("English old-set Nodes reuse existing artwork and frames", () => {
  it("binds exactly 56 native Nodes to canonical English text, unchanged German faces and original values", async () => {
    const expected = Object.values(cards).filter(
      (card) =>
        card.type === "asset" &&
        ["originalset-v1", "proteus", "classic"].includes(card.setId),
    );
    expect(entries).toHaveLength(56);
    expect(entries.map((c) => c.cardId).sort((a, b) => a - b)).toEqual(
      expected.map((c) => c.catalogCardId).sort((a, b) => a - b),
    );
    const personalRoot = await mkdtemp(
      path.join(tmpdir(), "netgrid-ice-images-"),
    );
    const personalStore = new CardImageStore({ root: personalRoot });
    try {
      for (const entry of entries) {
        const card = cards[entry.cardId]!;
        const german = localizedDeCardSkinData.cards.find(
          (c) => c.cardId === entry.cardId,
        )!;
        expect(entry.title).toEqual({
          en: card.title,
          de: card.localizations!.de!.title,
        });
        expect(entry.rulesTextSHA256).toBe(sha256(card.text));
        expect(entry.printedSpecSHA256).toBe(
          sha256(
            readFileSync(
              repoFile(
                `packages/cards/src/specs/${card.setId}/${entry.printingId}.card-spec.ts`,
              ),
            ),
          ),
        );
        expect(entry.printingId).toBe(card.printingId);
        expect(entry.subtypes).toEqual(card.subtypes);
        expect(entry.header).toEqual({
          rezCost: card.numeric.rezCost,
          trashCost: card.numeric.trashCost,
        });
        expect(entry.unique).toBe(card.subtypes.includes("unique"));
        expect(entry.frame.id).toBe(german.frameId);
        expect(entry.artwork.file).toBe(
          `data/card-assets/localized/de/${german.art}`,
        );
        expect(entry.artwork.sha256).toBe(
          sha256(readFileSync(repoFile(entry.artwork.file))),
        );
        expect(entry.existingGermanFace.sha256).toBe(
          sha256(readFileSync(repoFile(entry.existingGermanFace.file))),
        );
        expect(entry.en.layout.ruleFont).toBeGreaterThanOrEqual(28);
        expect(entry.en.layout.titleFont).toBeGreaterThanOrEqual(38);
        expect(entry.en.layout.bottom).toBeLessThanOrEqual(
          entry.en.layout.limit,
        );
        expect(cardImageLanguage(entry.cardId, "en")).toBe("en");
        expect(cardImageLanguage(entry.cardId, "de")).toBe("de");
        expect(cardImageLanguage(entry.cardId, "fr")).toBe("en");
        expect(hasFullCardImageEdition(entry.cardId, "en")).toBe(true);
        expect(hasFullCardImageEdition(entry.cardId, "de")).toBe(false);
        expect(localizedCardTitle(entry.cardId, "de")).toBe(entry.title.de);
        for (const sourcePreference of ["netgrid", "personal"] as const)
          for (const language of ["de", "en"] as const) {
            const url = localCardImageUrl(entry.cardId, {
              language,
              sourcePreference,
            })!;
            const result = await lookupCardImage(
              String(entry.cardId),
              new URL(url, "http://netgrid.local").href,
              { personalStore },
            );
            expect(result).toMatchObject({
              printingId: entry.printingId,
              kind: language === "en" ? "generated" : "localized_de",
            });
            if (language === "en") {
              expect(result!.relativePath).toBe(entry.en.file);
              expect(result!.contentHash).toBe(entry.en.sha256);
            } else expect(result!.relativePath).toBe(german.rendered.full);
            const bytes = readFileSync(result!.absolutePath);
            expect(sha256(bytes)).toBe(
              language === "en"
                ? entry.en.sha256
                : entry.existingGermanFace.sha256,
            );
            await validateFullCardImage(bytes);
          }
      }
    } finally {
      await rm(personalRoot, { recursive: true, force: true });
    }
  }, 30_000);

  it("renders deck and game faces in both languages without duplicate printed overlays, while unknown Nodes stays hidden", () => {
    for (const entry of entries)
      for (const cardLanguage of ["de", "en"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale="en" messages={en} timeZone="UTC">
            <CardImagePreferenceContext.Provider
              value={{
                cardLanguage,
                cardImageSourcePreference: "netgrid",
                showSetBadges: true,
              }}
            >
              <DeckCardThumb
                cardId={entry.cardId}
                title={entry.title.en}
                cardType="asset"
                rulesText="Already printed"
              />
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: entry.cardId,
                  title: entry.title.en,
                  type: "asset",
                  known: true,
                  setShortLabel: entry.sourceSetId,
                  rulesText: "Already printed",
                }}
                displayMode="placeholder"
              />
            </CardImagePreferenceContext.Provider>
          </IntlProvider>,
        );
        expect(
          html.match(new RegExp(`/api/card-images/${entry.cardId}\\?`, "g")),
        ).toHaveLength(2);
        expect(html).toContain(
          cardLanguage === "en" ? `v=${entry.en.sha256}` : "skin=de",
        );
        expect(html).not.toContain('class="cardImageSetBadge"');
        expect(html).not.toContain('class="cardTitle"');
        expect(html).not.toContain('class="cardRulesPreview"');
      }
    const hidden = renderToStaticMarkup(
      <IntlProvider locale="en" messages={en} timeZone="UTC">
        <CardView
          card={{ instanceId: "unknown", known: false }}
          hiddenSide="corp"
          displayMode="placeholder"
        />
      </IntlProvider>,
    );
    expect(hidden).not.toContain("/api/card-images/");
  });

  it("keeps corrupted registered English bindings fail-closed while the separate German edition remains valid", async () => {
    const entry = entries[0]!;
    const original = entry.en.file;
    try {
      entry.en.file = original.replace("-en-", "-de-");
      expect(fullCardImageAsset(entry.cardId, "en")).toBeUndefined();
      expect(
        localCardImageUrl(entry.cardId, { language: "en" }),
      ).toBeUndefined();
      await expect(
        lookupCardImage(
          String(entry.cardId),
          `http://netgrid.local/api/card-images/${entry.cardId}?source=netgrid`,
        ),
      ).resolves.toBeNull();
      const deUrl = localCardImageUrl(entry.cardId, { language: "de" })!;
      await expect(
        lookupCardImage(
          String(entry.cardId),
          new URL(deUrl, "http://netgrid.local").href,
        ),
      ).resolves.toMatchObject({ kind: "localized_de" });
    } finally {
      entry.en.file = original;
    }
  });

  it("uses native installations and rez events with DE/EN/FR chronicle text from both player views", () => {
    for (const entry of entries) {
      const localizations = cards[entry.cardId]!.localizations;
      if (!localizations?.de)
        throw Error("Missing canonical Node translation: " + entry.cardId);
      const fixture = fortFixture([], 622, [entry.cardId, 400]);
      const setup = fixture.corpMainState;
      scoreCorpAgendaForTest(setup, 400);
      const node = moveCorpCardToHq(setup, entry.cardId);
      const installed = apply(
        setup,
        offered(
          setup,
          "corp",
          (a) => a.type === "install_card" && a.source === node,
        ),
      );
      assertReplay(setup, installed);
      const rezOffers = getLegalActions(installed, "corp").filter(
        (a) => a.type === "rez_card" && a.source === node,
      );
      if (entry.cardId === 132) {
        expect(installed.cardInstances[node]!.rezzed).toBe(true);
        expect(rezOffers).toHaveLength(0);
      } else expect(rezOffers.length, entry.title.en).toBeGreaterThan(0);
      const outcomes = rezOffers.map((action) => {
        const result = apply(installed, action);
        assertReplay(installed, result);
        return result;
      });
      for (const viewer of ["corp", "runner"] as const) {
        const installEvent = getPlayerView(installed, viewer).publicEvents.at(
          -1,
        )!;
        expect(installEvent.type).toBe("install_card");
        expect(installEvent.publicPayload.cardDefinitionId).toBeUndefined();
        if (entry.cardId !== 132)
          for (const name of [entry.title.de, entry.title.en])
            expect(JSON.stringify(installEvent.publicPayload)).not.toContain(
              JSON.stringify(name),
            );
        const events = [
          { event: installEvent, publicName: entry.cardId === 132 },
          ...outcomes.map((state) => {
            const event = getPlayerView(state, viewer)
              .publicEvents.slice()
              .reverse()
              .find((e) => e.type === "rez_card");
            if (!event)
              throw Error("Missing native Node rez event: " + entry.cardId);
            expect(event.publicPayload.cardDefinitionId).toBe(entry.cardId);
            return { event, publicName: true };
          }),
        ];
        for (const { event, publicName } of events)
          for (const locale of ["de", "en", "fr"] as const)
            for (const cardLanguage of ["de", "en"] as const)
              for (const detailMode of ([112, 132, 520].includes(entry.cardId)
                ? ["simple", "full"]
                : ["simple"]) as ("simple" | "full")[]) {
                const html = renderToStaticMarkup(
                  <IntlProvider
                    locale={locale}
                    messages={messages[locale]}
                    timeZone="UTC"
                  >
                    <ChroniclePanel
                      events={[event]}
                      side={viewer}
                      cardDetailsById={{}}
                      cardPresentationsById={{
                        [entry.cardId]: {
                          title: entry.title.en,
                          type: "asset",
                          localizations,
                        },
                      }}
                      cardLanguage={cardLanguage}
                      displayMode="placeholder"
                      detailMode={detailMode}
                      onFocusCard={() => {}}
                    />
                  </IntlProvider>,
                );
                const visible = html.replace(/<[^>]*>/gu, "");
                const title = renderToStaticMarkup(
                  <>{entry.title[cardLanguage]}</>,
                );
                if (publicName) expect(visible).toContain(title);
                else
                  for (const name of [entry.title.de, entry.title.en])
                    expect(visible).not.toContain(
                      renderToStaticMarkup(<>{name}</>),
                    );
                if (event.type === "rez_card" && entry.cardId === 520) {
                  expect(visible).toMatch(/\b12\b/u);
                  expect(visible).toMatch(/\b1\b/u);
                  expect(visible).toMatch(
                    locale === "de"
                      ? /Agendapunkt/u
                      : locale === "en"
                        ? /agenda point/u
                        : /point de projet/u,
                  );
                  expect(visible).toMatch(
                    locale === "de"
                      ? /getrasht/u
                      : locale === "en"
                        ? /trashed/u
                        : /effacé/u,
                  );
                  expect(visible).toMatch(
                    locale === "de"
                      ? /Zahlungsverpflichtungen/u
                      : locale === "en"
                        ? /payment obligations/u
                        : /paiement/u,
                  );
                }
              }
      }
    }
  }, 60000);
});
