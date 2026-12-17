import { getPlayerView, getLegalActions } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { clytonFixture, clyton } from "../../../tests/cards/clyton/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "kostenlos", "bleibt"],
  ["en", en, "for free", "stays installed"],
  ["fr", fr, "gratuitement", "reste installé"],
] as const)(
  "shows actual discard, target and confirmed or failed trash for both sides in %s",
  (locale, messages, free, failed) => {
    const f = clytonFixture();
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const [id, result] of [
      [f.above, free],
      [f.equal, failed],
    ] as const) {
      const offer = getLegalActions(f.state, "runner").find(
        (a) =>
          a.source === f.source &&
          a.payload?.targetCardId === f.upgrade &&
          a.payload?.runnerRootTrashDiscardId === id,
      )!;
      const discard = cards[f.state.cardInstances[id]!.definitionId]!.title;
      const target = cards[1173]!.title;
      expect(
        boardCardActionLabel(
          getPlayerView(f.state, "runner"),
          offer,
          cards,
          locale,
        ),
      ).toContain(discard);
      const s = apply(f.state, "runner", (a) => a.actionId === offer.actionId);
      for (const side of ["corp", "runner"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
        expect(plain).toContain(cards[clyton]!.title);
        expect(plain).toContain(target);
        expect(plain).toContain(discard);
        expect(plain).toContain(result);
        expect(plain).not.toContain(cards[1160]!.title);
      }
    }
  },
);
