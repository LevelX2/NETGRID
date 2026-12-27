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
  IDENTIFICATION,
} from "../../../tests/maintenance-window/identification-please/fixture";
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
            expect(item.title).toContain(title);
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
                server: `${translate("server.remote")} 1`,
                credits: 2,
                tags: 1,
              }),
            );
          if (snapshot === states.at(-1)) {
            const key = mode === "pay" ? "tagTollPaid" : "tagTollTags";
            expect(text).toContain(
              translate(`details.${key}`, {
                source: title,
                server: `${translate("server.remote")} 1`,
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
