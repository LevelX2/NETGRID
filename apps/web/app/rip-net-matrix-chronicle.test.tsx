import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { actionPresentationText } from "../i18n/action-presentation";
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
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "renders the scored agenda toll and actual pay/end outcomes for both sides in %s",
  (locale, messages) => {
    const f = netMatrixFixture({ credits: 2, tags: 2 });
    const started = apply(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    expect(started.pendingChoice?.sourceCardInstanceId).toBe(f.sources[0]);
    expect(started.run?.successful).toBe(false);
    expect(started.runner.credits).toBe(f.state.runner.credits);
    const runnerView = getPlayerView(started, "runner");
    for (const choice of [
      runnerView.pendingChoice!,
      buildMatchPlayerOffer(runnerView).pendingChoice!,
    ]) {
      expect(choicePromptPresentationLabel(choice, locale)).toBe(
        actionPresentationText(locale, "choiceScoredRunStartTagToll", {
          credits: 2,
        }),
      );
      expect(choice.options.map((option) => option.value).sort()).toEqual([
        "end",
        "pay",
      ]);
      for (const option of choice.options) {
        expect(option.metadata?.creditCost).toBe(2);
        expect(choiceOptionPresentationLabel(choice, option, locale)).toBe(
          actionPresentationText(
            locale,
            option.value === "pay"
              ? "choiceScoredRunStartTagTollPay"
              : "choiceScoredRunStartTagTollEnd",
            { credits: 2 },
          ),
        );
      }
    }
    const yes = applyChoice(started, "runner", "pay");
    const no = applyChoice(started, "runner", "end");
    expect(yes.runner.credits).toBe(started.runner.credits - 2);
    expect(yes.run?.successful).toBe(true);
    expect(yes.pendingChoice).toBeUndefined();
    expect(no.runner.credits).toBe(started.runner.credits);
    expect(no.run).toBeUndefined();
    expect(no.runner.scoreArea).not.toContain(f.brazenId);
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
    for (const side of ["runner", "corp"] as const)
      for (const [result, status] of [
        [yes, "paid"],
        [no, "ended"],
      ] as const) {
        const events = getPlayerView(result, side).publicEvents.slice(-2);
        const offered = events.find(
          (e) => e.publicPayload.scoredRunStartTollStatus === "offered",
        )?.publicPayload;
        const resolved = events.find(
          (e) => e.publicPayload.scoredRunStartTollStatus === status,
        )?.publicPayload;
        expect(offered).toMatchObject({
          scoredRunStartTollSourceDefinitionId: netMatrix,
          scoredRunStartTollCredits: 2,
          scoredRunStartTollTags: 2,
          scoredRunStartTollOutstanding: 2,
        });
        expect(resolved).toMatchObject({
          scoredRunStartTollSourceDefinitionId: netMatrix,
          scoredRunStartTollCredits: 2,
          scoredRunStartTollCreditsPaid: status === "paid" ? 2 : 0,
        });
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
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
        const displayed = accessibleCreditText(html);
        const source = cards[netMatrix]!.title;
        expect(displayed).toContain(
          t("scoredRunStartTagTollOffered", {
            source,
            credits: 2,
            tags: 2,
          }).replace(/\.$/u, ""),
        );
        expect(displayed).toContain(
          (status === "paid"
            ? t("scoredRunStartTagTollPaid", {
                source,
                credits: 2,
                remaining: 0,
              })
            : t("scoredRunStartTagTollEnded", { source, credits: 2 })
          ).replace(/\.$/u, ""),
        );
        expect(html).not.toContain(f.brazenId);
      }
  },
);
