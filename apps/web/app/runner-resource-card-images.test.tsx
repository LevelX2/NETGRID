import { markupText } from "../test-utils/markup";
import { expectDeckAndGameSetSymbols } from "../test-utils/printed-card-face";
import { validateFullCardImage } from "@netgrid/card-images/full-card-encoding";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { runnerResourceCardImageData } from "@netgrid/runtime-data/display-assets";
import {
  cardImageLanguage,
  fullCardImageAsset,
  localizedCardTitle,
} from "./card-image-manifest";
import { localCardImageUrl } from "../features/cards/card-image-service";
import { CardView } from "../features/cards/CardView";
import { DeckCardThumb } from "../features/decks/DeckCardThumb";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { lookupCardImage } from "./api/card-images/card-image-lookup";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  ChroniclePanel,
  chronicleContextByEventId,
} from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  fortFixture,
  assertReplay,
} from "../../../tests/maintenance-window/fort-strength-relay/fixture";
import {
  moveRunnerCardToGrip,
  scoreRunnerAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

const cards = createRuntimeCardsById();
const messages = { de, en, fr };

function nativeInstallations(cardId: number) {
  const fixture = fortFixture([], 622, [], [cardId]);
  if (cardId === 368) {
    const agenda = Object.values(fixture.state.cardInstances).find(
      (instance) => cards[instance.definitionId]?.type === "agenda",
    );
    if (!agenda) throw Error("Missing agenda for additional install cost");
    scoreRunnerAgendaForTest(fixture.state, agenda.definitionId);
  }
  const source = moveRunnerCardToGrip(fixture.state, cardId);
  const hidden = cards[cardId]!.subtypes.includes("hidden");
  if (cardId === 367) {
    expect(
      getLegalActions(fixture.state, "runner").some(
        (a) => a.type === "install_card" && a.source === source,
      ),
    ).toBe(false);
    if (!fixture.state.runnerTurnFlags)
      throw Error("Missing runner turn flags");
    fixture.state.runnerTurnFlags.successfulHqRunThisTurn = true;
  }
  const offers = getLegalActions(fixture.state, "runner").filter(
    (action) => action.type === "install_card" && action.source === source,
  );
  expect(offers.length).toBeGreaterThan(0);
  return offers.map((action) => {
    const result = applyAction(fixture.state, {
      matchId: fixture.state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: fixture.state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.runner.rig.resources).toContain(source);
    assertReplay(fixture.state, result.state);
    expect(
      getPlayerView(result.state, "runner").own.rig?.some(
        (c) => c.known && c.definitionId === cardId,
      ),
    ).toBe(true);
    if (hidden) {
      const rig = getPlayerView(result.state, "corp").opponent.rig;
      if (!rig) throw Error("Missing opponent rig");
      const concealed = rig.filter((c) => !c.known);
      expect(concealed).toHaveLength(1);
      expect(concealed[0]!.definitionId).toBeUndefined();
    }
    const visibleEvent = (viewer: "runner" | "corp"): PublicGameEvent => {
      const event = getPlayerView(result.state, viewer).publicEvents.at(-1);
      if (event?.type !== "install_card")
        throw Error(`Missing native installation event: ${cardId}/${viewer}`);
      if (hidden) {
        expect(event.publicPayload.hiddenRunnerResourceInstall).toBe(true);
        const plain = formatChronicleEvent(event, viewer);
        expect(plain.title).toContain("eine verdeckte Ressource installiert");
        expect(plain.visibility).toBe("redacted");
        for (const key of [
          "cardDefinitionId",
          "title",
          "sourceDefinitionId",
          "sourceTitle",
        ])
          expect(event.publicPayload[key]).toBeUndefined();
      } else expect(event.publicPayload.cardDefinitionId).toBe(cardId);
      return event;
    };
    return {
      runner: visibleEvent("runner"),
      corp: visibleEvent("corp"),
      hidden,
    };
  });
}
describe("old-set Resource cards are complete bilingual NETGRID faces", () => {
  it("covers exactly the 66 registered Resource cards and serves both actual image editions", async () => {
    const expected = Object.values(cards).filter(
      (c) =>
        ["originalset-v1", "proteus", "classic"].includes(c.setId) &&
        c.type === "resource",
    );
    expect(
      runnerResourceCardImageData.cards
        .map((c) => c.cardId)
        .sort((a, b) => a - b),
    ).toEqual(expected.map((c) => c.catalogCardId).sort((a, b) => a - b));
    expect(expected).toHaveLength(66);
    expect(expected.filter((c) => c.subtypes.includes("hidden"))).toHaveLength(
      18,
    );
    expect(expected.filter((c) => c.subtypes.includes("unique"))).toHaveLength(
      8,
    );
    for (const entry of runnerResourceCardImageData.cards) {
      const card = cards[entry.cardId]!;
      expect(entry.printingId).toBe(card.printingId);
      expect(entry.subtypes).toEqual(card.subtypes);
      expect(entry.unique).toBe(card.subtypes.includes("unique"));
      expect(entry.header).toEqual({
        installCost: card.numeric.installCost,
      });
      expect(entry.title).toEqual({
        en: card.title,
        de: card.localizations!.de!.title,
        fr: card.localizations?.fr?.title ?? card.title,
      });
      const artwork = readFileSync(
        new URL(
          `../../../data/card-assets/runner-resources/${entry.artwork.file}`,
          import.meta.url,
        ),
      );
      expect(createHash("sha256").update(artwork).digest("hex")).toBe(
        entry.artwork.sha256,
      );
      for (const language of ["de", "en"] as const) {
        const face = entry[language];
        expect(cardImageLanguage(entry.cardId, language)).toBe(language);
        expect(fullCardImageAsset(entry.cardId, language)).toMatchObject({
          printingId: entry.printingId,
          file: face.file,
          sha256: face.sha256,
        });
        const url = localCardImageUrl(entry.cardId, { language })!;
        const result = await lookupCardImage(
          String(entry.cardId),
          new URL(url, "http://netgrid.local").href,
        );
        expect(result).toMatchObject({
          kind: "generated",
          printingId: entry.printingId,
          relativePath: face.file,
          contentHash: face.sha256,
          versioned: true,
        });
        const bytes = readFileSync(result!.absolutePath);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(
          face.sha256,
        );
        await validateFullCardImage(bytes);
        expect(face.layout.ruleFont).toBeGreaterThanOrEqual(28);
        expect(face.layout.titleFont).toBeGreaterThanOrEqual(38);
        expect(face.layout.bottom).toBeLessThanOrEqual(face.layout.limit);
      }
      expect(cardImageLanguage(entry.cardId, "fr")).toBe("fr");
      expect(localizedCardTitle(entry.cardId, "de")).toBe(entry.title.de);
    }
  }, 30_000);
  it("shows one set symbol per face without duplicating printed frames or names", () => {
    for (const entry of runnerResourceCardImageData.cards)
      for (const cardLanguage of ["de", "en"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale="de" messages={de} timeZone="UTC">
            <CardImagePreferenceContext.Provider
              value={{
                cardLanguage,
                cardImageSourcePreference: "netgrid",
                showSetBadges: true,
              }}
            >
              <DeckCardThumb
                setId={entry.sourceSetId}
                cardId={entry.cardId}
                title={entry.title.en}
                cardType="resource"
                rulesText="Already printed"
              />
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: entry.cardId,
                  title: entry.title.en,
                  type: "resource",
                  known: true,
                  setId: entry.sourceSetId,
                  rulesText: "Already printed",
                }}
                displayMode="placeholder"
              />
            </CardImagePreferenceContext.Provider>
          </IntlProvider>,
        );
        const images = html.match(/<img\b[^>]*>/g) ?? [];
        expect(images).toHaveLength(2);
        for (const image of images) {
          expect(image).toContain(`/api/card-images/${entry.cardId}?`);
          expect(image).toContain(`v=${entry[cardLanguage].sha256}`);
        }
        expectDeckAndGameSetSymbols(html, entry.sourceSetId);
        expect(html).not.toContain('class="cardTitle"');
        expect(html).not.toContain('class="cardRulesPreview"');
      }
  });
  it("uses native installation variants and displayed names in every UI language and both player views", () => {
    for (const entry of runnerResourceCardImageData.cards)
      for (const installation of nativeInstallations(entry.cardId))
        for (const locale of ["de", "en", "fr"] as const)
          for (const cardLanguage of ["de", "en"] as const)
            for (const viewer of ["runner", "corp"] as const) {
              const event = installation[viewer];
              const translate = createTranslator({
                locale,
                messages: messages[locale],
                namespace: "Chronicle",
              }) as unknown as ChronicleTranslate;
              const localizations = cards[entry.cardId]?.localizations;
              if (!localizations?.de)
                throw Error(
                  `Missing canonical Resource translation: ${entry.cardId}`,
                );
              const context = chronicleContextByEventId(
                [event],
                {},
                {
                  cardLanguage,
                  cardPresentationsById: {
                    [entry.cardId]: {
                      title: entry.title.en,
                      type: "resource",
                      localizations,
                    },
                  },
                  translate,
                },
              )[event.eventId]!;
              const result = formatChronicleEvent(event, viewer, {
                ...context,
                translate,
              });
              if (installation.hidden) {
                expect(result.visibility).toBe("redacted");
                expect(result.cardDefinitionId).toBeUndefined();
                expect(result.cardTitle).toBeUndefined();
                const serialized = JSON.stringify(result);
                for (const name of [entry.title.de, entry.title.en])
                  expect(serialized).not.toContain(name);
                expect(result.title).toMatch(
                  locale === "de"
                    ? /Ressource|Resource/u
                    : locale === "fr"
                      ? /ressource/iu
                      : /resource/iu,
                );
              } else {
                expect(result.cardTitle).toBe(entry.title[cardLanguage]);
                expect(result.title).toContain(entry.title[cardLanguage]);
              }
              if ([186, 380, 386].includes(entry.cardId))
                for (const detailMode of ["simple", "full"] as const) {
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
                            type: "resource",
                            localizations,
                          },
                        }}
                        cardLanguage={cardLanguage}
                        displayMode="text-card"
                        detailMode={detailMode}
                        onFocusCard={() => {}}
                      />
                    </IntlProvider>,
                  );
                  const visibleText = markupText(html);
                  if (installation.hidden) {
                    expect(visibleText).toMatch(
                      locale === "de"
                        ? /verdeckte Ressource/u
                        : locale === "fr"
                          ? /ressource installée face cachée/u
                          : /hidden resource/u,
                    );
                    for (const name of [entry.title.de, entry.title.en])
                      expect(visibleText).not.toContain(name);
                  } else {
                    expect(visibleText).toContain(entry.title[cardLanguage]);
                    expect(visibleText).toMatch(/\b12\b/u);
                  }
                }
            }
  }, 60000);
});
