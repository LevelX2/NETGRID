import { accessibleCreditText } from "../test-utils/markup";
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
    // Capacity 3 is a synthetic sensitivity variant of the card registry.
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
    const bits = (state: typeof started, id: string) =>
      state.cardInstances[id]?.counters?.bit ?? 0;
    expect(bits(started, f.runabout)).toBe(capacity);
    expect(bits(returned, f.runabout)).toBe(0);
    expect(bits(s, f.runabout)).toBe(capacity);
    expect(bits(paid, f.runabout)).toBe(Math.max(0, capacity - 2));
    expect(bits(s, f.breaker) - bits(paid, f.breaker)).toBe(
      Math.max(0, 2 - capacity),
    );
    expect(paid.runner.credits).toBe(s.runner.credits);
    expect(paid.run?.brokenSubroutineIndexes).toContain(0);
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
          const text = accessibleCreditText(html);
          expect(text).toContain(presentations[1053]!.title);
          if (kind === "start")
            expect(event.publicPayload.resolvedEffects).toEqual(
              expect.arrayContaining([
                expect.objectContaining({
                  sourceDefinitionId: 1053,
                  addedCounterAmount: capacity,
                }),
              ]),
            );
          if (kind === "return")
            expect(event.publicPayload.resolvedEffects).toEqual(
              expect.arrayContaining([
                expect.objectContaining({
                  sourceDefinitionId: 1053,
                  removedCounterAmount: capacity,
                  reason: "run_end",
                }),
              ]),
            );
          expect(text).toMatch(
            new RegExp(
              "(?:^|\\D)" +
                (kind === "pay" ? Math.min(capacity, 2) : capacity) +
                "(?:\\D|$)",
            ),
          );
          if (kind === "pay") {
            expect(text).toContain(presentations[1041]!.title);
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
          if (kind === "return") expect(text).toMatch(/Bank|bank|banque/);
          expect(text).not.toMatch(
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
      expect(
        action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      ).toBe(2);
      const label = boardCardActionLabel(view, action, presentations, locale);
      expect(label).toContain(presentations[449]!.title);
      expect(label).not.toContain(presentations[1041]!.title);
    }
  },
);
