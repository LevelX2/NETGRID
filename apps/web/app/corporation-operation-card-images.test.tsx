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
import { getPublicCardView } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { CardImageStore } from "@netgrid/card-images/runtime";
import {
  corporationOperationCardImageData,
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
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  apply,
  assertReplay,
} from "../../../tests/maintenance-window/fort-strength-relay/fixture";
import {
  corporationOperationFixture,
  resolveOperationChoices,
} from "../../../tests/card-images/corporation-operation-fixture";

const cards = createRuntimeCardsById();
const entries = corporationOperationCardImageData.cards;
const messages = { de, en, fr };
const sha256 = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const repoFile = (file: string) => new URL(`../../../${file}`, import.meta.url);

describe("English old-set Operations reuse existing artwork and frames", () => {
  it("binds exactly 38 native Operations to canonical English text, unchanged German faces and original values", async () => {
    const expected = Object.values(cards).filter(
      (card) =>
        card.type === "operation" &&
        ["originalset-v1", "proteus", "classic"].includes(card.setId),
    );
    expect(entries).toHaveLength(38);
    expect(entries.map((c) => c.cardId).sort((a, b) => a - b)).toEqual(
      expected.map((c) => c.catalogCardId).sort((a, b) => a - b),
    );
    const personalRoot = await mkdtemp(
      path.join(tmpdir(), "netgrid-operation-images-"),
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
        const cost = card.playCost;
        if (cost === null) throw Error("Missing printed operation cost");
        expect(entry.header).toEqual({
          playCost: cost.kind === "fixed" ? cost.credits : "X",
        });
        expect(entry.header.playCost).toBe(german.playCost);
        const flavor = getPublicCardView(entry.cardId)!.flavorText;
        if (flavor !== undefined)
          expect(entry).toMatchObject({
            flavorText: flavor,
            flavorTextSHA256: sha256(flavor),
          });
        else expect(Object.hasOwn(entry, "flavorText")).toBe(false);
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

  it("renders deck and game faces in both languages without duplicate printed overlays, while unknown Operations stays hidden", () => {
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
                cardType="operation"
                rulesText="Already printed"
              />
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: entry.cardId,
                  title: entry.title.en,
                  type: "operation",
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
  it("distinguishes both native trace resource targets in the card action menu in DE/EN/FR", () => {
    for (const hidden of [false, true]) {
      const fixture = corporationOperationFixture(111, hidden);
      const view = getPlayerView(fixture.state, "corp");
      expect(fixture.plays).toHaveLength(2);
      for (const locale of ["de", "en", "fr"] as const) {
        const labels = fixture.plays.map((action) =>
          boardCardActionLabel(view, action, undefined, locale),
        );
        const list = fixture.plays.map((action) =>
          runAwareActionButtonLabel(view, action, undefined, locale),
        );
        expect(new Set(labels).size).toBe(2);
        expect(new Set(list).size).toBe(2);
        if (hidden)
          for (const label of [...labels, ...list]) {
            expect(label).toMatch(/#1|#2|n°1|n°2/u);
            for (const id of fixture.resources) {
              expect(label).not.toContain(id);
              expect(label).not.toContain(
                cards[fixture.state.cardInstances[id]!.definitionId]!.title,
              );
            }
          }
      }
    }
  });

  it("plays all 38 Operations natively and renders choices and outcomes in DE/EN/FR from both views", () => {
    const presentations = Object.fromEntries(
      Object.values(cards).map((card) => [
        card.catalogCardId,
        {
          title: card.title,
          type: card.type,
          ...(card.localizations === undefined
            ? {}
            : { localizations: card.localizations }),
        },
      ]),
    );
    for (const entry of entries) {
      const fixture = corporationOperationFixture(entry.cardId);
      if (entry.cardId === 111) {
        expect(fixture.plays).toHaveLength(2);
        expect(new Set(fixture.plays.map((a) => a.actionId)).size).toBe(2);
        expect(
          fixture.plays.map((a) => a.payload?.traceSuccessTargetCardId).sort(),
        ).toEqual([...fixture.resources].sort());
      }
      const variants =
        entry.cardId === 511
          ? fixture.plays
          : [104, 107, 111].includes(entry.cardId)
            ? fixture.plays.slice(0, 2)
            : fixture.plays.slice(0, 1);
      for (const action of variants) {
        const played = apply(fixture.state, action);
        assertReplay(fixture.state, played);
        const traceVariants = [108, 110, 111, 495, 496].includes(entry.cardId)
          ? [false, true]
          : [false];
        for (const runnerWins of traceVariants) {
          const chain = [
            played,
            ...resolveOperationChoices(played, runnerWins),
          ];
          for (const state of chain)
            for (const viewer of ["corp", "runner"] as const) {
              const events = getPlayerView(state, viewer).publicEvents.slice(
                fixture.state.eventLog.length,
              );
              const play = events.find((e) => e.type === "play_operation");
              expect(play?.publicPayload.cardDefinitionId).toBe(entry.cardId);
              for (const locale of ["de", "en", "fr"] as const)
                for (const cardLanguage of ["de", "en"] as const)
                  for (const detailMode of ["simple", "full"] as const) {
                    const visible = renderToStaticMarkup(
                      <IntlProvider
                        locale={locale}
                        messages={messages[locale]}
                        timeZone="UTC"
                      >
                        <ChroniclePanel
                          events={events}
                          side={viewer}
                          cardDetailsById={{}}
                          cardPresentationsById={presentations}
                          cardLanguage={cardLanguage}
                          displayMode="placeholder"
                          detailMode={detailMode}
                          onFocusCard={() => {}}
                        />
                      </IntlProvider>,
                    ).replace(/<[^>]*>/gu, "");
                    expect(visible).toContain(
                      renderToStaticMarkup(<>{entry.title[cardLanguage]}</>),
                    );
                    expect(visible).not.toMatch(
                      /Chronicle\.[A-Za-z]|\[missing/gu,
                    );
                    if (entry.cardId === 493) expect(visible).toMatch(/\b9\b/u);
                    if (entry.cardId === 502) expect(visible).toMatch(/\b3\b/u);
                  }
            }
          if (entry.cardId === 111) {
            const result = chain.at(-1)!;
            const success = result.eventLog
              .slice(fixture.state.eventLog.length)
              .reverse()
              .find((e) => typeof e.publicPayload.traceSuccessful === "boolean")
              ?.publicPayload.traceSuccessful;
            expect(typeof success).toBe("boolean");
            const target = action.payload!.traceSuccessTargetCardId;
            expect(
              result.runner.rig.resources.includes(
                target as (typeof fixture.resources)[number],
              ),
            ).toBe(!success);
          }
        }
      }
    }
  }, 120000);
});
