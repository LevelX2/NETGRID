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
import type { LegalAction } from "@netgrid/shared";
import { CardImageStore } from "@netgrid/card-images/runtime";
import {
  corporationUpgradeCardImageData,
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
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

const cards = createRuntimeCardsById();
const entries = corporationUpgradeCardImageData.cards;
const messages = { de, en, fr };
const sha256 = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const repoFile = (file: string) => new URL(`../../../${file}`, import.meta.url);

describe("English old-set Upgrades reuse existing artwork and frames", () => {
  it("binds exactly 44 native Upgrades to canonical English text, unchanged German faces and original values", async () => {
    const expected = Object.values(cards).filter(
      (card) =>
        card.type === "upgrade" &&
        ["originalset-v1", "proteus", "classic"].includes(card.setId),
    );
    expect(entries).toHaveLength(44);
    expect(entries.map((c) => c.cardId).sort((a, b) => a - b)).toEqual(
      expected.map((c) => c.catalogCardId).sort((a, b) => a - b),
    );
    const personalRoot = await mkdtemp(
      path.join(tmpdir(), "netgrid-upgrade-images-"),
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

  it("renders deck and game faces in both languages without duplicate printed overlays, while unknown Upgrades stays hidden", () => {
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
                cardType="upgrade"
                rulesText="Already printed"
              />
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: entry.cardId,
                  title: entry.title.en,
                  type: "upgrade",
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

  it("uses native installation and rez results, including mandatory rezzes and Pavit's last-ICE window, in DE/EN/FR", () => {
    for (const entry of entries) {
      const localizations = cards[entry.cardId]!.localizations;
      if (!localizations?.de)
        throw Error("Missing canonical upgrade translation");
      const setup = fortFixture([], 491, [entry.cardId]).corpMainState;
      setup.corp.credits = 100;
      setup.corp.clicks = 20;
      const source = moveCorpCardToHq(setup, entry.cardId);
      const installed = apply(
        setup,
        offered(
          setup,
          "corp",
          (a) => a.type === "install_card" && a.source === source,
        ),
      );
      assertReplay(setup, installed);
      const automatic = installed.cardInstances[source]!.rezzed;
      const records = [
        { state: installed, type: "install_card", named: automatic },
      ];
      if (entry.cardId === 127) {
        let run = structuredClone(installed);
        const zone = run.cardInstances[source]!.zone;
        if (zone.side !== "corp" || zone.zone !== "serverRoot")
          throw Error("Pavit must be installed in a fort");
        putCorpIceOnServer(run, zone.serverId, 491);
        run = toRunnerTurnFromCorpMain(run);
        for (const [side, predicate] of [
          [
            "runner",
            (a: LegalAction) =>
              a.type === "start_run" && a.payload?.serverId === zone.serverId,
          ],
          ["corp", (a: LegalAction) => a.type === "decline_rez"],
          ["runner", (a: LegalAction) => a.type === "continue_run"],
          [
            "corp",
            (a: LegalAction) => a.type === "rez_card" && a.source === source,
          ],
        ] as const) {
          const before = run;
          run = apply(run, offered(run, side, predicate));
          assertReplay(before, run);
        }
        expect(run.pendingChoice?.source).toContain("fort_hq_replacement");
        records.push({ state: run, type: "rez_card", named: true });
      } else {
        const offers = getLegalActions(installed, "corp").filter(
          (a) => a.type === "rez_card" && a.source === source,
        );
        expect(offers.length).toBe(automatic ? 0 : 1);
        for (const action of offers) {
          const result = apply(installed, action);
          assertReplay(installed, result);
          records.push({ state: result, type: "rez_card", named: true });
        }
      }
      for (const record of records)
        for (const viewer of ["corp", "runner"] as const) {
          const event = getPlayerView(record.state, viewer)
            .publicEvents.slice()
            .reverse()
            .find((e) => e.type === record.type);
          if (!event)
            throw Error(
              `Missing native Upgrade event: ${entry.cardId}/${record.type}`,
            );
          if (!record.named) {
            expect(event.publicPayload.cardDefinitionId).toBeUndefined();
            for (const name of [entry.title.de, entry.title.en])
              expect(JSON.stringify(event.publicPayload)).not.toContain(
                JSON.stringify(name),
              );
          }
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
                      events={[event]}
                      side={viewer}
                      cardDetailsById={{}}
                      cardPresentationsById={{
                        [entry.cardId]: {
                          title: entry.title.en,
                          type: "upgrade",
                          localizations,
                        },
                      }}
                      cardLanguage={cardLanguage}
                      displayMode="placeholder"
                      detailMode={detailMode}
                      onFocusCard={() => {}}
                    />
                  </IntlProvider>,
                ).replace(/<[^>]*>/gu, "");
                if (record.named)
                  expect(visible).toContain(
                    renderToStaticMarkup(<>{entry.title[cardLanguage]}</>),
                  );
                else
                  for (const name of [entry.title.de, entry.title.en])
                    expect(visible).not.toContain(
                      renderToStaticMarkup(<>{name}</>),
                    );
              }
        }
    }
  }, 60000);
});
