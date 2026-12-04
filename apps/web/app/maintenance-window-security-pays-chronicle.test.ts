import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { describe, expect, it } from "vitest";
import {
  apply,
  applyChoices,
  onrV1Game,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
function fixture(bonus: boolean, replacement = false) {
  const state = apply(
    onrV1Game("security-pays-chronicle"),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.corp.credits = 5;
  const source = addCorpCardToHqForTest(state, 690, "security_pays_chronicle");
  if (bonus) {
    const ice = addRezzedCorpIceForTest(state, 465, "hq", "private_ice");
    state.cardInstances[ice]!.rezzed = false;
    state.cardInstances[ice]!.faceup = false;
  }
  const firm = replacement
    ? addRezzedCorpRootForTest(state, 541, "r1", "investment_firm")
    : undefined;
  return { state, source, firm };
}
function verifyDisplay(
  state: GameState,
  offset: number,
  check: (
    items: ReturnType<typeof formatChronicleEvent>[],
    html: string,
    locale: keyof typeof messages,
    events: PublicGameEvent[],
  ) => void,
) {
  for (const locale of ["de", "en", "fr"] as const) {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const title =
      locale === "de" ? "Sicherheit zahlt sich aus" : "Security Pays";
    const cards = { 690: { title }, 541: { title: "Investment Firm" } };
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side).publicEvents.slice(offset);
      const items = events.map((event) =>
        formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
          turnSide: "corp",
          omitTurnActorPrefix: true,
        }),
      );
      const rendered = renderToStaticMarkup(
        createElement(IntlProvider, {
          locale,
          messages: messages[locale],
          timeZone: "UTC",
          onError: (error) => {
            throw error;
          },
          children: createElement(ChroniclePanel, {
            events,
            side,
            cardDetailsById: {},
            cardPresentationsById: cards,
            displayMode: "text-card",
            detailMode: "simple",
            cardLanguage: "en",
            onFocusCard: () => {},
          }),
        }),
      );
      expect(rendered).toContain(title);
      expect(JSON.stringify(events)).not.toContain("private_ice");
      expect(rendered).not.toContain("private_ice");
      check(items, rendered, locale, events);
    }
  }
}

describe("Security Pays chronicle", () => {
  it.each([false, true])(
    "reports actual gains with unrezzed ICE: %s",
    (bonus) => {
      const { state: before, source } = fixture(bonus);
      const state = apply(
        before,
        "corp",
        (a) => a.type === "play_operation" && a.source === source,
      );
      verifyDisplay(state, before.eventLog.length, (items, html) => {
        expect(items[0]!.title).toContain("4");
        expect(html).toContain("4");
        if (bonus) expect(items[0]!.title).toContain("1");
        expect(items[0]!.title).not.toMatch(/ausgeführt|resolved|résolu/);
      });
    },
  );
  it.each([
    [0, 0, 0],
    [2, 0, 0],
    [4, 1, 0],
    [0, 0, 2],
  ])(
    "reports replacement opening, %i/%i redirection, debt %i and real results",
    (first, second, debt) => {
      const { state: before, source, firm } = fixture(true, true);
      if (debt > 0)
        before.actionEconomy = {
          ...before.actionEconomy,
          corpCreditForfeitDebt: { remaining: debt },
        };
      let state = apply(
        before,
        "corp",
        (a) => a.type === "play_operation" && a.source === source,
      );
      expect(state.corp.credits).toBe(4);
      expect(
        state.eventLog.at(-1)!.publicPayload.creditGainReplacement,
      ).toEqual({
        opened: {
          choiceId: state.pendingChoice!.choiceId,
          requestedCredits: 4,
          sourceDefinitionId: 690,
          sourceCardInstanceId: source,
        },
      });
      state = applyChoices(state, "corp", [`redirect_${first}`]);
      expect(
        state.eventLog.at(-1)!.publicPayload.creditGainReplacement,
      ).toMatchObject({
        resolved: {
          requestedCredits: 4,
          poolCredits: 4 - first - debt,
          interceptedCredits: debt,
          redirectedCredits: first,
          hostedCredits: first * 2,
        },
        opened: {
          requestedCredits: 1,
          sourceDefinitionId: 690,
          sourceCardInstanceId: source,
        },
      });
      state = applyChoices(state, "corp", [`redirect_${second}`]);
      expect(state.corp.credits).toBe(9 - first - second - debt);
      expect(state.cardInstances[firm!]!.counters?.recurring_credit ?? 0).toBe(
        (first + second) * 2,
      );
      expect(
        state.eventLog.at(-1)!.publicPayload.creditGainReplacement,
      ).toMatchObject({
        resolved: {
          requestedCredits: 1,
          poolCredits: 1 - second,
          redirectedCredits: second,
          hostedCredits: second * 2,
        },
      });
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      expect(
        replayEvents(before, state.eventLog.slice(before.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
      verifyDisplay(
        state,
        before.eventLog.length,
        (items, html, locale, events) => {
          const choosing = { de: /wählt/i, en: /choosing/i, fr: /choisit/i }[
            locale
          ];
          expect(items[0]!.title).toMatch(choosing);
          expect(items[0]!.title).toContain("4");
          expect(items[0]!.title).toContain("Investment Firm");
          expect(items[1]!.title).toMatch(choosing);
          expect(items[1]!.title).toContain(String(4 - first - debt));
          if (debt > 0) {
            expect(items[1]!.title).toContain(String(debt));
            expect(html).toMatch(/Kreditschuld|credit debt|dette/);
          }
          expect(items[2]!.title).toContain(String(1 - second));
          expect(items[2]!.title).not.toMatch(choosing);
          expect(items.map((item) => item.title).join(" ")).not.toMatch(
            /Entscheidung beantwortet|choice resolved|choix résolu/i,
          );
          expect(
            events.every((e) => !shouldSuppressChronicleEventItem(e)),
          ).toBe(true);
          expect(html).toMatch(choosing);
          expect(html).toContain("Investment Firm");
          const redirect = first > 0 || second > 0;
          if (redirect)
            expect(html).toContain(String(Math.max(first, second) * 2));
        },
      );
    },
  );
});
