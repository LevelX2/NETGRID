import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  restructuring,
  restructuringFixture,
  wall,
} from "../../../tests/cards/fortress-restructuring/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "innerstes ICE"],
  ["en", en, "innermost ICE"],
  ["fr", fr, "au plus près"],
] as const)(
  "localizes the private paired menu and public concealed install in %s",
  (locale, messages, inner) => {
    const f = restructuringFixture({ credits: 4 });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const view = getPlayerView(f.state, "corp");
    const legal = getLegalActions(f.state, "corp").filter(
      (a) =>
        a.source === f.operation &&
        a.payload?.operationInnermostIceServerId === f.server,
    );
    const menus = legal.map((a) =>
      boardCardActionLabel(view, a, cards, locale),
    );
    expect(new Set(menus).size).toBe(2);
    expect(
      menus.every((m) => m.includes(inner) && m.includes(cards[wall]!.title)),
    ).toBe(true);
    const installed = apply(
      f.state,
      "corp",
      (a) => a.actionId === legal[0]!.actionId,
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(installed, side).publicEvents.slice(-1);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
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
      expect(plain).toContain(cards[restructuring]!.title);
      expect(plain).toContain(inner);
      expect(plain).toMatch(/\b0\b/u);
      expect(plain).not.toContain(cards[wall]!.title);
    }
  },
);
