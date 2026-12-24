import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { choiceOptionPresentationForEngineKey } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  PHARMACY,
  firstDamageRewardFixture,
  startDamageEncounter,
  sufferEncounterDamage,
} from "../../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
  boardCardActionLabel,
} from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "keeps the delayed on-play payout and damage draw visible in %s to both sides",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const box of [false, true]) {
      const f = firstDamageRewardFixture(1, { box });
      const prep = moveRunnerCardCopyToGrip(f.state, 730);
      f.state.runner.credits = 0;
      let state = apply(
        f.state,
        "runner",
        (action) => action.type === "play_event" && action.source === prep,
      );
      if (box) state = applyChoice(state, "runner", "pass");
      const opened = state;
      expect(opened.runner.credits).toBe(0);
      const drawn = opened.runner.stack[0]!;
      state = applyChoice(state, "runner", "draw");
      expect(state.runner.credits).toBe(5);
      expect(state.runner.grip).toContain(drawn);
      expect(state.runner.heap).toContain(prep);
      expect(state.runner.stack).not.toContain(drawn);
      expect(state.runner.clicks).toBe(f.state.runner.clicks - 1);
      for (const snapshot of [opened, state])
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(-1);
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
              onError={(error) => {
                throw error;
              }}
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = markupText(html);
          expect(text).toContain(cards[PHARMACY]!.title);
          expect(text).toContain(cards[730]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          expect([...html.matchAll(/data-credit-amount="5"/g)]).toHaveLength(
            snapshot === state ? 1 : 0,
          );
          if (snapshot === state) expect(text).toMatch(/1.*(Karte|card|carte)/);
          for (const id of snapshot.runner.grip) {
            expect(JSON.stringify(events)).not.toContain(id);
            expect(html).not.toContain(id);
          }
        }
    }
  },
);
it.each(["de", "en", "fr"] as const)(
  "renders native paid draws and damage choices with all results in %s to both sides",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    });
    for (const taxed of [false, true]) {
      const f = firstDamageRewardFixture(2);
      if (taxed) {
        const city = putCorpRootInRemote(f.state, 525);
        f.state.cardInstances[city]!.faceup = true;
        f.state.cardInstances[city]!.rezzed = true;
      }
      const start = f.state.eventLog.length;
      let state = sufferEncounterDamage(startDamageEncounter(f.state, 469));
      const choice = getPlayerView(state, "runner").pendingChoice!;
      for (const shown of [
        choice,
        {
          ...choice,
          choiceId: 1,
          options: choice.options.map((o, i) => ({
            ...o,
            id: i + 1,
            presentation: choiceOptionPresentationForEngineKey(o.id)!,
          })),
        },
      ]) {
        expect(choicePromptPresentationLabel(shown, locale)).toBe(
          actionPresentationText(locale, "choicePromptFirstDamageDraw", {
            amount: 1,
          }),
        );
        expect(
          choiceOptionPresentationLabel(shown, shown.options[0]!, locale),
        ).toBe(
          actionPresentationText(locale, "choiceNormalMaintenanceDraw", {
            amount: 1,
          }),
        );
        expect(
          choiceOptionPresentationLabel(shown, shown.options[1]!, locale),
        ).toBe(
          actionPresentationText(locale, "choiceNormalMaintenanceDecline"),
        );
      }
      const snapshots = [state];
      state = applyChoice(state, "runner", "draw");
      snapshots.push(state);
      if (taxed) {
        state = applyChoice(state, "runner", "pay_credit");
        snapshots.push(state);
      }
      state = applyChoice(state, "runner", "decline");
      snapshots.push(state);
      const rewardOpened = snapshots[0]!;
      expect(state.runner.credits).toBe(rewardOpened.runner.credits - (taxed ? 1 : 0));
      expect(state.runner.grip).toContain(rewardOpened.runner.stack[0]!);
      expect(state.runner.stack).toHaveLength(rewardOpened.runner.stack.length - 1);
      expect(state.runner.grip).toHaveLength(rewardOpened.runner.grip.length + 1);
      for (const snapshot of snapshots)
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            start,
          );
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = markupText(html);
          expect(text).toContain(cards[PHARMACY]!.title);
          expect(text).toContain("Runner");
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|missing/,
          );
          if (snapshot === snapshots[0])
            expect(text).toContain(
              t("details.firstDamageDraw_opened", {
                source: cards[PHARMACY]!.title,
                amount: 1,
              }),
            );
          if (snapshot === state) {
            expect(text).not.toContain(
              t("details.firstDamageDraw_opened", {
                source: cards[PHARMACY]!.title,
                amount: 1,
              }),
            );
            expect(text).toContain(
              t("details.firstDamageDraw_declined", {
                source: cards[PHARMACY]!.title,
                amount: 0,
              }),
            );
            expect(text).toContain(
              t("details.firstDamageDraw_completed", {
                source: cards[PHARMACY]!.title,
                amount: 1,
              }),
            );
          }
          const top = snapshots[0]!.runner.stack[0]!;
          expect(html).not.toContain(top);
          expect(JSON.stringify(events)).not.toContain(top);
        }
    }

    const f = firstDamageRewardFixture(1);
    const view = getPlayerView(f.state, "runner");
    const action = view.legalActions.find(
      (a) => a.type === "activated_card_ability" && a.source === f.sources[0],
    )!;
    for (const shown of [view, buildMatchPlayerOffer(view)]) {
      const offered = shown.legalActions.find(
        (a) => a.type === "activated_card_ability" && a.source === f.sources[0],
      )!;
      const label = boardCardActionLabel(shown, offered, cards, locale);
      expect(label).not.toContain(cards[PHARMACY]!.title);
      expect(label).toBe(
        { de: "Ziehe 3 Karten", en: "Draw 3 cards", fr: "Piocher 3 cartes" }[
          locale
        ],
      );
    }
    const state = apply(
      f.state,
      "runner",
      (a) => a.actionId === action.actionId,
    );
    expect(state.runner.credits).toBe(f.state.runner.credits - 1);
    expect(state.runner.clicks).toBe(f.state.runner.clicks - 1);
    expect(state.runner.grip).toHaveLength(f.state.runner.grip.length + 3);
    for (const drawn of f.state.runner.stack.slice(0, 3)) {
      expect(state.runner.grip).toContain(drawn);
      expect(state.runner.stack).not.toContain(drawn);
    }
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={getPlayerView(state, side).publicEvents.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage="en"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(markupText(html)).toContain(cards[PHARMACY]!.title);
      expect(markupText(html)).toMatch(/3.*(Karten|cards|cartes)/);
    }
  },
);
