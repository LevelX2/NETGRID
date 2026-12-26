import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  amateurHack,
  amateurHackFixture,
} from "../../../tests/cards/amateur-hack/fixture";
import { finishSurveillanceRun } from "../../../tests/cards/surveillance/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { localizedActionButtonLabel } from "./action-board/localized-label";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows target-bound placement and the actual public run-end choice and decay in %s",
  (locale, messages) => {
    const f = amateurHackFixture({ credits: 8 });
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const actions = buildMatchPlayerOffer(
      getPlayerView(f.state, "runner"),
    ).legalActions.filter(
      (a) =>
        a.source === f.sourceIds[0] &&
        a.payload?.runnerHackStrengthCounterPlacement === 3,
    );
    expect(new Set(actions.map(a => a.payload?.targetCardId))).toEqual(new Set([f.first, f.second]));
    expect(
      new Set(actions.map((a) => localizedActionButtonLabel(a, locale, cards)))
        .size,
    ).toBe(2);
    const first = apply(
      f.state,
      "runner",
      (a) => a.source === f.sourceIds[0] && a.payload?.targetCardId === f.first,
    );
    expect(first.cardInstances[f.first]!.counters?.hack).toBe(3);
    expect(first.cardInstances[f.second]!.counters?.hack ?? 0).toBe(0);
    const second = apply(
      first,
      "runner",
      (a) =>
        a.source === f.sourceIds[1] && a.payload?.targetCardId === f.second,
    );
    expect(second.cardInstances[f.first]!.counters?.hack).toBe(3);
    expect(second.cardInstances[f.second]!.counters?.hack).toBe(3);
    const choice = finishSurveillanceRun(second, true);
    expect(choice.pendingChoice).toMatchObject({ side: "runner", visibility: "public", source: "run_end.hack_counter_decay" });
    expect(new Set(choice.pendingChoice!.options.map(o => o.value))).toEqual(new Set([f.first, f.second]));
    expect(
      choicePromptPresentationLabel(
        getPlayerView(choice, "runner").pendingChoice!,
        locale,
        cards,
      ),
    ).toBeTruthy();
    const next = applyChoice(choice, "runner", `card_${f.second}`);
    expect(next.cardInstances[f.first]!.counters?.hack).toBe(3);
    expect(next.cardInstances[f.second]!.counters?.hack).toBe(2);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(next, side).publicEvents.slice(
        f.state.eventLog.length,
      );
      expect(events.at(-1)?.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          sourceDefinitionId: amateurHack,
          remainingCounters: 2,
          removedCounterAmount: 1,
          counterMutation: expect.objectContaining({
            scope: expect.objectContaining({
              kind: "public_card",
              side: "runner",
              cardInstanceId:
                side === "runner" ? f.second : publicInstallationOf(next, f.second),
            }),
          }),
        }),
      );
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const normalize = (text: string) =>
          text
            .replace(/<[^>]+>/gu, " ")
            .replace(/\s+/gu, " ")
            .replace(/\s+([:.;])/gu, "$1");
        expect(normalize(html)).toContain(cards[amateurHack]!.title);
        expect(normalize(html)).toContain(
          t("details.counter_hack", { amount: 1 }),
        );
        expect(normalize(html)).toContain(
          t("details.hackCounterDecayChoiceOpened", { count: 2 }),
        );
      }
    }
  },
);
