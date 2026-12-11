import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
afterEach(() => vi.restoreAllMocks());
import {
  apply,
  encounterIce,
  finishRun,
  nextTurn,
  tenebrumSetup,
} from "../../../packages/engine/src/test-fixtures/tenebrum-fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    [1, 3].map((capacity) => ({ locale, capacity })),
  ),
)(
  "renders real source credits, payment and return in $locale with capacity $capacity from both views",
  ({ locale, capacity }) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1053 || !impl
          ? impl
          : {
              ...impl,
              restrictedHostedCreditSource: {
                counterType: "bit",
                capacity,
                usableFor: ["using_icebreaker_during_run_non_noisy"],
                refresh: { timing: "run_start", mode: "reset_to_capacity" },
                expires: "run_end",
              },
            };
      },
    );
    const messages = { de, en, fr }[locale];
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const f = tenebrumSetup();
    let s = nextTurn(f.state);
    const started = apply(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    );
    const returned = finishRun(started);
    s = encounterIce(returned, "hq", 449);
    const paid = apply(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    for (const [kind, state] of [
      ["start", started],
      ["return", returned],
      ["pay", paid],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const view = getPlayerView(state, side);
        const event = view.publicEvents.at(-1)!;
        for (const detailMode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(html).toContain("TENEBRUM");
          expect(html).toContain(
            String(kind === "pay" ? Math.min(capacity, 2) : capacity),
          );
          if (kind === "pay") {
            expect(html).toContain(locale === "de" ? "Geduld" : "Patience");
            expect(event.publicPayload.resolvedEffects).toEqual(
              expect.arrayContaining([
                expect.objectContaining({
                  reason: "icebreaker_payment",
                  sourceDefinitionId: 1053,
                  cardDefinitionId: 1041,
                  removedCounterAmount: Math.min(capacity, 2),
                  remainingCounters: Math.max(0, capacity - 2),
                }),
              ]),
            );
          }
          if (kind === "return") expect(html).toMatch(/Bank|bank|banque/);
          expect(html).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined|missing/,
          );
          const hidden =
            side === "runner"
              ? [...state.corp.hq, ...state.corp.rd]
              : state.runner.grip;
          for (const id of hidden)
            expect(JSON.stringify(event)).not.toContain('"' + id + '"');
        }
      }
    }
    for (const numbered of [false, true]) {
      const native = getPlayerView(s, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const action = view.legalActions.find(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      )!;
      expect(action.costs[0]?.credits).toBe(2);
      const label = boardCardActionLabel(view, action, presentations, locale);
      expect(label).toContain(presentations[449]!.title);
      expect(label).not.toContain(locale === "de" ? "Geduld" : "Patience");
    }
  },
);
