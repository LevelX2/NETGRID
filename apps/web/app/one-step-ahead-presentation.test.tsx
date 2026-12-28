import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { expectDirectDecision } from "../test-utils/chronicle-direct";
import { markupText } from "../test-utils/markup";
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
  formatChronicleEffectItems,
  formatChronicleEvent,
} from "../features/chronicle/chronicle";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["simple", "medium", "full"] as const).map((detailMode) => ({
      locale,
      detailMode,
    })),
  ),
)(
  "presents the real choice and rendered outcomes in $locale ($detailMode) from both sides",
  ({ locale, detailMode }) => {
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
      "no-tags-empty",
      "empty",
      "tax",
      "replacement",
    ] as const) {
      const empty = mode === "empty" || mode === "no-tags-empty";
      const { state, sources } = fixture({
        tags: mode === "tax" || mode.startsWith("no-tags") ? 0 : 1,
        drawTax: mode === "tax",
        replacement: mode === "replacement",
        ...(empty ? { stackSize: 0 } : {}),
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
          for (const amount of [0,1]) {
            const option = choice.options.find((o) => o.metadata?.amount === amount)!;
            expect(choiceOptionPresentationLabel(choice, option, locale, titles, view)).toBe(labels[1-amount]);
          }
          expect(choicePromptPresentationLabel(choice, locale)).toBe(
            {
              de: "Wähle, wie viele Tags du kostenlos entfernen möchtest.",
              en: "Choose how many tags to remove for free.",
              fr: "Choisissez combien de tags retirer gratuitement.",
            }[locale],
          );
        }
        expect(pending.pendingChoice.sourceCardInstanceId).toBe(sources[0]);
        const amount = mode === "decline" ? 0 : 1;
        const chosen = pending.pendingChoice.options.find((o) => o.value === amount)!;
        const resolved = applyChoice(pending, "runner", chosen.id);
        expect(resolved.runner.tags).toBe(pending.runner.tags - amount);
        expect(resolved.runner.grip).toEqual(pending.runner.grip);
        expect(resolved.runner.credits).toBe(pending.runner.credits);
        expect(resolved.runner.clicks).toBe(pending.runner.clicks);
        snapshots.push(resolved);
      }
      const final = snapshots.at(-1)!;
      expect(final.runner.heap).toContain(sources[0]);
      const expectedDrawn = empty ? 0 : 3;
      if (mode !== "replacement") {
        expect(final.runner.stack).toEqual(state.runner.stack.slice(expectedDrawn));
        expect(final.runner.grip).toEqual(expect.arrayContaining(state.runner.stack.slice(0, expectedDrawn)));
      }
      expect(final.runner.tags).toBe(mode === "decline" ? 1 : mode === "tax" ? 2 : 0);
      for (const snapshot of snapshots)
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            state.eventLog.length,
          );
          if (locale === "de" && events.at(-1)?.publicPayload.tagRemovalStatus)
            expectDirectDecision(events.at(-1)!, side, titles);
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
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = markupText(html);
          expect(text).toContain(titles[CARD]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|missing|undefined/,
          );
          if (mode === "remove" || mode === "decline" || mode === "no-tags")
            expect(text).toMatch(/3 (Karten gezogen|cards|cartes piochées)/);
          if (empty)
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
            mode !== "tax" &&
            mode !== "replacement"
          ) {
            const drawn = expectedDrawn;
            const removal = t("details.removalResult", {
              amount: state.runner.tags - snapshot.runner.tags,
              remaining: snapshot.runner.tags,
            });
            expect(text).toContain(t("details.compactDraw", { amount: drawn }));
            expect(text).toContain(removal);
            expect(text).not.toContain(
              t("details.onPlayTagsOffered", {
                source: titles[CARD]!.title,
                amount: 1,
              }).slice(0, -1),
            );
          } else if (snapshot === snapshots.at(-1))
            expect(text).toContain(
              t("details.onPlayTagsRemoved", {
                subject: t(side === "runner" ? "actor.you" : "actor.runner"),
                source: titles[CARD]!.title,
                amount: 1,
                remaining: snapshot.runner.tags,
              }).slice(0, -1),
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

it("merges the actual draw and tag removal only for the played source", () => {
  const { state, sources } = fixture({ stackSize: 1 });
  const event = getPlayerView(
    play(state, sources[0]!),
    "runner",
  ).publicEvents.at(-1)!;
  expect(formatChronicleEvent(event, "runner").title).toContain(
    "eine Karte gezogen und keine Tags entfernt",
  );
  expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", undefined, undefined)).toEqual([]);

  const otherSource = structuredClone(event);
  const removal = otherSource.publicPayload.resolvedEffects!.find(
    (effect) => effect.kind === "remove_tags",
  )!;
  removal.sourceDefinitionId = CITY;
  expect(withChroniclePresentationForTest(otherSource, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", undefined, undefined)).toMatchObject([
    { cardDefinitionId: CITY },
  ]);
});
