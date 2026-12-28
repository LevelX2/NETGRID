import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import {
  fixture,
  begin,
  endRun,
  apply,
  offer,
  strength,
} from "../../../packages/engine/src/test-fixtures/snowball-beta-fixture";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import { boardCardActionLabel } from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
afterEach(() => vi.restoreAllMocks());

it.each(["de", "en", "fr"] as const)(
  "shows native/numbered offers and actual strength/reserve results in %s to both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = titles[1044]!.title;
    for (const price of [0, 1, 2]) {
      const original = registry.cardImplementationForDefinitionId;
      const implementation = structuredClone(original(1044)!);
      for (const ability of implementation.icebreakerAbilities!) {
        ability.cost.amount = price;
        if (ability.kind === "break_subroutine") {
          ability.count = 2;
          ability.onSuccessfulBreak = [
            {
              kind: "mark_run_end_source_counter_award",
              counterType: "bit",
              amount: price + 1,
            },
          ];
        }
      }
      const spy = vi
        .spyOn(registry, "cardImplementationForDefinitionId")
        .mockImplementation((id) =>
          id === 1044 ? implementation : original(id),
        );
      const f = fixture({ cloaks: 2 });
      const started = begin(f.state);
      const native = getPlayerView(started, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const pump =
          view.legalActions.find(
            (a) =>
              a.type === "pump_breaker" &&
              a.payload?.breakerDefinitionId === 1044,
          ) ?? view.legalActions.find((a) => a.type === "pump_breaker")!;
        const breaks = view.legalActions.find(
          (a) =>
            a.type === "break_subroutine" &&
            a.payload?.breakSubroutineCount === 2,
        )!;
        expect(pump).toBeDefined();
        expect(breaks).toBeDefined();
        expect(pump.costs.reduce((sum,cost) => sum + (cost.credits ?? 0), 0)).toBe(price);
        expect(breaks.costs.reduce((sum,cost) => sum + (cost.credits ?? 0), 0)).toBe(price);
        expect(boardCardActionLabel(view, pump, titles, locale)).toContain(
          actionPresentationText(locale, "actionStrengthIncrease", {
            amount: "+1",
          }),
        );
        expect(boardCardActionLabel(view, breaks, titles, locale)).toContain(
          actionPresentationText(locale, "actionBreakNumberedSubroutines", {
            numbers: "1, 2",
          }),
        );
        expect(
          boardCardActionLabel(view, breaks, titles, locale),
        ).not.toContain(source);
      }
      const pumped = apply(
        started,
        offer(started, "pump_breaker", (a) => a.source === f.breaker),
      );
      const broken = apply(
        pumped,
        offer(
          pumped,
          "break_subroutine",
          (a) => a.subroutineIndexes?.length === 2,
        ),
      );
      const ended = endRun(broken);
      expect(strength(pumped, f.breaker)).toBe(1);
      expect(strength(broken, f.breaker)).toBe(3);
      expect(broken.run?.brokenSubroutineIndexes.slice().sort()).toEqual([0, 1]);
      expect(broken.runner.credits).toBe(started.runner.credits);
      const stealthBalance = (state: typeof started) => f.cloaks.reduce((sum,id) => sum + (state.cardInstances[id]!.counters?.bit ?? 0), 0);
      expect(stealthBalance(started) - stealthBalance(broken)).toBe(2 * price);
      expect(broken.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
      expect(ended.cardInstances[f.breaker]!.counters?.bit).toBe(price + 1);
      expect(strength(ended, f.breaker)).toBe(0);
      for (const side of ["runner", "corp"] as const) {
        for (const [state, expected] of [
          [pumped, [source, "1"]],
          [
            broken,
            [
              translate("effect.icebreakerSelfStrengthAdded", {
                card: source,
                amount: 2,
              }),
            ],
          ],
          [
            ended,
            [
              translate("effect.icebreakerSelfStrengthEnded", {
                card: source,
                amount: 2,
              }),
              translate("details.hostedAdded", { source, amount: price + 1 }),
            ],
          ],
        ] as const) {
          const event = getPlayerView(state, side).publicEvents.at(-1)!;
          if (state === ended) {
            const award = event.publicPayload.resolvedEffects?.find((effect) => effect.kind === "add_hosted_credits" && effect.sourceDefinitionId === 1044);
            expect(award?.amount).toBe(price + 1);
          }
          const items = [
            ...(!withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))
              ? [
                  formatChronicleEvent(event, side, {
                    translate,
                    cardPresentationsById: titles,
                  }),
                ]
              : []),
            ...withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, translate),
          ];
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          for (const text of expected) {
            expect(items.map((i) => i.title).join(" ")).toContain(text);
            expect(
              accessibleCreditText(html),
            ).toContain(text);
          }
          expect(html).not.toMatch(/Aktion ausgeführt|Auswahl aufgelöst/);
          const hidden =
            side === "runner"
              ? [...state.corp.hq, ...state.corp.rd]
              : state.runner.grip;
          for (const id of hidden)
            expect(JSON.stringify(event)).not.toContain('"' + id + '"');
        }
      }
      spy.mockRestore();
    }
  },
);
