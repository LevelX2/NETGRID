import { markupAttributes, markupElementTexts, markupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import {
  reserveTradeFixture,
  installMarket,
  prepareTrade,
  nextTradeTurn,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/reserve-trade-fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { moveDistinctRunnerCardToGrip } from "../../../packages/engine/src/test-fixtures/spare-part-memory-fixture";
import { SparePartBoard } from "../features/game-board/spare-part-board.fixture";
import { CardView } from "../features/cards/CardView";
import {
  runAwareActionButtonLabel,
  boardCardActionLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
afterEach(() => vi.restoreAllMocks());

it.each(["de", "en", "fr"] as const)(
  "shows distinct spare part names in the menu and the complete action on hover in %s",
  (locale) => {
    const f = reserveTradeFixture(351, [
      { id: 351, quantity: 1 },
      { id: 227, quantity: 1 },
    ]);
    moveDistinctRunnerCardToGrip(f.state, 351, [f.target]);
    moveDistinctRunnerCardToGrip(f.state, 227, []);
    const state = installMarket(f.state, f.source);
    const native = getPlayerView(state, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const offers = view.legalActions.filter(
        (a) =>
          a.source === f.source &&
          a.payload?.cardImplementationEffectKind ===
            "prepare_next_turn_reserve_trade",
      );
      expect(offers.length).toBeGreaterThanOrEqual(3);
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <SparePartBoard view={view} selected={f.source} />
        </IntlProvider>,
      );
      const labels = markupElementTexts(html, "button", { name: "data-spare-part", value: "true" });
      expect(new Set(labels).size).toBe(offers.length);
      for (const action of offers) {
        const target = boardCardActionLabel(
          view,
          action,
          undefined,
          locale,
          "sparePart",
        );
        expect(labels.some((label) => label.includes(target))).toBe(true);
        expect(markupAttributes(html, "button", "data-tooltip")).toContain(
          boardCardActionLabel(view, action, undefined, locale),
        );
      }
    }
  },
);
it.each(["de", "en", "fr"] as const)(
  "renders preparation, all delivery options and actual chronicle in %s",
  (locale) => {
    const t = createTranslator({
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
    const original = registry.cardImplementationForDefinitionId;
    for (const [actions, saleCredits, installDiscount] of [
      [1, 4, 2],
      [2, 6, 3],
    ] as const) {
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const impl = original(id);
        return id === 1238
          ? {
              ...impl!,
              runnerReserveTrade: {
                ...impl!.runnerReserveTrade!,
                actions,
                saleCredits,
                installDiscount,
              },
            }
          : impl;
      });
      for (const mode of ["sell", "install"]) {
        const f = reserveTradeFixture();
        let state = installMarket(f.state, f.source);
        for (const view of [
          getPlayerView(state, "runner"),
          buildMatchPlayerOffer(getPlayerView(state, "runner")),
        ]) {
          const offer = view.legalActions.find(
            (a) =>
              a.payload?.cardImplementationEffectKind ===
              "prepare_next_turn_reserve_trade",
          )!;
          expect(offer.costs.reduce((sum,cost) => sum + (cost.clicks ?? 0), 0)).toBe(actions);
          const label = boardCardActionLabel(view, offer, titles, locale);
          expect(runAwareActionButtonLabel(view, offer, titles, locale)).toBe(
            label,
          );
          expect(label).toContain(titles[351]!.title);
          expect(label).not.toContain(titles[1238]!.title);
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <CardView
                card={view.own.rig!.find((c) => c.instanceId === f.source)!}
                displayMode="text-card"
                selected
                actions={[offer]}
                actionLabelForAction={(a) =>
                  boardCardActionLabel(view, a, titles, locale)
                }
                onAction={() => {}}
              />
            </IntlProvider>,
          );
          expect(markupText(html)).toContain(label);
        }
        const beforeClicks = state.runner.clicks;
        state = prepareTrade(state, f.source, f.target);
        expect(state.runner.clicks).toBe(beforeClicks - actions);
        expect(state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(f.source);
        const snapshots = [state];
        state = nextTradeTurn(state);
        snapshots.push(state);
        for (const view of [
          getPlayerView(state, "runner"),
          buildMatchPlayerOffer(getPlayerView(state, "runner")),
        ]) {
          const choice = view.pendingChoice!;
          expect(choicePromptPresentationLabel(choice, locale)).toBe(
            actionPresentationText(locale, "choicePromptReserveTrade"),
          );
          const labels = choice.options.map((o) =>
            choiceOptionPresentationLabel(choice, o, locale, titles, view),
          );
          expect(new Set(labels).size).toBe(labels.length);
          expect(labels).toContain(
            actionPresentationText(locale, "choiceSellReserveTrade", {
              card: titles[351]!.title,
              credits: saleCredits,
            }),
          );
          expect(choice.options.map((o) => o.metadata?.optionKind).sort()).toEqual(["install", "sell"]);
          expect(labels).not.toContain(
            actionPresentationText(locale, "choiceReturnReserveTrade", {
              card: titles[351]!.title,
            }),
          );
          expect(
            labels[choice.options.findIndex((o) => o.runnerInstallAction)],
          ).toContain(String(4 - installDiscount));
        }
        const option = state.pendingChoice!.options.find((o) =>
          mode === "install" ? !!o.runnerInstallAction : o.id === mode,
        )!;
        const beforeCredits = state.runner.credits;
        state = applyChoice(state, "runner", option.id);
        expect(state.runner.credits).toBe(beforeCredits + (mode === "sell" ? saleCredits : -(4 - installDiscount)));
        expect(state.runner.rig.programs.includes(f.target) || state.runner.rig.hardware.includes(f.target) || state.runner.rig.resources.includes(f.target)).toBe(mode === "install");
        expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
        snapshots.push(state);
        for (const snapshot of snapshots)
          for (const side of ["runner", "corp"] as const) {
            const events = getPlayerView(snapshot, side).publicEvents.slice(
              f.state.eventLog.length,
            );
            const expected: string[] = [];
            for (const event of events)
              for (const c of event.publicPayload.programReserveChanges ?? []) {
                expect(c.sourceDefinitionId).toBe(1238);
                expect(c.targetDefinitionId).toBe(351);
                if (c.status === "sold") expect(c.credits).toBe(saleCredits);
                if (c.status === "installed") expect(c.credits).toBe(4 - installDiscount);
                const key =
                  c.status === "prepared" ? "trade_prepared" : c.status;
                const text = t(`details.programReserve_${key}`, {
                  source: titles[1238]!.title,
                  target: titles[351]!.title,
                  actions,
                  ...(c.credits === undefined ? {} : { credits: c.credits }),
                });
                expect(
                  formatChronicleEvent(event, side, {
                    translate: t,
                    cardPresentationsById: titles,
                  }).title,
                ).toContain(text);
                expected.push(text);
              }
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={events}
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
            const text = markupText(html);
            for (const line of expected)
              expect(text).toContain(
                line.replace(/\s(?:Credits?|credits?|crédits?)\b/g, ""),
              );
            expect(text).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined/,
            );
          }
      }
      vi.restoreAllMocks();
    }
  },
);
