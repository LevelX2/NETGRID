import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  basicInjectionRun,
  celeritineAutoInject,
  celeritineAutoInjectFixture,
} from "../../../tests/cards/celeritine-auto-inject/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows the distinct start and second-run repayment receipts in %s",
  (locale, messages) => {
    const f = celeritineAutoInjectFixture({
      credits: 0,
      tags: 2,
      installedCopies: 1,
    });
    const first = basicInjectionRun(f.state);
    expect(first.runner.credits).toBe(3);
    const once = applyChoice(first, "runner", "end");
    expect(once.runner.credits).toBe(0);
    expect(once.runner.grip).toEqual(f.state.runner.grip);
    const second = basicInjectionRun(once);
    expect(second.runner.credits).toBe(3);
    const runner = getPlayerView(second, "runner");
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const options of [
      runner.pendingChoice!,
      buildMatchPlayerOffer(runner).pendingChoice!,
    ]) {
      expect(options.options.map((o) => o.value).sort()).toEqual([
        "end",
        "pay",
      ]);
      expect(
        options.options
          .map((o) =>
            choiceOptionPresentationLabel(options, o, locale, catalog),
          )
          .every(Boolean),
      ).toBe(true);
    }
    const ended = applyChoice(second, "runner", "end");
    expect(ended.runner.credits).toBe(0);
    expect(ended.runner.grip.length).toBe(once.runner.grip.length - 1);
    expect(ended.runner.rig.hardware).toContain(f.injectors[0]!);
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const source =
      locale === "fr"
        ? listPublicCardViews().find(
            (c) => c.cardDefinitionId === celeritineAutoInject,
          )!.title
        : catalog[celeritineAutoInject]!.title;
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(ended, side);
      for (const [state, runNumber, damage] of [
        [first, 1, 0],
        [second, 2, 1],
      ] as const)
        expect(
          getPlayerView(state, side).publicEvents.at(-1)!.publicPayload,
        ).toMatchObject({
          runStartAdvanceSourceDefinitionIds: String(celeritineAutoInject),
          runStartAdvanceGrantedCredits: 3,
          runStartAdvanceRunNumber: runNumber,
          runStartAdvanceMeatDamageAtEnd: damage,
        });
      expect(
        getPlayerView(once, side).publicEvents.at(-1)!.publicPayload,
      ).toMatchObject({
        runCreditRepayment: {
          entries: [{ incident: 0, sourceDefinitionId: celeritineAutoInject, due: 3, paid: 3, meatDamage: null }],
        },
      });
      expect(
        getPlayerView(ended, side).publicEvents.at(-1)!.publicPayload,
      ).toMatchObject({
        runCreditRepayment: {
          entries: [{ incident: 0, sourceDefinitionId: celeritineAutoInject, due: 3, paid: 3, meatDamage: { amount: 1, cardsTrashed: 1, flatline: false } }],
        },
        damageCannotBePrevented: true,
      });
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.slice(-4)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const shown = accessibleCreditText(markup);
      for (const runNumber of [1, 2])
        expect(shown).toContain(
          t("runCreditAdvance", {
            source,
            runNumber,
            granted: 3,
            due: 3,
          }).replace(/\.$/u, ""),
        );
      expect(
        shown.split(
          t("runCreditRepayment", { source, paid: 3, due: 3 }).replace(
            /\.$/u,
            "",
          ),
        ),
      ).toHaveLength(3);
      expect(shown).toContain(
        t("runCreditRepaymentDamage", { amount: 1 }).replace(/\.$/u, ""),
      );
    }
  },
);
