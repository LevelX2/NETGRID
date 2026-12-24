import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  playStatusReport,
  statusReportFixture,
} from "../../../tests/cards/status-report-request/fixture";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { currentEffectiveIceStrength } from "../../../packages/engine/src/game/state/current-effective-ice-strength";
import { spacedMarkupText } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import { serverStatusChips } from "./action-board/server-status";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Statusbericht anfordern",
    "Kein Zugriff",
    "Stärke",
    "bis zum Zugende",
  ],
  [
    "en",
    en,
    "Status Report Request",
    "No access",
    "strength",
    "until end of turn",
  ],
  [
    "fr",
    fr,
    "Status Report Request",
    "Aucun accès",
    "force",
    "jusqu’à la fin du tour",
  ],
] as const)(
  "shows the no-access replacement and shelf-life of the public R&D status in %s",
  (locale, messages, title, noAccess, strength, duration) => {
    const f = statusReportFixture();
    const view = getPlayerView(f.state, "runner");
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const offers of [
      view.legalActions,
      buildMatchPlayerOffer(view).legalActions,
    ]) {
      const prep = offers.find((a) => a.source === f.events[0])!;
      expect(prep.payload?.serverId).toBe("hq");
      expect(actionButtonLabel(prep, cards, locale)).toMatch(/HQ|QG/u);
    }
    const state = playStatusReport(f.state, f.events[0]!);
    expect(state.corp.hq).toEqual(f.state.corp.hq);
    expect(state.runnerTurnFlags?.successfulHqRunThisTurn).toBe(true);
    expect(state.run).toBeUndefined();
    const baseStrength = currentEffectiveIceStrength(f.state, f.rd);
    expect(currentEffectiveIceStrength(state, f.rd)).toBe(baseStrength - 2);
    expect(currentEffectiveIceStrength(state, f.offsite)).toBe(
      currentEffectiveIceStrength(f.state, f.offsite),
    );
    let ended = apply(state, "runner", (a) => a.type === "end_turn");
    while (ended.pendingChoice?.source === "discard_phase") {
      const choice = ended.pendingChoice;
      ended = applyChoices(
        ended,
        "runner",
        choice.options.slice(0, choice.minSelections).map((o) => o.id),
      );
    }
    expect(currentEffectiveIceStrength(ended, f.rd)).toBe(baseStrength);
    for (const side of ["runner", "corp"] as const) {
      const own = getPlayerView(state, side);
      const rd = own.servers.find((server) => server.id === "rd")!;
      const statuses =
        rd.statuses?.filter(
          (status) => status.kind === "ice_strength_reduction_for_turn",
        ) ?? [];
      expect(statuses.map((status) => status.amount)).toEqual([2]);
      const chips = serverStatusChips(statuses, locale);
      expect(
        chips.some(
          (chip) =>
            /[−-]2\b/u.test(chip.label) &&
            chip.label.toLowerCase().includes(strength.toLowerCase()) &&
            chip.tooltip.includes(duration),
        ),
      ).toBe(true);
      expect(
        getPlayerView(ended, side)
          .servers.find((server) => server.id === "rd")
          ?.statuses?.some(
            (status) => status.kind === "ice_strength_reduction_for_turn",
          ) ?? false,
      ).toBe(false);
      const events = own.publicEvents.filter(
        (e) => e.publicPayload.fortIceStrengthTurnAmount === 2,
      );
      expect(events).toHaveLength(1);
      const markup = renderToStaticMarkup(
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
      const text = spacedMarkupText(markup);
      expect(text).toContain(title);
      expect(text).toContain(noAccess);
      expect(text).toContain(duration);
      expect(markup).not.toContain(f.concealed);
    }
  },
);
