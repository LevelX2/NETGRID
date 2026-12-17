import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  contortions,
  contortionsBeforeLabyrinth,
} from "../../../tests/cards/maze-of-contortions/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "solange ein Icebreaker einen RIP-Marker hat", "3 Credits"],
  ["en", en, "while any icebreaker has a RIP counter", "3 credits"],
  ["fr", fr, "tant qu’un brise-glace a un marqueur RIP", "3 crédits"],
] as const)(
  "shows the conditional tax and actual break payment in %s",
  (locale, messages, condition, paid) => {
    const f = contortionsBeforeLabyrinth(1, 12);
    const triggered = apply(
      f.encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    let state = apply(triggered, "runner", (a) => a.type === "continue_run");
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === f.ice,
    );
    for (let i = 0; i < 4; i++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    state = apply(
      state,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (s: typeof state) =>
        renderToStaticMarkup(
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
      expect(render(triggered)).toContain(cards[contortions]!.title);
      expect(render(triggered)).toContain(condition);
      expect(render(state).toLowerCase()).toContain(
        `aria-label="${paid.toLowerCase()}"`,
      );
    }
  },
);
