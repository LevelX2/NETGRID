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
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { CardImageStore } from "@netgrid/card-images/runtime";
import {
  corporationAgendaCardImageData,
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
  moveRunnerCardToGrip,
  putCorpCardOnTopOfRd,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

const cards = createRuntimeCardsById();
const entries = corporationAgendaCardImageData.cards;
const messages = { de, en, fr };
const sha256 = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const repoFile = (file: string) => new URL(`../../../${file}`, import.meta.url);

function visibleChronicle(
  event: PublicGameEvent,
  entry: (typeof entries)[number],
  side: Side,
  locale: keyof typeof messages,
  cardLanguage: "de" | "en",
  detailMode: "simple" | "full",
) {
  const localizations = cards[entry.cardId]!.localizations;
  if (!localizations?.de) throw Error("Missing canonical agenda translation");
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <ChroniclePanel
        events={[event]}
        side={side}
        cardDetailsById={{}}
        cardPresentationsById={{
          [entry.cardId]: {
            title: entry.title.en,
            type: "agenda",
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
}

describe("English old-set Agendas reuse existing artwork and frames", () => {
  it("binds exactly 47 native Agendas to canonical English text, unchanged German faces and original values", async () => {
    const expected = Object.values(cards).filter(
      (card) =>
        card.type === "agenda" &&
        ["originalset-v1", "proteus", "classic"].includes(card.setId),
    );
    expect(entries).toHaveLength(47);
    expect(entries.map((c) => c.cardId).sort((a, b) => a - b)).toEqual(
      expected.map((c) => c.catalogCardId).sort((a, b) => a - b),
    );
    const personalRoot = await mkdtemp(
      path.join(tmpdir(), "netgrid-agenda-images-"),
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
          advancementRequirement: card.numeric.advancementRequirement,
          points: card.numeric.agendaPoints,
        });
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

  it("renders deck and game faces in both languages without duplicate printed overlays, while unknown Agendas stays hidden", () => {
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
                cardType="agenda"
                rulesText="Already printed"
              />
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: entry.cardId,
                  title: entry.title.en,
                  type: "agenda",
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

  it("uses native install/advance/score actions with displayed names and actual points in DE/EN/FR from both views", () => {
    for (const entry of entries)
      for (const extra of entry.cardId === 426
        ? [0, 2]
        : entry.cardId === 65
          ? [0, 3]
          : entry.cardId === 66
            ? [0, 2]
            : [0]) {
        const localizations = cards[entry.cardId]!.localizations;
        if (!localizations?.de)
          throw Error("Missing canonical agenda translation");
        const fixture = fortFixture([], 622, [entry.cardId]);
        let state = fixture.corpMainState;
        state.corp.clicks = 30;
        state.corp.credits = 100;
        const agenda = moveCorpCardToHq(state, entry.cardId);
        const events = [];
        const beforeInstall = state;
        state = apply(
          state,
          offered(
            state,
            "corp",
            (a) => a.type === "install_card" && a.source === agenda,
          ),
        );
        assertReplay(beforeInstall, state);
        events.push({ state, type: "install_card", named: false });
        for (let i = 0; i < entry.header.advancementRequirement + extra; i++) {
          const before = state;
          state = apply(
            state,
            offered(
              state,
              "corp",
              (a) => a.type === "advance_card" && a.payload?.cardId === agenda,
            ),
          );
          assertReplay(before, state);
          if (i === 0)
            events.push({ state, type: "advance_card", named: false });
        }
        const before = state;
        state = apply(
          state,
          offered(
            state,
            "corp",
            (a) => a.type === "score_agenda" && a.payload?.cardId === agenda,
          ),
        );
        assertReplay(before, state);
        expect(state.corp.scoreArea).toContain(agenda);
        events.push({ state, type: "score_agenda", named: true });
        for (const record of events)
          for (const viewer of ["corp", "runner"] as const) {
            const event = getPlayerView(record.state, viewer)
              .publicEvents.slice()
              .reverse()
              .find((e) => e.type === record.type);
            if (!event)
              throw Error("Missing native agenda event: " + record.type);
            if (record.named)
              expect(event.publicPayload.cardDefinitionId).toBe(entry.cardId);
            else expect(event.publicPayload.cardDefinitionId).toBeUndefined();
            for (const locale of ["de", "en", "fr"] as const)
              for (const cardLanguage of ["de", "en"] as const)
                for (const detailMode of (record.named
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
                            type: "agenda",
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
                  if (record.named) expect(visible).toContain(title);
                  else
                    for (const name of [entry.title.de, entry.title.en])
                      expect(visible).not.toContain(
                        renderToStaticMarkup(<>{name}</>),
                      );
                  if (record.named && entry.cardId === 68)
                    expect(visible).toMatch(/\b7\b/u);
                  if (record.named && entry.cardId === 426 && extra === 2)
                    expect(visible).toMatch(/\b2\b/u);
                }
          }
      }
  }, 60000);

  it("renders native access, stealing and Theorem Proof's program/scoring alternatives without inventing points", () => {
    for (const entry of entries) {
      let state = toRunnerTurnFromCorpMain(
        fortFixture([], 622, [entry.cardId]).corpMainState,
      );
      state.runner.credits = 100;
      state.runner.clicks = 10;
      for (const id of [629, 630, 631]) moveRunnerCardToGrip(state, id);
      const source = putCorpCardOnTopOfRd(state, entry.cardId);
      state = apply(
        state,
        offered(
          state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === "rd",
        ),
      );
      const beforeAccess = state;
      state = apply(
        state,
        offered(state, "runner", (a) => a.type === "access_card"),
      );
      assertReplay(beforeAccess, state);
      if (entry.cardId === 63) expect(state.runner.tags).toBe(1);
      const records = [{ state, type: "access_card", result: "access" }];
      const beforeSteal = state;
      state = apply(
        state,
        offered(
          state,
          "runner",
          (a) =>
            a.type === "steal_agenda" &&
            (a.source === source || a.payload?.cardId === source),
        ),
      );
      assertReplay(beforeSteal, state);
      if (entry.cardId === 8) {
        expect(state.runner.scoreArea).not.toContain(source);
        expect(state.runner.rig.programs).toContain(source);
        records.push({ state, type: "steal_agenda", result: "program" });
        const beforeScore = state;
        state = apply(
          state,
          offered(
            state,
            "runner",
            (a) =>
              a.type === "activated_card_ability" &&
              a.payload?.cardId === source,
          ),
        );
        assertReplay(beforeScore, state);
        expect(state.runner.rig.programs).not.toContain(source);
        records.push({
          state,
          type: "activated_card_ability",
          result: "score",
        });
      } else {
        records.push({ state, type: "steal_agenda", result: "steal" });
      }
      expect(state.runner.scoreArea).toContain(source);
      if (entry.cardId === 62) expect(state.runner.credits).toBe(98);
      for (const record of records)
        for (const viewer of ["corp", "runner"] as const) {
          const event = getPlayerView(record.state, viewer)
            .publicEvents.slice()
            .reverse()
            .find((e) => e.type === record.type);
          if (!event)
            throw Error(`Missing native agenda event: ${record.type}`);
          const publiclyNamed = [
            "cardDefinitionId",
            "publicRevealDefinitionId",
            "ambushDefinitionId",
          ].some((key) => event.publicPayload[key] === entry.cardId);
          if (record.result !== "access") expect(publiclyNamed).toBe(true);
          for (const locale of ["de", "en", "fr"] as const)
            for (const language of ["de", "en"] as const)
              for (const detail of ["simple", "full"] as const) {
                const visible = visibleChronicle(
                  event,
                  entry,
                  viewer,
                  locale,
                  language,
                  detail,
                );
                const title = renderToStaticMarkup(
                  <>{entry.title[language]}</>,
                );
                if (publiclyNamed) expect(visible).toContain(title);
                else
                  for (const name of [entry.title.de, entry.title.en])
                    expect(visible).not.toContain(
                      renderToStaticMarkup(<>{name}</>),
                    );
                if (["steal", "score"].includes(record.result)) {
                  const points =
                    record.result === "score" ? 3 : entry.header.points;
                  expect(visible).toMatch(new RegExp(`\\b${points}\\b`, "u"));
                }
                if (record.result === "program") {
                  expect(visible).toContain("2 MU");
                  expect(visible).toMatch(/Programm|program|programme/u);
                  expect(visible).not.toMatch(
                    /3 Agendapunkte|3 agenda points|3 points de projet/u,
                  );
                }
                if (record.result === "access" && entry.cardId === 62)
                  expect(visible).toMatch(/\b2\b/u);
                if (record.result === "access" && entry.cardId === 63)
                  expect(visible).toMatch(/\b1\b/u);
              }
        }
    }
  }, 60000);
});
