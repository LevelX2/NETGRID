import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
afterEach(() => vi.restoreAllMocks());
import {
  apply,
  encounterIce,
  finishRun,
  nextRunnerTurn,
  oneHandClappingSetup,
} from "../../../packages/engine/src/test-fixtures/one-hand-clapping-fixture";
import { accessibleCreditText } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board-ui";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    [0, 2, 3].map((price) => ({ locale, price })),
  ),
)(
  "renders installation, paid break and exact refill in $locale at price $price from both sides",
  ({ locale, price }) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1046 || !impl
          ? impl
          : {
              ...impl,
              icebreakerAbilities: impl.icebreakerAbilities!.map((a) => ({
                ...a,
                cost: { kind: "credit" as const, amount: price },
              })),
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
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = oneHandClappingSetup();
    const encountered = encounterIce(f.state, "hq", 449);
    const broken = apply(
      encountered,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    const refreshed = nextRunnerTurn(finishRun(broken));
    const bits = (state: typeof f.state) =>
      state.cardInstances[f.breaker]!.counters?.bit ?? 0;
    // Synthetic prices above test the generic payment path, not printed card changes.
    expect(f.state.runner.credits).toBe(f.before.runner.credits - 9);
    expect(bits(f.state)).toBe(3);
    expect(encountered.runner.credits).toBe(broken.runner.credits);
    expect(bits(encountered) - bits(broken)).toBe(price);
    expect(bits(refreshed) - bits(broken)).toBe(price);
    expect(broken.run?.brokenSubroutineIndexes).toContain(0);
    for (const [kind, state, amount] of [
      ["install", f.state, 3],
      ["break", broken, price],
      ["refresh", refreshed, price],
    ] as const) {
      if (kind === "refresh" && price === 0) continue;
      for (const side of ["runner", "corp"] as const) {
        const view = getPlayerView(state, side);
        const event = view.publicEvents.at(-1)!;
        const title = [
          formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: presentations,
          }).title,
          ...withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate).map((i) => i.title),
        ].join(" ");
        expect(title).toContain(presentations[1046]!.title);
        if (amount > 0)
          expect(title).toMatch(new RegExp(`\\b${amount}\\b`, "u"));
        else
          expect(title).toContain(
            { de: "Kostenfrei.", en: "Free of charge.", fr: "Sans frais." }[
              locale
            ],
          );
        if (kind === "break")
          expect(title).toContain(presentations[449]!.title);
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
          const visible = accessibleCreditText(html);
          expect(visible).toContain(presentations[1046]!.title);
          if (amount > 0)
            expect(visible).toMatch(
              new RegExp(
                `\\b${amount}\\s+(?:[\\p{L}-]+\\s+)?(?:credits?|crédits?)\\b`,
                "iu",
              ),
            );
          else
            expect(html).toContain(
              { de: "Kostenfrei.", en: "Free of charge.", fr: "Sans frais." }[
                locale
              ],
            );
          expect(html).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined|missing/,
          );
        }
        const hidden =
          side === "runner"
            ? [...state.corp.hq, ...state.corp.rd]
            : state.runner.grip;
        for (const id of hidden)
          expect(JSON.stringify(event)).not.toContain('"' + id + '"');
      }
    }
    for (const numbered of [false, true]) {
      const native = getPlayerView(encountered, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const action = view.legalActions.find(
        (a) => a.source === f.breaker && a.type === "break_subroutine",
      )!;
      expect(action).toBeDefined();
      expect(action.payload?.breakerCreditsPaid).toBeUndefined();
      expect(
        action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      ).toBe(price);
      const label = boardCardActionLabel(view, action, presentations, locale);
      expect(label).not.toContain(presentations[1046]!.title);
      expect(label).toContain(presentations[449]!.title);
      expect(label).toMatch(/(?:HQ|QG) ICE 1/);
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders both actual Stealth sources in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const f = oneHandClappingSetup(442, true);
    f.state.cardInstances[f.cloak!]!.counters = { bit: 1 };
    const encounter = encounterIce(f.state, "hq", 442);
    const once = apply(
      encounter,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.breaker &&
        a.payload?.subroutineIndex === 0,
    );
    const twice = apply(
      once,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.breaker &&
        a.payload?.subroutineIndex === 1,
    );
    const mixed = [once, twice].find(
      (s) =>
        String(
          s.eventLog.at(-1)?.publicPayload.breakerCreditSourceDefinitionIds,
        ).split(",").length === 2,
    )!;
    expect(mixed).toBeDefined();
    const previous = mixed === once ? encounter : once;
    for (const id of [f.breaker, f.cloak!]) {
      expect(
        (previous.cardInstances[id]!.counters?.bit ?? 0) -
          (mixed.cardInstances[id]!.counters?.bit ?? 0),
      ).toBe(1);
    }
    expect(mixed.runner.credits).toBe(previous.runner.credits);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(mixed, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        breakerCreditsPaid: 2,
        breakerCreditSourceAmounts: "1,1",
        breakerPoolCreditsPaid: 0,
      });
      expect(
        String(event.publicPayload.breakerCreditSourceDefinitionIds)
          .split(",")
          .map(Number)
          .sort((a, b) => a - b),
      ).toEqual([223, 1046]);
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
        const visible = accessibleCreditText(html);
        expect(visible).toContain(presentations[1046]!.title);
        expect(visible).toContain(presentations[223]!.title);
        expect(visible).toContain(presentations[442]!.title);
        expect(visible).toMatch(/2.*(?:Credits|credits|crédits)/);
        expect(visible).toMatch(new RegExp("1.*" + presentations[1046]!.title));
        expect(visible).toMatch(new RegExp("1.*" + presentations[223]!.title));
      }
    }
  },
);
