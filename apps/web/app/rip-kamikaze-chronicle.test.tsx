import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { kamikazeEncounter } from "../../../tests/cards/kamikaze/fixture";
import { actionButtonLabel } from "./action-board/action-label";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Gesamtbruch", "Tarncredits", "Programm trashen"],
  ["en", en, "full break", "Stealth credits", "Trash this program"],
  ["fr", fr, "rupture complète", "Crédits furtifs", "Effacer ce programme"],
] as const)(
  "shows the binding, self-trash and total and per-source drain in %s",
  (locale, messages, total, loss, button) => {
    const f = kamikazeEncounter();
    let state = f.encounter;
    for (let i = 0; i < 2; i++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    const a = getPlayerView(state, "runner").legalActions.find(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    )!;
    expect(actionButtonLabel(a, undefined, locale)).toContain(button);
    expect(actionButtonLabel(a, undefined, locale)).toContain("(2)");
    expect(a.costs.at(-1)?.trashInstalledCardId).toBe(f.breaker);
    state = apply(state, "runner", (option) => option.actionId === a.actionId);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(state, side).publicEvents.slice(-1)}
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
      for (const text of [
        total,
        loss,
        "Kamikaze",
        ...[655, 223, 247].map((id) => cards[id]!.title),
      ])
        expect(html).toContain(text);
      for (const amount of [2, 4, 6]) expect(html).toContain(String(amount));
    }
  },
);
