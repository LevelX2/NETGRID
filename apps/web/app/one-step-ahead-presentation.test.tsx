import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  play,
  CARD,
  CITY,
} from "../../../tests/maintenance-window/one-step-ahead/fixture";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "presents the real choice and rendered outcomes in %s from both sides",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const labels = {
      de: ["Tags entfernen: 1", "Keine Tags entfernen"],
      en: ["Tags to remove: 1", "Do not remove any tags"],
      fr: ["Tags à retirer : 1", "Ne retirer aucun tag"],
    }[locale];
    for (const mode of [
      "remove",
      "decline",
      "no-tags",
      "empty",
      "tax",
      "replacement",
    ] as const) {
      const { state, sources } = fixture({
        tags: mode === "tax" || mode === "no-tags" ? 0 : 1,
        drawTax: mode === "tax",
        replacement: mode === "replacement",
        ...(mode === "empty" ? { stackSize: 0 } : {}),
      });
      let pending = play(state, sources[0]!);
      const snapshots = [pending];
      while (
        pending.pendingChoice &&
        pending.pendingChoice.presentationKey !== "on_play_remove_tags"
      ) {
        const option =
          mode === "tax"
            ? "take_tag"
            : pending.pendingChoice.options.find((o) =>
                o.id.startsWith("top_"),
              )!.id;
        pending = applyChoice(pending, "runner", option);
        snapshots.push(pending);
      }
      if (pending.pendingChoice) {
        for (const view of [
          getPlayerView(pending, "runner"),
          buildMatchPlayerOffer(getPlayerView(pending, "runner")),
        ]) {
          const choice = view.pendingChoice!;
          expect(
            choice.options.map((o) =>
              choiceOptionPresentationLabel(choice, o, locale, titles, view),
            ),
          ).toEqual(labels);
          expect(choicePromptPresentationLabel(choice, locale)).toBe(
            {
              de: "Wähle, wie viele Tags du kostenlos entfernen möchtest.",
              en: "Choose how many tags to remove for free.",
              fr: "Choisissez combien de tags retirer gratuitement.",
            }[locale],
          );
        }
        snapshots.push(
          applyChoice(
            pending,
            "runner",
            mode === "decline" ? "remove_0" : "remove_1",
          ),
        );
      }
      for (const snapshot of snapshots)
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            state.eventLog.length,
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
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = html.replace(/<[^>]*>/g, "");
          expect(text).toContain(titles[CARD]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|missing|undefined/,
          );
          if (mode === "remove" || mode === "decline" || mode === "no-tags")
            expect(text).toMatch(/3 (Karten gezogen|cards|cartes piochées)/);
          if (mode === "empty")
            expect(text).not.toMatch(
              /3 (Karten gezogen|cards|cartes piochées)/,
            );
          if (snapshot.pendingChoice?.presentationKey === "on_play_remove_tags")
            expect(text).toContain(
              t("details.onPlayTagsOffered", {
                source: titles[CARD]!.title,
                amount: 1,
              }).slice(0, -1),
            );
          if (
            snapshot === snapshots.at(-1) &&
            (mode === "remove" || mode === "decline")
          ) {
            expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
            expect(text).toContain(
              t("details.removalResult", {
                amount: mode === "decline" ? 0 : 1,
                remaining: snapshot.runner.tags,
              }),
            );
            expect(text).not.toContain(
              t("details.onPlayTagsOffered", {
                source: titles[CARD]!.title,
                amount: 1,
              }).slice(0, -1),
            );
          } else if (snapshot === snapshots.at(-1) && mode !== "no-tags")
            expect(text).toContain(
              t(
                mode === "decline"
                  ? "details.onPlayTagsDeclined"
                  : "details.onPlayTagsRemoved",
                {
                  subject: t(side === "runner" ? "actor.you" : "actor.runner"),
                  source: titles[CARD]!.title,
                  amount: mode === "decline" ? 0 : 1,
                  remaining: snapshot.runner.tags,
                },
              ).slice(0, -1),
            );
          if (mode === "tax" && snapshot !== snapshots[0])
            expect(text).toContain(titles[CITY]!.title);
          for (const id of state.runner.stack.slice(0, 4)) {
            expect(html).not.toContain(id);
            expect(JSON.stringify(events)).not.toContain(id);
          }
        }
    }
  },
);
