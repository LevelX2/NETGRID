import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  contortions,
  contortionsBeforeLabyrinth,
} from "../../../tests/cards/maze-of-contortions/fixture";
import {
  apply,
  setCardCounterForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows the conditional tax and actual break payment in %s",
  (locale, messages) => {
    const f = contortionsBeforeLabyrinth(1, 12);
    const triggered = apply(
      f.encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(triggered.run?.runRipBreakCostModifiers).toContainEqual(
      expect.objectContaining({
        sourceCardInstanceId: f.outerIce,
        sourceDefinitionId: contortions,
        amount: 1,
      }),
    );
    let state = apply(triggered, "runner", (a) => a.type === "continue_run");
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === f.ice,
    );
    for (let i = 0; i < 4; i++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    const offer = getPlayerView(state, "runner").legalActions.find(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    )!;
    expect(offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(3);
    const counterChanged = structuredClone(state);
    setCardCounterForTest(counterChanged, f.breaker, "rip", 0);
    setCardCounterForTest(counterChanged, f.secondBreaker, "rip", 0);
    const unmarked = getPlayerView(counterChanged, "runner").legalActions.find(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    )!;
    expect(unmarked.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(
      1,
    );
    const before = state;
    state = apply(state, "runner", (a) => a.actionId === offer.actionId);
    expect(state.runner.credits).toBe(before.runner.credits - 3);
    expect(state.run?.brokenSubroutineIndexes).toContain(
      Number(offer.payload?.subroutineIndex),
    );
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (s: typeof state) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
      const receipt = getPlayerView(state, side).publicEvents.at(
        -1,
      )?.publicPayload;
      expect(receipt).toMatchObject({
        breakSubroutineTotalCost: 3,
        breakSubroutineAdditionalCost: 2,
      });
      const activated = accessibleCreditText(render(triggered));
      expect(activated).toContain(cards[contortions]!.title);
      expect(activated).toContain(
        t("subroutine_set_run_rip_break_subroutine_cost_modifier", {
          amount: 1,
        }),
      );
      const payment = accessibleCreditText(render(state));
      expect(payment).toContain(
        t("breakCost", { amount: 3 }).replace(/\.$/u, ""),
      );
      expect(payment).toContain(
        t("breakSurcharge", { amount: 2 }).replace(/\.$/u, ""),
      );
    }
  },
);
