import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  blackballFixture,
  blackball,
} from "../../../tests/cards/blackball/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "reports public start income and paid return for both sides in %s",
  (locale, messages) => {
    const f = blackballFixture();
    const gone = apply(
      f.state,
      "corp",
      (a) => a.source === f.blackballId && a.type === "trigger_ability",
    );
    expect(gone.corp.credits).toBe(f.state.corp.credits - 5);
    expect(gone.corp.clicks).toBe(f.state.corp.clicks - 1);
    expect(gone.runner.grip).toContain(f.blackballId);
    expect(gone.runner.rig.resources).not.toContain(f.blackballId);
    expect(gone.runner.heap).not.toContain(f.blackballId);
    f.state.corp.clicks = 0;
    const paid = apply(f.state, "corp", (a) => a.type === "end_turn");
    expect(paid.runner.credits).toBe(f.state.runner.credits + 2);
    expect(paid.corp.credits).toBe(f.state.corp.credits);
    expect(paid.runner.rig.resources).toContain(f.blackballId);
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
    for (const side of ["corp", "runner"] as const)
      for (const [state, amount] of [
        [gone, 5],
        [paid, 2],
      ] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        if (state === gone)
          expect(event.publicPayload).toMatchObject({
            corpReturnedRunnerResourceDefinitionId: blackball,
            corpResourceReturnCost: 5,
          });
        else
          expect(event.publicPayload.resolvedEffects).toContainEqual(
            expect.objectContaining({
              kind: "gain_credits",
              side: "runner",
              sourceDefinitionId: blackball,
              amount: 2,
            }),
          );
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={[event]}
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
        const plain = accessibleCreditText(html);
        expect(plain).toContain(cards[blackball]!.title);
        if (state === gone)
          expect(plain).toContain(
            t("corpPaidRunnerResourceReturn", {
              target: cards[blackball]!.title,
              amount,
            }),
          );
        else
          expect(plain).toMatch(
            new RegExp("(?:^|\\D)" + amount + "\\s+(?:credit|crédit)s?", "iu"),
          );
      }
  },
);
