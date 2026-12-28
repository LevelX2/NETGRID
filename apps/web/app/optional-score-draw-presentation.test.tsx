import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import {
  getPlayerView,
  buildMatchPlayerOffer,
  getLegalActions,
} from "@netgrid/engine";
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
import { formatChronicleEffectItems, formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { choiceOptionPresentationLabel } from "./action-board-ui";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { markupText, markupAttributes } from "../test-utils/markup";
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
    const score = offered(before, "corp", (a) => a.type === "score_agenda");
    const agenda = before.cardInstances[score.source]!;
    expect(agenda.definitionId).toBe(648);
    // Generational Project requires six advancement counters and is worth four points.
    const short = structuredClone(before);
    short.cardInstances[score.source]!.advancementCounters = 5;
    expect(
      getLegalActions(short, "corp").some(
        (a) => a.type === "score_agenda" && a.source === score.source,
      ),
    ).toBe(false);
    const scored = apply(before, score);
    expect(scored.corp.scoreArea).toContain(score.source);
    expect(getPlayerView(scored, "corp").own.agendaPoints).toBe(
      getPlayerView(before, "corp").own.agendaPoints + 4,
    );
    expect(scored.corp.hq).toHaveLength(before.corp.hq.length);
    expect(scored.corp.rd).toHaveLength(before.corp.rd.length);
    expect(scored.pendingChoice?.sourceCardInstanceId).toBe(score.source);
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
    const drawCountText = (amount: number) =>
      new RegExp(
        `\\b${amount}\\s+${locale === "de" ? "Karten?" : locale === "fr" ? "cartes?" : "cards?"}\\b`,
        "i",
      );
    const pendingText = { de: /zur Auswahl/, en: /to choose from/, fr: /au choix/ }[locale];
    for (const view of [
      getPlayerView(scored, "corp"),
      buildMatchPlayerOffer(getPlayerView(scored, "corp")),
    ]) {
      const pending = view.pendingChoice!;
      expect(pending.options.map((o) => o.value).sort()).toEqual([0, 1, 2, 3]);
      for (const amount of [0, 1, 2, 3]) {
        const option = pending.options.find((o) => o.value === amount)!;
        expect(
          choiceOptionPresentationLabel(pending, option, locale, presentations),
        ).toMatch(drawCountText(amount));
      }
    }
    for (let amount = 0; amount <= 3; amount++) {
      const draw = scored.pendingChoice!.options.find(
        (o) => o.value === amount,
      )!;
      let state = choice(scored, draw.id);
      const actual = amount + (replacement && amount > 0 ? 1 : 0);
      const phases = state.pendingChoice ? [{ state, completed: false }] : [];
      if (replacement && amount > 0) {
        expect(state.pendingCorpDraw?.drawnCardIds).toHaveLength(actual);
        expect(state.corp.hq).toHaveLength(scored.corp.hq.length);
        expect(state.pendingChoice).toBeDefined();
        state = choice(state, state.pendingChoice!.options[0]!.id);
      }
      expect(state.pendingCorpDraw).toBeUndefined();
      expect(state.corp.hq).toHaveLength(scored.corp.hq.length + amount);
      expect(state.corp.rd).toHaveLength(scored.corp.rd.length - amount);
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
                side: "corp",
                amount: actual,
              }),
            );
          } else {
            expect(event.publicPayload).toMatchObject({
              corpDrawChoiceOpened: { sourceDefinitionId: 29, base: amount, count: actual, drawSourceDefinitionId: 648 },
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
          expect(item.title).toMatch(drawCountText(actual));
          if (replacement && phase.completed && amount > 0) {
            expect(item.title).toContain(presentations[29]!.title);
            expect(item.title.split(drawCountText(actual)), item.title).toHaveLength(2);
            const [draw] = event.publicPayload.resolvedEffects!;
            expect(event.publicPayload.corpDrawResultEffectId).toBe(draw!.effectId);
            // Distinct receipts can have the same source and amount. Their order can differ after filtering.
            const extra = { ...draw!, effectId: 99 };
            const separate = (other: typeof extra) => ({ ...event, publicPayload: {
              ...event.publicPayload, resolvedEffects: [other, draw!],
            } });
            const show = (other: typeof extra) => formatChronicleEvent(separate(other), side, {
              translate, cardPresentationsById: presentations,
            }).title;
            expect(show({ ...extra, sourceDefinitionId: 411, sourceTitle: presentations[411]!.title })).toContain(presentations[411]!.title);
            expect(show(extra).split(drawCountText(actual))).toHaveLength(3);
            const gain = separate({ ...extra, kind: "gain_credits", amount: 1 });
            const items = withChroniclePresentationForTest(gain, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate);
            expect(items).toHaveLength(1);
            expect(items[0]!.title).not.toMatch(drawCountText(actual));
            expect(() => formatChronicleEvent({ ...gain, publicPayload: {
              ...gain.publicPayload, corpDrawResultEffectId: 99,
            } }, side, { translate, cardPresentationsById: presentations })).toThrow("chronicle_corp_draw_effect_unbound");
          }
          if (phase.completed) expect(item.title).not.toMatch(pendingText);
          else {
            expect(item.title).toMatch(pendingText);
            expect(item.title).toContain(presentations[29]!.title);
          }
          for (const detailMode of ["simple", "full"] as const) {
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={getPlayerView(phase.state, side).publicEvents.slice(scored.eventLog.length)}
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
            const visible = markupText(html);
            expect(visible).toContain(name);
            expect(visible).toMatch(drawCountText(actual));
            if (phase.completed) expect(visible).not.toMatch(pendingText);
            else expect(visible).toMatch(pendingText);
            expect(markupAttributes(html, "div", "data-read-key")).toEqual([
              item.id,
            ]);
          }
        }
    }
  },
);
