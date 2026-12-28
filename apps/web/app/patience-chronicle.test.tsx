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
  nextPatienceTurn,
  patienceSetup,
} from "../../../packages/engine/src/test-fixtures/patience-fixture";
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
  "shows real costs, numbered actions and delayed credits in $locale at price $price to both sides",
  ({ locale, price }) => {
    const reward = price === 3 ? 3 : 1;
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1041 || !impl
          ? impl
          : {
              ...impl,
              icebreakerAbilities: impl.icebreakerAbilities!.map((a) => ({
                ...a,
                cost: { kind: "credit" as const, amount: price },
                ...(a.kind === "break_subroutine"
                  ? {
                      onSuccessfulBreak: [
                        {
                          kind: "add_source_credits_at_run_end" as const,
                          amount: reward,
                        },
                      ],
                    }
                  : {}),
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
    const f = patienceSetup(442, true);
    const started = nextPatienceTurn(f.state);
    started.cardInstances[f.patience]!.counters = { bit: price * 3 };
    const encounter = encounterIce(started, "hq", 442);
    const pumped = apply(
      encounter,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.patience,
    );
    const once = apply(
      pumped,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.patience &&
        a.payload?.subroutineIndex === 0,
    );
    const twice = apply(
      once,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.patience &&
        a.payload?.subroutineIndex === 1,
    );
    const ended = apply(twice, "runner", (a) => a.type === "continue_run");
    // The test changes cost/reward and preloads reserve only in the synthetic fixture.
    const bits = (state: typeof started, id: string) =>
      state.cardInstances[id]!.counters?.bit ?? 0;
    const total = (state: typeof started) =>
      bits(state, f.patience) + bits(state, f.cloak!);
    for (const [prior, next] of [
      [encounter, pumped],
      [pumped, once],
      [once, twice],
    ] as const) {
      expect(total(prior) - total(next)).toBe(price);
      expect(next.runner.credits).toBe(prior.runner.credits);
    }
    expect(pumped.run?.pendingBreakerHostedCredits ?? []).toHaveLength(0);
    expect(once.run?.brokenSubroutineIndexes).toContain(0);
    expect(twice.run?.brokenSubroutineIndexes).toEqual([0, 1]);
    expect(
      (twice.run?.pendingBreakerHostedCredits ?? []).map((item) => [
        item.sourceCardId,
        item.amount,
      ]),
    ).toEqual([[f.patience, 2 * reward]]);
    expect(ended.run).toBeUndefined();
    expect(bits(ended, f.patience) - bits(twice, f.patience)).toBe(2 * reward);
    expect(bits(ended, f.cloak!)).toBe(bits(twice, f.cloak!));
    expect(ended.runner.credits).toBe(twice.runner.credits);
    for (const [kind, state] of [
      ["turn", started],
      ["pump", pumped],
      ["break", once],
      ["end", ended],
    ] as const) {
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
        expect(title).toContain(locale === "de" ? "Geduld" : "Patience");
        if (kind === "break") {
          expect(title).toContain(presentations[442]!.title);
          expect(event.publicPayload.subroutineIndex).toBe(0);
        }
        if (kind === "pump")
          expect(
            getPlayerView(pumped, "runner").own.rig?.find(
              (c) => c.instanceId === f.patience,
            )?.strength,
          ).toBe(3);
        if (kind === "end")
          expect(title).toMatch(new RegExp(`\\b${2 * reward}\\b`));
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
          expect(visible).toContain(locale === "de" ? "Geduld" : "Patience");
          expect(html).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined|missing/,
          );
          if (kind === "end")
            expect(visible).toMatch(
              new RegExp(String(2 * reward) + ".*(?:Credit|credit|crédit)"),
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
      const native = getPlayerView(pumped, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter(
        (a) =>
          a.source === f.patience &&
          ["break_subroutine", "pump_breaker"].includes(a.type),
      );
      expect(actions.length).toBeGreaterThan(0);
      for (const action of actions) {
        expect(
          action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
        ).toBe(price);
        const label = boardCardActionLabel(view, action, presentations, locale);
        expect(label).not.toContain(locale === "de" ? "Geduld" : "Patience");
        if (action.type === "break_subroutine") {
          expect(label).toContain(presentations[442]!.title);
          expect(label).toMatch(/(?:HQ|QG) ICE 1/);
        }
      }
    }
  },
);
