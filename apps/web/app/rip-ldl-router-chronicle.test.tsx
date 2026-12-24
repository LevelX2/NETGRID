import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ldlFixture, ldlRouter } from "../../../tests/cards/ldl-router/fixture";
import { finishQuotaTurn } from "../../../tests/cards/net-psychosis/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "am Runbeginn für 1 rezzen",
    "1 zahlen und rezzen",
    "Nicht rezzen",
    "LDL-Marker ausgeben",
    "Dieser Run bringt 1 LDL-Marker",
    "LDL-Marker ausgegeben",
    "Am Runbeginn für 1 gerezzt",
  ],
  [
    "en",
    en,
    "at the start of this run for 1",
    "Pay 1 and rez",
    "Do not rez",
    "Spend an LDL counter",
    "This run adds 1 LDL counter",
    "Spent 1 LDL counter",
    "Rezzed at the start of the run for 1",
  ],
  [
    "fr",
    fr,
    "au début du piratage pour 1",
    "Payer 1 et rezzer",
    "Ne pas rezzer",
    "Dépenser un pion LDL",
    "ce piratage ajoute 1 pion LDL",
    "pion LDL dépensé",
    "rezzé au début du piratage pour 1",
  ],
] as const)(
  "localizes the private offer, actual rez, run marker and cashout in %s",
  (locale, messages, prompt, pay, pass, cash, accrued, spent, rezzed) => {
    const f = ldlFixture();
    const offered = apply(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    const corp = getPlayerView(offered, "corp");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const choice of [
      corp.pendingChoice!,
      buildMatchPlayerOffer(corp).pendingChoice!,
    ]) {
      expect(choicePromptPresentationLabel(choice, locale, cards)).toContain(
        prompt,
      );
      expect(choice.options).toHaveLength(2);
      const rezOption = choice.options.find(
        (option) => option.value === "rez",
      )!;
      const passOption = choice.options.find(
        (option) => option.value === "pass",
      )!;
      expect(rezOption.metadata?.creditCost).toBe(1);
      expect(
        choiceOptionPresentationLabel(choice, rezOption, locale, cards),
      ).toContain(pay);
      expect(
        choiceOptionPresentationLabel(choice, passOption, locale, cards),
      ).toContain(pass);
    }
    expect(getPlayerView(offered, "runner").pendingChoice).toBeUndefined();
    const id = f.ids[0]!;
    expect(
      JSON.stringify(getPlayerView(offered, "runner").publicEvents),
    ).not.toContain(id);
    const declined = applyChoice(offered, "corp", "pass");
    expect(declined.cardInstances[id]!.rezzed).toBe(false);
    expect(declined.cardInstances[id]!.counters?.ldl ?? 0).toBe(0);
    expect(declined.corp.credits).toBe(offered.corp.credits);
    expect(
      JSON.stringify(getPlayerView(declined, "runner").publicEvents),
    ).not.toContain(f.ids[0]);
    const paid = applyChoice(offered, "corp", "rez");
    expect(paid.cardInstances[id]!.rezzed).toBe(true);
    expect(paid.corp.credits).toBe(offered.corp.credits - 1);
    expect(paid.cardInstances[id]!.counters?.ldl).toBe(1);
    const ended = applyChoice(paid, "runner", "end");
    expect(ended.cardInstances[id]!.counters?.ldl).toBe(1);
    const corpTurn = apply(
      finishQuotaTurn(ended, "runner"),
      "corp",
      (a) => a.type === "mandatory_draw",
    );
    const cashAction = (
      a: ReturnType<typeof getPlayerView>["legalActions"][number],
    ) =>
      a.source === id &&
      a.payload?.cardImplementationSourceCounterType === "ldl";
    const live = getPlayerView(corpTurn, "corp");
    for (const list of [
      live.legalActions,
      buildMatchPlayerOffer(live).legalActions,
    ] as const) {
      const candidate = list.find(
        (a) => a.payload?.cardImplementationSourceCounterType === "ldl",
      )!;
      expect(actionButtonLabel(candidate, cards, locale)).toContain(cash);
    }
    const cashed = apply(corpTurn, "corp", cashAction);
    expect(cashed.corp.credits).toBe(corpTurn.corp.credits + 1);
    expect(cashed.corp.clicks).toBe(corpTurn.corp.clicks);
    expect(cashed.cardInstances[id]!.counters?.ldl ?? 0).toBe(0);
    for (const side of ["runner", "corp"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(cashed, side).publicEvents.filter(
              (e) =>
                e.publicPayload.counterType === "ldl" ||
                e.publicPayload.corpRunStartCounterRezzedDefinitionId ===
                  ldlRouter ||
                e.publicPayload.resolvedEffects?.some(
                  (effect) => effect.counterType === "ldl",
                ),
            )}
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
      const text = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(text).toContain(cards[ldlRouter]!.title);
      expect(text).toContain(accrued);
      expect(text).toContain(spent);
      expect(text).toContain(rezzed);
    }
  },
);
