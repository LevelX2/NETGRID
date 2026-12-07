import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  scoreFixture,
  apply,
  offered,
  choice,
} from "../../../tests/maintenance-window/basic-native-batch/fixture";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { choiceOptionPresentationLabel } from "./action-board-ui";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    [false, true].map((replacement) => ({ locale, replacement })),
  ),
)(
  "shows every native optional score draw and its actual amount from both sides: %j",
  ({ locale, replacement }) => {
    const before = scoreFixture(6);
    if (replacement)
      addRezzedCorpRootForTest(
        before,
        29,
        "r20",
        "optional-score-presentation-replacement",
      );
    const scored = apply(
      before,
      offered(before, "corp", (a) => a.type === "score_agenda"),
    );
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const name = presentations[648]!.title;
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    for (const view of [
      getPlayerView(scored, "corp"),
      buildMatchPlayerOffer(getPlayerView(scored, "corp")),
    ]) {
      expect(view.pendingChoice!.options).toHaveLength(4);
      for (const [amount, option] of view.pendingChoice!.options.entries())
        expect(
          choiceOptionPresentationLabel(
            view.pendingChoice!,
            option,
            locale,
            presentations,
          ),
        ).toContain(String(amount));
    }
    for (let amount = 0; amount <= 3; amount++) {
      let state = choice(scored, `draw_${amount}`);
      const actual = amount + (replacement && amount > 0 ? 1 : 0);
      const phases = state.pendingChoice ? [{ state, completed: false }] : [];
      if (state.pendingChoice)
        state = choice(state, state.pendingChoice.options[0]!.id);
      phases.push({ state, completed: true });
      for (const phase of phases)
        for (const side of ["corp", "runner"] as const) {
          const event = getPlayerView(phase.state, side).publicEvents.at(-1)!;
          if (phase.completed) {
            const effects = event.publicPayload.resolvedEffects;
            if (!Array.isArray(effects))
              throw Error("Missing completed public draw record");
            expect(effects.filter((e) => e.kind === "draw_cards")).toHaveLength(
              1,
            );
            expect(effects).toContainEqual(
              expect.objectContaining({
                kind: "draw_cards",
                sourceDefinitionId: 648,
                amount: actual,
              }),
            );
          } else {
            expect(event.publicPayload).toMatchObject({
              corpDrawResultStatus: "awaiting_choice",
              corpDrawResultSourceDefinitionId: 648,
              corpDrawResultCount: actual,
            });
            expect(
              event.publicPayload.resolvedEffects ?? [],
            ).not.toContainEqual(
              expect.objectContaining({ kind: "draw_cards" }),
            );
          }
          const item = formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: presentations,
          });
          expect(item.title).toContain(name);
          expect(item.title).toContain(String(actual));
          for (const detailMode of ["simple", "full"] as const) {
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={[event]}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={presentations}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage="en"
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            expect(html).toContain(name);
            expect(html).toContain(String(actual));
            expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
          }
        }
    }
  },
);
