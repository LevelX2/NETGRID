import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import * as tab from "../../../tests/maintenance-window/an-open-tab/fixture";
import * as exit from "../../../tests/maintenance-window/back-exit/fixture";
import { optionPresentation } from "../lib/presented-player-view";
import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  run,
  choose,
  apply,
  offer,
  assertReplay,
  IDENTIFICATION,
} from "../../../tests/maintenance-window/identification-please/fixture";
import { presentation } from "../test-utils/chronicle-run-start";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { deriveOpponentActionCues } from "./action-cues";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "preserves the access limit and the Corp response following a tag choice in %s",
  locale => {
    const cards = listPublicCardViews();
    const hq = tab.fixture();
    addRezzedCorpRootForTest(hq, 1234, "hq", "limit");
    const remote = exit.fixture(599, false, 1, [734]);
    remote.state = tab.install(remote.state);
    const runHQ = tab.advance(tab.start(hq)), runRemote = exit.run(remote);
    for (const accept of [true, false]) {
      const answer = accept ? "take_tags" : "decline";
      const limited = choose(runHQ, answer);
      const pending = choose(runRemote, answer);
      const returned = exit.chooseCards(pending, accept ? [remote.target] : []);
      assertReplay(hq, limited);
      assertReplay(remote.state, returned);
      for (const side of ["corp", "runner"] as const) {
        const { translate: t, cardPresentationsById: names, render, show } = presentation(cards, locale, side);
        const first = t(accept ? "details.tagCredit_received" : "details.tagCredit_declined",
          { source: names[734]!.title, tags: 1, credits: 4 });
        const limit = getPlayerView(limited, side).publicEvents;
        const question = getPlayerView(pending, side).publicEvents;
        expect(show(limit.at(-1)!)).toMatchObject({ cardDefinitionId: 734 });
        expect(show(limit.at(-1)!).title).toContain(t("details.cardAtFort", {
          card: names[1234]!.title, server: t("server.hq"),
        }));
        expect(show(question.at(-1)!)).toMatchObject({ cardDefinitionId: 734 });
        const restriction = t("details.storedAccessLimitApplied", { source: names[1234]!.title, maximum: 1 });
        const ask = t("details.corpRootToHqOpened", { source: names[700]!.title });
        expect(render(limit, "simple")).toContain(first + " " + restriction);
        expect(render(question, "simple")).toContain(first + " " + ask);
        const answerEvents = getPlayerView(returned, side).publicEvents;
        const atRemote = t("details.cardAtFort", {
          card: names[700]!.title, server: `${t("server.remote")} 1`,
        });
        for (const entry of [question.at(-1)!, answerEvents.at(-1)!]) {
          expect(show(entry).title).toContain(atRemote);
          expect(show(entry, "hq").title).toContain(atRemote);
          expect(show(entry, remote.serverId).title).not.toContain(atRemote);
        }
        const answerEvent = answerEvents.at(-1)!;
        const elsewhere = { ...answerEvent, publicPayload: {
          ...answerEvent.publicPayload, corpRootToHqServerId: "r2",
        } };
        expect(render([...question, elsewhere], "simple")).toContain(ask);
        const after = render(answerEvents, "simple");
        expect(after.split(first)).toHaveLength(2);
        expect(after).not.toContain(ask);
        expect(after).not.toContain(remote.target);
        if (side === "runner") expect(after).not.toContain(names[599]!.title);
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "keeps the settled tag choice and its cue before the next toll in %s",
  (locale) => {
    const cards = listPublicCardViews();
    const f = fixture(5, 1, "hq", true, true, 734);
    const opened = run(f);
    for (const accept of [true, false]) {
      const first = choose(opened, accept ? "take_tags" : "decline");
      const last = choose(first, accept ? "pay" : "take_tag");
      assertReplay(f.state, last);
      for (const side of ["corp", "runner"] as const) {
        const { translate: t, cardPresentationsById, render, show } = presentation(cards, locale, side);
        const source = cardPresentationsById[734]!.title;
        const toll = cardPresentationsById[IDENTIFICATION]!.title;
        const result = t(accept ? "details.tagCredit_received" : "details.tagCredit_declined",
          { source, tags: 1, credits: 4 });
        const question = (source: string) => t("details.tagTollOpened", { source, credits: 2, tags: 1 });
        const atHQ = t("details.cardAtFort", { card: toll, server: t("server.hq") });
        const view = getPlayerView(first, side);
        const event = view.publicEvents.at(-1)!;
        const standalone = result + " " + question(atHQ);
        expect(show(event)).toMatchObject({ title: standalone, cardDefinitionId: 734 });
        expect(show(event, "rd").title).toBe(standalone);
        if (locale === "de")
          expect(formatChronicleEvent(event, side, { cardPresentationsById }).title).toBe(standalone);
        const cues = deriveOpponentActionCues({
          viewerSide: side, playerView: view, events: [event], translate: t, includeOwnActions: true,
          contextByEventId: { [event.eventId]: { cardPresentationsById } },
        });
        expect(cues).toMatchObject([{ title: standalone, cardDefinitionId: 734 }]);
        const tags = cues.filter(cue => cue.presentationKind === "tag_gain" || cue.sound === "gain_tag");
        expect(tags).toMatchObject(accept ? [{ presentationKind: "tag_gain", sound: "gain_tag", iconBadge: "+1" }] : []);
        const after = getPlayerView(last, side).publicEvents;
        const outcome = t(accept ? "details.tagTollPaid" : "details.tagTollTags",
          { source: toll, credits: 2, tags: 1, avoided: 0 });
        const beforeText = render(view.publicEvents, "simple");
        const afterText = render(after, "simple");
        expect(beforeText).toContain(result + " " + question(toll));
        expect(afterText.split(result)).toHaveLength(2);
        expect(afterText.split(outcome)).toHaveLength(2);
        expect(afterText).not.toContain(question(toll));
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders native toll choices and every outcome in %s from both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const title = presentations[IDENTIFICATION]!.title;
    for (const mode of ["pay", "tag", "avoid"] as const) {
      const f = fixture(5, 1, "new_remote", mode === "avoid", true, 373),
        opened = run(f);
      const native = getPlayerView(opened, "runner");
      expect(opened.pendingChoice?.sourceCardInstanceId).toBe(f.sources[0]);
      expect(opened.run?.breach).toBeUndefined();
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).toContain("2");
        expect(
          choiceOptionPresentationLabel(
            choice,
            choice.options.find((o) => optionPresentation(o) === "pay")!,
            locale,
          ),
        ).toContain(
          locale === "de"
            ? "2 Credits bezahlen"
            : locale === "en"
              ? "Pay 2 credits"
              : "Payer 2 crédits",
        );
        expect(
          choiceOptionPresentationLabel(
            choice,
            choice.options.find((o) => optionPresentation(o) === "take_tag")!,
            locale,
          ),
        ).toMatch(/\b1\b/);
      }
      const states = [opened];
      let state = choose(opened, mode === "pay" ? "pay" : "take_tag");
      states.push(state);
      if (mode === "avoid") {
        const o = state.pendingChoice!.options.find((o) =>
          o.id.startsWith("card_implementation_avoid_tag_"),
        )!;
        state = choose(state, o.id);
        states.push(state);
      }
      expect(state.runner.credits).toBe(
        opened.runner.credits - (mode === "pay" ? 2 : 0),
      );
      expect(state.corp.credits).toBe(opened.corp.credits);
      expect(state.runner.tags).toBe(
        opened.runner.tags + (mode === "tag" ? 1 : 0),
      );
      expect(state.run?.breach).toBeDefined();
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "access_card"),
      );
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "trash_accessed_card"),
      );
      states.push(state);
      for (const side of ["corp", "runner"] as const) {
        for (const snapshot of states) {
          const view = getPlayerView(snapshot, side),
            event = view.publicEvents.at(-1)!;
          if (
            event.publicPayload.tagTollStatus ||
            event.publicPayload.tagTollOpenedDefinitionId
          ) {
            expect(publicChronicleCardDefinitionIds(event)).toContain(
              IDENTIFICATION,
            );
            const item = formatChronicleEvent(event, side, {
              translate,
              cardPresentationsById: presentations,
            });
            expect(item.title).toContain(translate("details.cardAtFort", {
              card: title, server: `${translate("server.remote")} 1`,
            }));
            const cues = deriveOpponentActionCues({
              viewerSide: side, playerView: view, events: [event], translate,
              contextByEventId: { [event.eventId]: { cardPresentationsById: presentations } },
            });
            const tag = cues.filter(cue => cue.presentationKind === "tag_gain");
            if (event.publicPayload.tagTollTagsAdded === 1) {
              expect(cues).toHaveLength(1);
              expect(tag).toMatchObject([{ title: item.title, sound: "gain_tag", iconBadge: "+1" }]);
            } else expect(tag).toEqual([]);
          }
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={view.publicEvents}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = accessibleCreditText(html);
          expect(text).toContain(title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|missing choice/,
          );
          if (snapshot === opened)
            expect(text).toContain(
              translate("details.tagTollOpened", {
                source: title,
                credits: 2,
                tags: 1,
              }),
            );
          if (snapshot === states.at(-1)) {
            const key = mode === "pay" ? "tagTollPaid" : "tagTollTags";
            expect(text).toContain(
              translate(`details.${key}`, {
                source: title,
                credits: 2,
                tags: mode === "tag" ? 1 : 0,
                avoided: mode === "avoid" ? 1 : 0,
              }),
            );
          }
        }
      }
    }
  },
);
