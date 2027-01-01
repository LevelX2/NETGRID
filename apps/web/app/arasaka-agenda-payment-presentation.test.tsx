import type { GameState } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
  agendaPoints,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { nextTradeTurn } from "../../../packages/engine/src/test-fixtures/reserve-trade-fixture";
import {
  arasakaInstall,
  stealArasakaAgendaPoint,
  arasakaReserveFixture,
  arasakaHeapFixture,
} from "../../../packages/engine/src/test-fixtures/arasaka-reserve-origin";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  replayEvents,
  hashState,
  applyAction,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  actionCostChips,
  boardCardActionLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import { presentation } from "../test-utils/chronicle-run-start";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { accessibleCreditText, markupElementTexts } from "../test-utils/markup";
import { LegalActionsPanel } from "../features/actions/LegalActionsPanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import type { PlayerView as PresentedPlayerView } from "../lib/presented-player-view";
import {
  reserveWorkshopFixture,
  installWorkshop,
  prepareWorkshop,
} from "../../../packages/engine/src/test-fixtures/reserve-workshop-fixture";
import { paidRunnerInstallAgendaPoints } from "../features/chronicle/model/credit-payment";
import { messages } from "../test-utils/chronicle-run-start";

const cards = listPublicCardViews();
const locales = ["de", "en", "fr"] as const;
const sides = ["corp", "runner"] as const;
const modes = ["simple", "medium", "full"] as const;
// Semantic amounts/unit terms, not a frozen sentence or layout. These are
// shared action-display/localization contracts; no card-name/zone inference.
const apUnit = { de: "Agendapunkt", en: "agenda point", fr: "point de projet" };
const creditUnit = { de: "Credits", en: "credits", fr: "crédits" };
const oneAgenda = (locale: (typeof locales)[number]) => `1 ${apUnit[locale]}`;
function count(text: string, item: string) {
  return text.split(item).length - 1;
}
function titlesFor(locale: (typeof locales)[number]) {
  return Object.fromEntries(
    cards.map((c) => [
      c.cardDefinitionId,
      { ...c, title: c.localizations?.[locale]?.title ?? c.title },
    ]),
  );
}
const noop = () => {};
function renderPanel(
  view: PresentedPlayerView,
  locale: (typeof locales)[number],
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={titlesFor(locale)}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage: locale,
            showSetBadges: false,
          }}
        >
          <LegalActionsPanel
            cardPreview={{
              cardDetailsById: {},
              displayMode: "placeholder",
              onFocusCard: noop,
            }}
            view={view}
            primaryActions={view.legalActions}
            contextualActions={[]}
            selectedContext={null}
            hasHiddenContextActions={false}
            disabled={false}
            selectedDiscardOptionIds={[]}
            selectedFieldCardChoiceOptionIds={[]}
            onAction={noop}
            onChoiceOption={noop}
            onChoiceOptions={noop}
            onDiscardChoiceToggle={noop}
            onFieldCardChoiceClear={noop}
            enrichCard={(card) => card}
            connection="online"
            onClearContext={noop}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}
function nextPublic(
  after: GameState,
  before: GameState,
  side: (typeof sides)[number],
) {
  return getPlayerView(after, side).publicEvents.filter(
    (e) => e.stateVersionAfter > before.stateVersion,
  );
}

it.each(locales)(
  "native Graumarkt choice shows actual bound 9 Credits plus 1 agenda point (%s)",
  (locale) => {
    const f = arasakaReserveFixture(true),
      titles = titlesFor(locale);
    const native = getPlayerView(f.choice, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!,
        option = choice.options.find((o) => !!o.runnerInstallAction)!;
      expect(option.runnerInstallAction!.payload?.installAgendaPointCost).toBe(
        1,
      );
      expect(option.runnerInstallAction!.costs).toEqual([
        { clicks: 0, credits: 9 },
      ]);
      const label = choiceOptionPresentationLabel(
        choice,
        option,
        locale,
        titles,
        view,
      );
      expect(count(label, `${9} ${creditUnit[locale]}`)).toBe(1);
      expect(count(label, oneAgenda(locale))).toBe(1);
      expect(count(label, titles[331]!.title)).toBe(1);
      const buttons = markupElementTexts(
        renderPanel(view, locale),
        "button",
        { name: "data-testid", value: "generic-choice-button" },
        true,
      );
      const installed = buttons.find((text) =>
        text.includes(oneAgenda(locale)),
      )!;
      expect(installed).toBeDefined();
      expect(count(installed, `9 ${creditUnit[locale]}`)).toBe(1);
      expect(count(installed, oneAgenda(locale))).toBe(1);
      expect(count(installed, titles[331]!.title)).toBe(1);
    }
  },
);

it.each(locales)(
  "native Graumarkt Chronik shows actual 9 Credits and paid 1 agenda point once (%s)",
  (locale) => {
    const f = arasakaReserveFixture(true),
      done = f.installed!;
    expect(agendaPoints(done, "runner")).toBe(
      agendaPoints(f.choice, "runner") - 1,
    );
    expect(done.runner.credits).toBe(f.choice.runner.credits - 9);
    expect(done.runner.clicks).toBe(f.choice.runner.clicks);
    for (const side of sides) {
      const ui = presentation(cards, locale, side),
        events = nextPublic(done, f.choice, side);
      expect(events).toHaveLength(1);
      const p = events[0]!.publicPayload;
      expect(p).toMatchObject({
        agendaPointCostPaid: 1,
        installCostPaid: 9,
        programReserveChanges: [
          {
            sourceDefinitionId: 1238,
            targetDefinitionId: 331,
            status: "installed",
            credits: 9,
          },
        ],
      });
      const direct = ui.show(events[0]!);
      expect(
        count([direct.title, direct.description].join(" "), oneAgenda(locale)),
      ).toBe(1);
      for (const mode of modes) {
        const text = ui.render(events, mode);
        expect(count(text, `9 ${creditUnit[locale]}`)).toBe(1);
        expect(count(text, oneAgenda(locale))).toBe(1);
      }
    }
  },
);

function checkReplay(initial: GameState, final: GameState) {
  const result = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(final));
  expect(result.state.randomDrawRecords).toEqual(final.randomDrawRecords);
  for (const side of sides)
    expect(nextPublic(result.state, initial, side)).toEqual(
      nextPublic(final, initial, side),
    );
  return result.state;
}

it.each(locales)(
  "normal Hand and Sev Heap share the actual price chip and installation AP receipt (%s)",
  (locale) => {
    const ar = arasakaReserveFixture(true),
      heap = arasakaHeapFixture(true),
      titles = titlesFor(locale);
    const direct = apply(ar.scored, "runner", arasakaInstall(ar.target));
    for (const [initial, before, done, target] of [
      [ar.initial, ar.scored, direct, ar.target],
      [heap.initial, heap.before, heap.installed!, heap.target],
    ] as const) {
      const native = getPlayerView(before, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const offer = view.legalActions.find(
          (a) => a.type === "install_card" && a.source === target,
        )!;
        expect(offer.payload?.installAgendaPointCost).toBe(1);
        expect(actionCostChips(offer, locale)).toEqual([
          { kind: "action", amount: 1, label: expect.any(String) },
          { kind: "credit", amount: 11, label: `11 ${creditUnit[locale]}` },
          { kind: "agenda", amount: 1, label: oneAgenda(locale) },
        ]);
        const markup = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CatalogCardPresentationsProvider value={titles}>
              <CardImagePreferenceContext.Provider
                value={{
                  cardLanguage: locale,
                  cardImageSourcePreference: "netgrid",
                  showSetBadges: false,
                }}
              >
                <CardActionsPopover
                  actions={[offer]}
                  anchorRef={{ current: null }}
                  disabled={false}
                  actionLabelForAction={(a, part) =>
                    boardCardActionLabel(view, a, titles, locale, part)
                  }
                  onAction={noop}
                />
              </CardImagePreferenceContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        const text = accessibleCreditText(markup);
        expect(count(text, `11 ${creditUnit[locale]}`)).toBe(1);
        expect(count(text, oneAgenda(locale))).toBe(1);
        expect(markup).not.toContain('data-credit-amount="1"');
      }
      expect(done.runner.credits).toBe(before.runner.credits - 11);
      expect(done.runner.clicks).toBe(before.runner.clicks - 1);
      expect(agendaPoints(done, "runner")).toBe(
        agendaPoints(before, "runner") - 1,
      );
      expect(done.runner.rig.hardware).toContain(target);
      expect(done.cardInstances[target]!.counters?.bit).toBe(3);
      const replayed = checkReplay(initial, done);
      for (const side of sides) {
        const ui = presentation(cards, locale, side),
          events = nextPublic(done, before, side);
        expect(events).toHaveLength(1);
        expect(events[0]!.publicPayload).toMatchObject({
          agendaPointCostPaid: 1,
          installCostPaid: 11,
        });
        for (const mode of modes) {
          const text = ui.render(events, mode);
          expect(count(text, `11 ${creditUnit[locale]}`)).toBe(1);
          expect(count(text, oneAgenda(locale))).toBe(1);
          expect(text).toContain(titles[331]!.title);
          expect(ui.render(nextPublic(replayed, before, side), mode)).toEqual(
            text,
          );
        }
      }
    }
  },
);

it.each(locales)(
  "sale, no-point and ordinary hardware, and actual Workshop keep never invent AP (%s)",
  (locale) => {
    const ar = arasakaReserveFixture(true),
      poor = arasakaReserveFixture(false),
      ordinary = arasakaReserveFixture(false, 351),
      poorHeap = arasakaHeapFixture(false),
      titles = titlesFor(locale);
    expect(
      getPlayerView(poor.scored, "runner").legalActions.some(
        arasakaInstall(poor.target),
      ),
    ).toBe(false);
    expect(
      getPlayerView(poorHeap.before, "runner").legalActions.some(
        arasakaInstall(poorHeap.target),
      ),
    ).toBe(false);
    const wf = reserveWorkshopFixture(331);
    wf.state.runner.clicks = 12;
    wf.state.runner.credits = 40;
    putCorpRootInRemote(wf.state, 588);
    const initial = structuredClone(wf.state);
    const scored = stealArasakaAgendaPoint(initial);
    const choice = nextTradeTurn(
      prepareWorkshop(installWorkshop(scored, wf.source), wf.source, wf.target),
    );
    const keep = applyChoice(choice, "runner", "keep");
    expect(keep.runner.credits).toBe(choice.runner.credits);
    expect(keep.runner.clicks).toBe(choice.runner.clicks);
    expect(agendaPoints(keep, "runner")).toBe(agendaPoints(choice, "runner"));
    for (const [state, installAP] of [
      [ar.choice, true],
      [poor.choice, false],
      [ordinary.choice, false],
      [choice, true],
    ] as const) {
      const runner = getPlayerView(state, "runner"),
        corp = getPlayerView(state, "corp");
      expect(corp.pendingChoice).toBeUndefined();
      expect(buildMatchPlayerOffer(corp).pendingChoice).toBeUndefined();
      expect(JSON.stringify(corp)).not.toContain('"runnerInstallAction"');
      for (const view of [runner, buildMatchPlayerOffer(runner)]) {
        const c = view.pendingChoice!;
        for (const o of c.options) {
          const label = choiceOptionPresentationLabel(
            c,
            o,
            locale,
            titles,
            view,
          );
          expect(count(label, oneAgenda(locale))).toBe(
            o.runnerInstallAction && installAP ? 1 : 0,
          );
        }
      }
    }
    for (const [origin, before, done, credits] of [
      [ar.initial, ar.choice, ar.sold, 4],
      [poor.initial, poor.choice, poor.sold, 4],
      [ordinary.initial, ordinary.choice, ordinary.installed!, -2],
      [initial, choice, keep, 0],
    ] as const) {
      expect(done.runner.credits).toBe(before.runner.credits + credits);
      expect(agendaPoints(done, "runner")).toBe(agendaPoints(before, "runner"));
      expect(done.runner.clicks).toBe(before.runner.clicks);
      const replayed = checkReplay(origin, done);
      for (const side of sides) {
        const ui = presentation(cards, locale, side),
          events = nextPublic(done, before, side);
        expect(events).toHaveLength(1);
        expect(events[0]!.publicPayload.agendaPointCostPaid ?? 0).toBe(0);
        for (const mode of modes) {
          const text = ui.render(events, mode);
          expect(text).not.toContain(oneAgenda(locale));
          expect(ui.render(nextPublic(replayed, before, side), mode)).toEqual(
            text,
          );
        }
      }
    }
    const stale = getLegalActions(ar.choice, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const result = applyAction(ar.installed!, {
      matchId: ar.installed!.matchId,
      side: "runner",
      actionId: stale.actionId,
      clientKnownStateVersion: ar.choice.stateVersion,
      selectedChoices: {
        choiceId: ar.choice.pendingChoice!.choiceId,
        selectedOptionIds: [ar.option!.id],
      },
    });
    expect(result.ok).toBe(false);
    expect(result.state).toEqual(ar.installed!);
  },
);

it.each(locales)(
  "cost presentation uses only bound or actually paid AP, never a quote or unrelated event (%s)",
  (locale) => {
    const f = arasakaReserveFixture(true),
      native = getPlayerView(f.choice, "runner");
    const action = native.pendingChoice!.options.find(
      (o) => !!o.runnerInstallAction,
    )!.runnerInstallAction!;
    const { installAgendaPointCost: _quoted, ...noQuote } = action.payload!;
    const noOffer = { ...action, payload: noQuote };
    expect(
      actionCostChips(noOffer, locale).some((c) => c.kind === "agenda"),
    ).toBe(false);
    expect(
      actionCostChips(
        { ...noOffer, payload: { ...noQuote, installAgendaPointCost: 0 } },
        locale,
      ).some((c) => c.kind === "agenda"),
    ).toBe(false);
    expect(
      actionCostChips(
        {
          ...noOffer,
          type: "rez_card",
          payload: { ...noQuote, installAgendaPointCost: 1 },
        },
        locale,
      ).some((c) => c.kind === "agenda"),
    ).toBe(false);
    expect(() =>
      actionCostChips(
        { ...noOffer, payload: { ...noQuote, installAgendaPointCost: -1 } },
        locale,
      ),
    ).toThrow("install_agenda_point_cost_invalid");
    expect(
      actionCostChips(
        { ...noOffer, payload: { ...noQuote, installAgendaPointCost: 2 } },
        locale,
      ).find((c) => c.kind === "agenda")?.label,
    ).toBe(
      { de: "2 Agendapunkte", en: "2 agenda points", fr: "2 points de projet" }[
        locale
      ],
    );
    const event = nextPublic(f.installed!, f.choice, "runner")[0]!;
    const { agendaPointCostPaid: _paid, ...withoutPaid } = event.publicPayload;
    const ui = presentation(cards, locale, "runner");
    // Deliberately incomplete/corrupt synthetic display-only counterprobes,
    // never game actions. A quoted point does not become an actual payment.
    for (const payload of [
      { ...withoutPaid, installAgendaPointCost: 1 },
      { ...withoutPaid, agendaPointCostPaid: 0 },
    ]) {
      const e = { ...event, publicPayload: payload };
      expect(paidRunnerInstallAgendaPoints(e)).toBeUndefined();
      expect(ui.show(e).title).not.toContain(oneAgenda(locale));
    }
    expect(() =>
      paidRunnerInstallAgendaPoints({
        ...event,
        publicPayload: { ...event.publicPayload, agendaPointCostPaid: -1 },
      }),
    ).toThrow("chronicle_install_agenda_point_payment_invalid");
    const { installCostPaid: _credits, ...withoutInstallDebit } =
      event.publicPayload;
    expect(() =>
      paidRunnerInstallAgendaPoints({
        ...event,
        publicPayload: withoutInstallDebit,
      }),
    ).toThrow("chronicle_install_payment_amount_invalid");
    const sale = nextPublic(f.sold, f.choice, "runner")[0]!;
    expect(
      paidRunnerInstallAgendaPoints({
        ...sale,
        publicPayload: { ...sale.publicPayload, agendaPointCostPaid: 1 },
      }),
    ).toBeUndefined();
  },
);
