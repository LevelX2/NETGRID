import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  netMatrix,
  netMatrixFixture,
} from "../../../tests/cards/net-matrix-technology/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "2 Credits zahlen oder den Run beenden",
    "Run beenden",
    "2 Credits zahlen",
    "Bei 2 Tags",
    "Runner zahlt 2",
    "Runner beendet den Run",
  ],
  [
    "en",
    en,
    "Pay 2 credits or end the run",
    "End the run",
    "Pay 2 credits",
    "2 tags require 2",
    "Runner pays 2",
    "Runner ends the run",
  ],
  [
    "fr",
    fr,
    "Payer 2 crédits ou terminer le piratage",
    "Terminer le piratage",
    "Payer 2 crédits",
    "2 tags imposent 2",
    "Runner paie 2",
    "Runner termine le piratage",
  ],
] as const)(
  "renders the scored agenda toll and actual pay/end outcomes for both sides in %s",
  (locale, messages, prompt, end, pay, offer, paid, aborted) => {
    const f = netMatrixFixture({ credits: 2, tags: 2 });
    const started = apply(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    const runnerView = getPlayerView(started, "runner");
    for (const choice of [
      runnerView.pendingChoice!,
      buildMatchPlayerOffer(runnerView).pendingChoice!,
    ]) {
      expect(choicePromptPresentationLabel(choice, locale)).toBe(prompt);
      expect(
        choice.options.map((option) =>
          choiceOptionPresentationLabel(choice, option, locale),
        ),
      ).toEqual([pay, end]);
    }
    const yes = applyChoice(started, "runner", "pay");
    const no = applyChoice(started, "runner", "end");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["runner", "corp"] as const)
      for (const [result, expected] of [
        [yes, paid],
        [no, aborted],
      ] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(result, side).publicEvents.slice(-2)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const displayed = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
        expect(displayed).toContain(cards[netMatrix]!.title);
        expect(displayed).toContain(expected);
        expect(displayed).toContain(offer);
        expect(displayed).not.toContain(f.brazenId);
        if (result === yes) expect(html).toContain('data-credit-amount="2"');
      }
  },
);
