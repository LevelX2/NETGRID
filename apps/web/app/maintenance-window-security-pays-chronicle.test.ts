import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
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
import { accessibleCreditText } from "../test-utils/markup";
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
function creditAmount(amount: number) {
  return new RegExp(`\\b${amount}\\s+(?:Credits?|credits?|crédits?)\\b`, "iu");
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
        const gain = bonus ? 4 : 2;
        expect(state.corp.credits).toBe(before.corp.credits + gain);
        expect(items[0]!.title).toMatch(creditAmount(gain));
        expect(accessibleCreditText(html)).toMatch(creditAmount(gain));
        expect(items[0]!.title).not.toMatch(/ausgeführt|resolved|résolu/);
      });
    },
  );
  it.each([
    [false, 0, 0],
    [true, 0, 0],
    [true, 2, 0],
    [true, 4, 0],
    [true, 0, 2],
  ] as const)(
    "reports one gain with unrezzed ICE %s, redirection %i and debt %i",
    (bonus, redirect, debt) => {
      const { state: before, source, firm } = fixture(bonus, true);
      const gain = bonus ? 4 : 2;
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
      expect(state.corp.credits).toBe(before.corp.credits);
      const archiveIndex = state.corp.archives
        .filter((id) => state.cardInstances[id]!.faceup)
        .indexOf(source);
      expect(archiveIndex).toBeGreaterThanOrEqual(0);
      const sourceRef = `archives-${archiveIndex + 1}`;
      const opened = {
        choiceId: state.pendingChoice!.choiceId,
        requestedCredits: gain,
        sourceDefinitionId: 690,
        sourceCardInstanceId: sourceRef,
      };
      expect(
        state.eventLog.at(-1)!.publicPayload.creditGainReplacement,
      ).toMatchObject({ opened });
      expect(
        getPlayerView(state, "runner").publicEvents.at(-1)!.publicPayload
          .creditGainReplacement,
      ).toMatchObject({ opened });
      expect(
        getPlayerView(state, "corp").publicEvents.at(-1)!.publicPayload
          .creditGainReplacement,
      ).toMatchObject({
        opened: { ...opened, sourceCardInstanceId: source },
      });
      verifyDisplay(state, before.eventLog.length, (_items, html, locale) => {
        expect(html).toMatch(
          { de: /wählt/i, en: /choosing/i, fr: /choisit/i }[locale],
        );
        expect(html).toContain("Investment Firm");
        expect(accessibleCreditText(html)).toMatch(creditAmount(gain));
      });
      state = applyChoices(state, "corp", ["redirect_" + redirect]);
      expect(state.pendingChoice).toBeUndefined();
      const net = gain - redirect - debt;
      expect(
        state.eventLog.at(-1)!.publicPayload.creditGainReplacement,
      ).toMatchObject({
        resolved: {
          requestedCredits: gain,
          poolCredits: net,
          interceptedCredits: debt,
          redirectedCredits: redirect,
          hostedCredits: redirect * 2,
        },
      });
      expect(state.corp.credits).toBe(before.corp.credits + net);
      expect(state.cardInstances[firm!]!.counters?.recurring_credit ?? 0).toBe(
        redirect * 2,
      );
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
          expect(items[0]!.title).toMatch(creditAmount(gain));
          expect(items[0]!.title).toContain("Investment Firm");
          expect(items).toHaveLength(2);
          expect(items[1]!.title).not.toMatch(choosing);
          expect(items[1]!.title).toMatch(creditAmount(net));
          if (debt > 0) {
            expect(items[1]!.title).toMatch(creditAmount(debt));
            expect(html).toMatch(/Kreditschuld|credit debt|dette/);
          }
          expect(items.map((item) => item.title).join(" ")).not.toMatch(
            /Entscheidung beantwortet|choice resolved|choix résolu/i,
          );
          expect(
            events.every((e) => !withChroniclePresentationForTest(e, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))),
          ).toBe(true);
          expect(html).not.toMatch(choosing);
          expect(accessibleCreditText(html)).toMatch(creditAmount(net));
          expect(html).toContain("Investment Firm");
          if (redirect)
            expect(accessibleCreditText(html)).toMatch(
              creditAmount(redirect * 2),
            );
        },
      );
    },
  );
});
