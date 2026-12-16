import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { insidiousBugFixture } from "../../../tests/cards/insidious-bug/fixture";
import { CardView } from "../features/cards/CardView";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { counterDisplayTooltipText } from "./action-board/counters";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "2 Bugmarker auf",
    "2 Bugmarker von",
    "kann die Korp dieses ICE nicht rezzen",
  ],
  [
    "en",
    en,
    "placed 2 Bug counters",
    "removed 2 Bug counters",
    "cannot be rezzed with 2 or more",
  ],
  [
    "fr",
    fr,
    "2 marqueurs Bug placés",
    "2 marqueurs Bug retirés",
    "ne peut pas activer cette glace",
  ],
] as const)(
  "shows the positional marker and purge, not the hidden ICE identity, in %s",
  (locale, messages, added, removed, tooltip) => {
    const f = insidiousBugFixture(2);
    let s = f.state;
    for (const id of f.programs)
      s = apply(
        s,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      );
    s = apply(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    );
    s = apply(s, "corp", (a) => a.type === "decline_rez");
    for (const side of ["runner", "corp"] as const) {
      const ice = getPlayerView(s, side).servers.find(
        (server) => server.id === "archives",
      )!.ice[0]!;
      const badge = ice.counterDisplays?.find(
        (display) => display.counterType === "bug",
      )!;
      expect(badge.amount).toBe(2);
      expect(counterDisplayTooltipText(badge, locale)).toContain(tooltip);
      if (side === "runner") expect(ice.definitionId).toBeUndefined();
      const cardHtml = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CardView card={ice} displayMode="text-card" />
        </IntlProvider>,
      );
      expect(cardHtml).toContain('data-testid="counter-display-badge"');
      expect(cardHtml).toContain("2 Bug");
      if (side === "runner") expect(cardHtml).toContain('data-known="false"');
      const previewHtml = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CardView card={ice} displayMode="text-card" preview />
        </IntlProvider>,
      );
      expect(previewHtml).not.toContain('data-testid="counter-display-badge"');
    }
    s = apply(s, "runner", (a) => a.type === "continue_run");
    s = toCorpTurnFromRunnerMain(s);
    s = apply(s, "corp", (a) => a.type === "purge_virus_counters");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(s, side).publicEvents.filter((event) =>
        event.publicPayload.counterMutations?.some(
          (item) => item.counterType === "bug",
        ),
      );
      expect(events).toHaveLength(2);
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
      const text = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(text).toContain(added);
      expect(text).toContain(removed);
      expect(text).not.toContain(cards[f.iceDefinition]!.title);
      expect(html).not.toContain(f.target);
    }
  },
);
