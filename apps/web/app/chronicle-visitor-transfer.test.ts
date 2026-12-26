import { getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import {
  VISITOR_TRANSFER,
  afterRunnerTurn,
  operation,
  submit,
  visitorFixture,
} from "../../../tests/maintenance-window/visitor-transfer/fixture";
import { applyChoices } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";

const messages = { de, en, fr };

function verifyDisplay(
  state: GameState,
  offset: number,
  check: (
    items: ReturnType<typeof formatChronicleEvent>[],
    html: string,
    locale: keyof typeof messages,
  ) => void,
) {
  for (const viewer of ["corp", "runner"] as const) {
    const events = getPlayerView(state, viewer).publicEvents.slice(offset);
    for (const locale of ["de", "en", "fr"] as const) {
      const title = locale === "de" ? "Testtransfer" : "Test Transfer";
      const presentations = {
        [VISITOR_TRANSFER]: { title },
        541: { title: "Investment Firm" },
      };
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate;
      const items = events.map((event) =>
        formatChronicleEvent(event, viewer, {
          translate,
          cardPresentationsById: presentations,
        }),
      );
      const html = renderToStaticMarkup(
        createElement(IntlProvider, {
          locale,
          messages: messages[locale],
          timeZone: "UTC",
          onError: (error) => {
            throw error;
          },
          children: createElement(ChroniclePanel, {
            events,
            side: viewer,
            cardDetailsById: {},
            cardPresentationsById: presentations,
            displayMode: "text-card",
            detailMode: "simple",
            cardLanguage: "en",
            onFocusCard: () => {},
          }),
        }),
      );
      expect(html).toContain(title);
      for (const id of state.corp.hq) {
        expect(JSON.stringify(events)).not.toContain(id);
        expect(html).not.toContain(id);
      }
      check(items, html, locale);
    }
  }
}

vi.mock(
  "../../../packages/cards/src/specs/maintenance-window/mw_c690_security-pays.card-spec",
  async (importOriginal) => {
    const { transferOperation } =
      await import("../../../tests/maintenance-window/visitor-transfer/test-operation");
    return transferOperation(await importOriginal());
  },
);

describe("synthetic conditional transfer: public chronicle", () => {
  it("renders the source and both actual credit changes in DE/EN/FR for both players", () => {
    const initial = afterRunnerTurn(visitorFixture());
    const result = submit(initial, operation(initial)!);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.runner.credits).toBe(initial.runner.credits - 2);
    expect(result.state.corp.credits).toBe(initial.corp.credits + 2);
    verifyDisplay(result.state, initial.eventLog.length, (items, html) => {
      const item = items[0]!;
      expect(item.title).toMatch(/Runner.*2 (?:Credits|credits|crédits?)/u);
      expect(item.title).toMatch(/verloren|lost|perdu/u);
      expect(item.title).toMatch(/erhalten|gained|gagné|reçu/u);
      expect(item.title.match(/2 (?:Credits|credits|crédits?)/gu)).toHaveLength(
        2,
      );
      expect(item.actionUse?.clicks).toBe(1);
      expect(html).toMatch(/verloren|lost|perdu/u);
      expect(html).toMatch(/erhalten|gained|gagné|reçu/u);
    });
  });

  it.each([0, 1, 2])(
    "renders the pending gain and actual result when redirecting %i credits",
    (redirected) => {
      const initial = afterRunnerTurn(visitorFixture());
      const firm = addRezzedCorpRootForTest(
        initial,
        541,
        "r1",
        "visitor_transfer_chronicle",
      );
      const played = submit(initial, operation(initial)!);
      if (!played.ok) throw new Error(played.error.message);
      expect([played.state.corp.credits, played.state.runner.credits]).toEqual([
        0, 3,
      ]);
      const choosing = { de: /wählt/i, en: /choosing/i, fr: /choisit/i };
      verifyDisplay(
        played.state,
        initial.eventLog.length,
        (items, html, locale) => {
          expect(items[0]!.title).toMatch(choosing[locale]);
          expect(items[0]!.title).toMatch(
            /Runner.*2 (?:Credits|credits|crédits?)/u,
          );
          expect(items[0]!.title).toMatch(/verloren|lost|perdu/u);
          expect(html).toMatch(choosing[locale]);
          expect(html).toMatch(/verloren|lost|perdu/u);
        },
      );
      const state = applyChoices(played.state, "corp", [
        `redirect_${redirected}`,
      ]);
      expect(state.pendingChoice).toBeUndefined();
      expect([state.corp.credits, state.runner.credits]).toEqual([
        2 - redirected,
        3,
      ]);
      expect(state.cardInstances[firm]!.counters?.recurring_credit ?? 0).toBe(
        redirected * 2,
      );
      expect(
        state.eventLog.at(-1)!.publicPayload.creditGainReplacement,
      ).toMatchObject({
        resolved: {
          sourceDefinitionId: VISITOR_TRANSFER,
          requestedCredits: 2,
          poolCredits: 2 - redirected,
          redirectedCredits: redirected,
          hostedCredits: redirected * 2,
        },
      });
      verifyDisplay(state, initial.eventLog.length, (items, html, locale) => {
        expect(items).toHaveLength(2);
        expect(items[1]!.title).not.toMatch(choosing[locale]);
        expect(items[1]!.title).not.toMatch(/verloren|lost|perdu/u);
        expect(items[1]!.title).toContain(String(2 - redirected));
        if (redirected > 0) {
          expect(items[1]!.title).toContain(String(redirected * 2));
          expect(items[1]!.title).toContain("Investment Firm");
        }
        expect(html).toContain("Investment Firm");
        expect(html).not.toMatch(choosing[locale]);
        expect(html).toMatch(/verloren|lost|perdu/u);
        expect(html).not.toMatch(
          /Entscheidung beantwortet|choice resolved|choix résolu/i,
        );
      });
    },
  );
});
