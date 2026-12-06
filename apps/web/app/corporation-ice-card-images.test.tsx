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
  corporationIceCardImageData,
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
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

const cards = createRuntimeCardsById();
const entries = corporationIceCardImageData.cards;
const messages = { de, en, fr };
const sha256 = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const repoFile = (file: string) => new URL(`../../../${file}`, import.meta.url);

describe("English old-set ICE reuse existing artwork and frames", () => {
  it("binds exactly 106 native ICE to canonical English text, unchanged German faces and original values", async () => {
    const expected = Object.values(cards).filter(
      (card) =>
        card.type === "ice" &&
        ["originalset-v1", "proteus", "classic"].includes(card.setId),
    );
    expect(entries).toHaveLength(106);
    expect(entries.map((c) => c.cardId).sort((a, b) => a - b)).toEqual(
      expected.map((c) => c.catalogCardId).sort((a, b) => a - b),
    );
    expect(
      entries.filter((c) => c.header.strength === "X").map((c) => c.cardId),
    ).toEqual([78, 83]);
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
        expect(entry.strengthModel).toEqual(card.strengthModel);
        expect(entry.header).toEqual({
          rezCost: card.numeric.rezCost,
          strength:
            card.strengthModel.kind === "paid_x" ? "X" : card.numeric.strength,
        });
        expect(entry.frame.id).toBe(german.frameId);
        expect(entry.frame.subtype).toBe(german.frameSubtype);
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

  it("renders deck and game faces in both languages without duplicate printed overlays, while unknown ICE stays hidden", () => {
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
                cardType="ice"
                rulesText="Already printed"
              />
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: entry.cardId,
                  title: entry.title.en,
                  type: "ice",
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

  it("keeps native installations hidden and renders every native rez variant in DE/EN/FR from both views", () => {
    for (const entry of entries) {
      const localizations = cards[entry.cardId]!.localizations;
      if (!localizations?.de)
        throw Error(`Missing canonical ICE localization: ${entry.cardId}`);
      const fixture = fortFixture([], entry.cardId, [400]);
      const setup = fixture.corpMainState;
      scoreCorpAgendaForTest(setup, 400);
      const ice = moveCorpCardToHq(setup, entry.cardId);
      const installed = apply(
        setup,
        offered(
          setup,
          "corp",
          (a) =>
            a.type === "install_card" &&
            a.source === ice &&
            a.payload?.serverId === "hq",
        ),
      );
      assertReplay(setup, installed);
      for (const viewer of ["corp", "runner"] as const) {
        const event = getPlayerView(installed, viewer).publicEvents.at(-1)!;
        expect(event.type).toBe("install_card");
        expect(event.publicPayload.cardDefinitionId).toBeUndefined();
        for (const name of [entry.title.de, entry.title.en])
          expect(JSON.stringify(event.publicPayload)).not.toContain(
            `"${name}"`,
          );
      }
      const runnerTurn = toRunnerTurnFromCorpMain(installed);
      const approach = apply(
        runnerTurn,
        offered(
          runnerTurn,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        ),
      );
      const rezOffers = getLegalActions(approach, "corp").filter(
        (a) => a.type === "rez_ice" && a.source === ice,
      );
      expect(rezOffers.length, entry.title.en).toBeGreaterThan(0);
      for (const action of rezOffers) {
        const result = apply(approach, action);
        assertReplay(approach, result);
        expect(result.cardInstances[ice]!.rezzed).toBe(true);
        for (const viewer of ["corp", "runner"] as const) {
          const event = getPlayerView(result, viewer)
            .publicEvents.slice()
            .reverse()
            .find((e) => e.type === "rez_ice")!;
          expect(event.publicPayload.cardDefinitionId).toBe(entry.cardId);
          for (const locale of ["de", "en", "fr"] as const)
            for (const cardLanguage of ["de", "en"] as const) {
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
                        type: "ice",
                        localizations,
                      },
                    }}
                    cardLanguage={cardLanguage}
                    displayMode="placeholder"
                    detailMode="simple"
                    onFocusCard={() => {}}
                  />
                </IntlProvider>,
              );
              expect(html.replace(/<[^>]*>/gu, "")).toContain(
                renderToStaticMarkup(<>{entry.title[cardLanguage]}</>),
              );
            }
        }
      }
    }
  }, 60000);
});
