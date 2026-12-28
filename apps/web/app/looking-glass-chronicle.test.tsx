import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import {
  apply,
  encounterIce,
  lookingGlassSetup,
  finishRun,
  nextTurn,
} from "../../../packages/engine/src/test-fixtures/looking-glass-fixture";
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

afterEach(() => vi.restoreAllMocks());
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    [0, 3].flatMap((price) =>
      [-2, 1].map((delta) => ({ locale, price, delta })),
    ),
  ),
)(
  "renders signed change $delta, price $price, run duration and exact replacement in $locale",
  ({ locale, price, delta }) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1045 || !impl
          ? impl
          : {
              ...impl,
              icebreakerAbilities: impl.icebreakerAbilities!.map((a) =>
                a.kind === "increase_strength"
                  ? {
                      ...a,
                      amount: Math.sign(a.amount) * Math.abs(delta),
                      cost: { kind: "credit" as const, amount: price },
                    }
                  : a,
              ),
            };
      },
    );
    const f = lookingGlassSetup(4 + delta, true);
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
    const encounter = encounterIce(f.state, "hq", 449);
    for (const numbered of [false, true]) {
      const native = getPlayerView(encounter, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter(
        (a) => a.source === f.glass && a.type === "pump_breaker",
      );
      expect(actions).toHaveLength(2);
      for (const action of actions) {
        const label = boardCardActionLabel(view, action, presentations, locale);
        expect(label).toContain(
          `${Number(action.payload?.pumpStrengthAmount) < 0 ? "−" : "+"}${Math.abs(delta)}`,
        );
        expect(label).not.toContain(
          presentations[1045]!.title,
        );
        expect(label).not.toContain("+-");
        expect(action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(price);
      }
    }
    const pumped = apply(
      encounter,
      "runner",
      (a) =>
        a.type === "pump_breaker" &&
        a.source === f.glass &&
        a.payload?.pumpStrengthAmount === delta,
    );
    const strength = (state: typeof pumped) => getPlayerView(state, "runner").own.rig!.find(c => c.instanceId === f.glass)!.strength;
    expect(strength(pumped)).toBe(strength(encounter)! + delta);
    const broken = apply(
      pumped,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.glass,
    );
    expect(broken.run?.brokenSubroutineIndexes).toContain(0);
    const ended = finishRun(broken);
    expect(ended.run).toBeUndefined();
    expect(strength(ended)).toBe(strength(encounter));
    const renewed = nextTurn(ended);
    expect(renewed.cardInstances[f.glass]?.counters?.bit).toBe(2);
    for (const [kind, state] of [
      ["install", f.state],
      ["pump", pumped],
      ["break", broken],
      ["end", ended],
      ["refresh", renewed],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents;
        const event =
          kind === "install"
            ? events.find(
                (e) =>
                  e.publicPayload.cardDefinitionId === 1045 &&
                  e.type === "install_card",
              )!
            : events.at(-1)!;
        const items = [
          formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: presentations,
          }),
          ...withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate),
        ];
        const title = items.map((i) => i.title).join(" ");
        // A zero-price pump and an external-only break need not produce a replacement receipt.
        if (kind === "refresh" && price === 0) continue;
        expect(title).toContain(presentations[1045]!.title);
        if (kind === "pump") {
          expect(title).toContain(String(Math.abs(delta)));
          const german = formatChronicleEvent(event, side, {
            cardPresentationsById: presentations,
          });
          expect(german.description).toContain(
            `${delta < 0 ? "−" : "+"}${Math.abs(delta)} Stärke bis zum Ende des Runs`,
          );
          expect(title).toMatch(
            delta < 0 ? /gesenkt|reduced|réduit/ : /erhöht|increased|augmenté/,
          );
        }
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
          expect(html).toContain(presentations[1045]!.title);
          expect(html).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined|missing|\+−|\+-/,
          );
          if (kind === "pump" && detailMode === "full") {
            expect(html).toContain(
              `${delta < 0 ? "−" : "+"}${Math.abs(delta)}`,
            );
            expect(html).toMatch(/Runende|end of the run|fin du piratage/);
            expect(html).toContain(String(price));
          }
        }
      }
    }
  },
);
