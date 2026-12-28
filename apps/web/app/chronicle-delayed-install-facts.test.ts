import { describe, expect, it } from "vitest";
import { parseFragment } from "parse5";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type {
  CardInstanceId,
  GameState,
  PublicGameEvent,
} from "@netgrid/shared";
import {
  apply,
  applyChoice,
  toRunnerTurn,
  scoreRunnerAgendaForTest,
  agendaPoints,
  setCardCounterForTest,
  moveRunnerCardCopyToGrip,
  installRunnerProgramForTest,
  cardCounterAmount,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { ChronicleEntry } from "../features/chronicle/ChronicleEntry";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const locales = ["de", "en", "fr"] as const;
const viewers = ["corp", "runner", "observer"] as const;
const publicCards = listPublicCardViews();
const catalog = (locale: (typeof locales)[number]) =>
  Object.fromEntries(
    publicCards.map((card) => [
      card.cardDefinitionId,
      { title: card.localizations?.[locale]?.title ?? card.title },
    ]),
  );
function translate(locale: (typeof locales)[number]) {
  return createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
}
function fixture(seed: string, targets: number[], sourceCount = 1) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed,
      runnerDeck: {
        id: `runner-${seed}`,
        name: "synthetic delayed-install fixture",
        side: "runner",
        identity: 587,
        cards: [
          { id: 388, quantity: sourceCount },
          ...[...new Set(targets)].map((id) => ({
            id,
            quantity: targets.filter((target) => target === id).length,
          })),
          { id: 595, quantity: 12 },
        ],
      },
      corpDeck: {
        id: `corp-${seed}`,
        name: "synthetic opponent fixture",
        side: "corp",
        identity: 3,
        cards: [
          { id: 588, quantity: 6 },
          { id: 589, quantity: 2 },
          { id: 596, quantity: 8 },
        ],
      },
      agendaPointsToWin: 7,
    }),
  );
  state.runner.credits = 40;
  state.runner.clicks = 20;
  state.runner.maxHandSize = 100;
  state.corp.maxHandSize = 100;
  for (let i = 0; i < sourceCount; i++) {
    const id = moveRunnerCardCopyToGrip(state, 388);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.payload?.cardId === id,
    );
  }
  return state;
}
function prepare(state: GameState, id: CardInstanceId) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "trigger_ability" &&
      a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
      a.payload?.targetCardId === id,
  );
}
function remove(state: GameState, id: CardInstanceId) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "trigger_ability" &&
      a.payload?.delayedInstallAbility === "remove_shell_counter" &&
      a.payload?.targetCardId === id,
  );
}
function nextTurn(state: GameState) {
  state = apply(state, "runner", (a) => a.type === "end_turn");
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  return apply(state, "corp", (a) => a.type === "end_turn");
}
function replay(initial: GameState, state: GameState) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(state));
  return result.state;
}
function byViewer(
  state: GameState,
  viewer: (typeof viewers)[number],
  id: number,
): PublicGameEvent {
  if (viewer === "observer")
    return spectatorEvent(
      projectEngineEventToPublicEvent(
        state.eventLog.find((event) => event.eventId === id)!,
      ),
    );
  return getPlayerView(state, viewer).publicEvents.find(
    (event) => event.eventId === id,
  )!;
}
function items(
  event: PublicGameEvent,
  viewer: (typeof viewers)[number],
  locale: (typeof locales)[number],
) {
  const t = translate(locale),
    cards = catalog(locale);
  const primary = formatChronicleEvent(event, viewer, {
    translate: t,
    cardPresentationsById: cards,
  });
  const suppressed = shouldSuppressChronicleEventItem(
    event,
    undefined,
    primary.hasProjectedOutcome,
  );
  return [
    ...(suppressed ? [] : [primary]),
    ...formatChronicleEffectItems(event, viewer, cards, t, {
      eventItemSuppressed: suppressed,
    }),
  ];
}
function assertRendered(
  item: ChronicleItem,
  locale: (typeof locales)[number],
  text: string,
) {
  expect(item.title).toContain(text);
  // The actual ChronicleEntry in both modes retains the full primary title.
  for (const detailMode of ["simple", "full"] as const) {
    const markup = renderToStaticMarkup(
      createElement(IntlProvider, {
        locale,
        messages: messages[locale],
        timeZone: "UTC",
        children: createElement(ChronicleEntry, {
          item,
          card: null,
          displayMode: "text-card",
          detailMode,
          groupKind: "neutral",
          onFocusCard: () => {},
        }),
      }),
    );
    type TextNode = {
      nodeName: string;
      value?: string;
      attrs?: { name: string; value: string }[];
      childNodes?: TextNode[];
    };
    function visibleText(node: TextNode): string {
      const label = node.attrs?.find(
        (attr) => attr.name === "aria-label",
      )?.value;
      if (
        node.attrs?.some(
          (attr) => attr.name === "role" && attr.value === "img",
        ) &&
        label
      )
        return label;
      return node.nodeName === "#text"
        ? (node.value ?? "")
        : (node.childNodes ?? []).map(visibleText).join("");
    }
    expect(visibleText(parseFragment(markup) as TextNode)).toContain(text);
  }
}
function verify(
  state: GameState,
  replayed: GameState,
  eventId: number,
  targetId: number,
  check: (
    item: ChronicleItem,
    t: ChronicleTranslate,
    locale: (typeof locales)[number],
  ) => void,
) {
  for (const viewer of viewers) {
    const actual = byViewer(state, viewer, eventId),
      restored = byViewer(replayed, viewer, eventId);
    expect(actual).toBeDefined();
    const live = JSON.parse(JSON.stringify(actual)) as PublicGameEvent;
    expect(restored).toEqual(live);
    for (const locale of locales) {
      const rendered = items(live, viewer, locale);
      expect(items(restored, viewer, locale)).toEqual(rendered);
      const matches = rendered.filter(
        (item) =>
          item.cardDefinitionId === targetId &&
          item.title.includes(catalog(locale)[388]!.title),
      );
      expect(matches).toHaveLength(1);
      const item = matches[0]!;
      expect(item).toMatchObject({
        cardTitle: catalog(locale)[targetId]!.title,
        visibility: "public",
      });
      check(item, translate(locale), locale);
    }
  }
}
const last = (state: GameState) => state.eventLog.at(-1)!;
const flags = (opened: boolean, installed: boolean, removed: boolean) => ({
  delayedInstallChoiceOpened: opened,
  delayedInstallInstalledTarget: installed,
  delayedInstallRemovedFromGame: removed,
});

describe("native delayed-install public receipts", () => {
  it("reports preparation, actual paid removal and the final memory choice independently", () => {
    let state = fixture("delayed-mu", [597, 597]);
    const victim = installRunnerProgramForTest(state, 597);
    state.runner.memoryLimit = state.runner.memoryUsed;
    const target = moveRunnerCardCopyToGrip(state, 597);
    const initial = structuredClone(state);
    state = prepare(state, target);
    const prep = last(state);
    expect(state.specialZones?.setAside).toContain(target);
    expect(prep.publicPayload).toMatchObject({
      abilityId: "set_aside_from_grip",
      sourceDefinitionId: 388,
      targets: { targetCardDefinitionId: 597 },
      amounts: { addedCounterAmount: 2, remainingCounters: 2 },
    });
    const before = state.runner.credits;
    state = remove(state, target);
    const first = last(state);
    expect(state.runner.credits).toBe(before - 1);
    expect(first.publicPayload).toMatchObject({
      ...flags(false, false, false),
      amounts: {
        paidCredits: 1,
        removedCounterAmount: 1,
        remainingCounters: 1,
      },
    });
    state = remove(state, target);
    const opening = last(state);
    expect(state.runner.credits).toBe(before - 2);
    expect(cardCounterAmount(state, target, "shell")).toBe(1);
    expect(opening.publicPayload).toMatchObject({
      ...flags(true, false, false),
      amounts: {
        paidCredits: 1,
        removedCounterAmount: 0,
        remainingCounters: 1,
      },
    });
    const option = state.pendingChoice!.options.find(
      (o) => o.value === victim,
    )!;
    state = applyChoice(state, "runner", option.id);
    const completion = last(state);
    expect(state.runner.credits).toBe(before - 2);
    expect(state.runner.rig.programs).toContain(target);
    expect(state.runner.heap).toContain(victim);
    expect(completion.publicPayload).toMatchObject({
      ...flags(false, true, false),
      amounts: {
        removedCounterAmount: 1,
        remainingCounters: 0,
        trashedCount: 1,
      },
      trashedCardDefinitionIds: "597",
    });
    expect(completion.publicPayload.amounts?.paidCredits).toBeUndefined();
    const restored = replay(initial, state);
    verify(state, restored, prep.eventId, 597, (item, t, locale) => {
      expect(item.title).toContain(catalog(locale)[388]!.title);
      expect(item.title).toContain(catalog(locale)[597]!.title);
      expect(item.title).toContain("2");
    });
    verify(state, restored, first.eventId, 597, (item, t, locale) =>
      assertRendered(
        item,
        locale,
        t("details.delayedInstallPaid", { amount: 1 }),
      ),
    );
    verify(state, restored, opening.eventId, 597, (item, t, locale) => {
      assertRendered(
        item,
        locale,
        t("details.delayedInstallPaid", { amount: 1 }),
      );
      expect(item.title).not.toContain(
        t("effect.shellCountersRemoved", {
          source: catalog(locale)[388]!.title,
          card: catalog(locale)[597]!.title,
          amount: 1,
        }),
      );
      expect(item.title).not.toContain(
        t("details.delayedInstallInstalled", {
          card: catalog(locale)[597]!.title,
        }),
      );
    });
    verify(state, restored, completion.eventId, 597, (item, t, locale) => {
      assertRendered(
        item,
        locale,
        t("details.delayedInstallInstalled", {
          card: catalog(locale)[597]!.title,
        }),
      );
      assertRendered(
        item,
        locale,
        t("details.muTrashed", {
          count: 1,
          cards: catalog(locale)[597]!.title,
        }),
      );
      expect(item.title).not.toContain(
        t("details.delayedInstallPaid", { amount: 1 }),
      );
    });
  });
  it.each([false, true])(
    "does not claim a breaker subtype before actual installation (memory=%s)",
    (memory) => {
      let state = fixture(`delayed-subtype-${memory}`, [150, 597]);
      const victim = memory
        ? installRunnerProgramForTest(state, 597)
        : undefined;
      if (victim) state.runner.memoryLimit = state.runner.memoryUsed;
      const target = moveRunnerCardCopyToGrip(state, 150);
      state = prepare(state, target);
      // Synthetic initial counter count; every tested transition is native and replayed.
      setCardCounterForTest(state, target, "shell", 1);
      const initial = structuredClone(state);
      state = remove(state, target);
      const opening = last(state);
      expect(opening.publicPayload).toMatchObject({
        ...flags(true, false, false),
        amounts: {
          paidCredits: 1,
          removedCounterAmount: 0,
          remainingCounters: 1,
        },
      });
      expect(opening.publicPayload.delayedInstallSubtype).toBeUndefined();
      const selected = state.pendingChoice!.options.find(
        (o) =>
          o.value === "rig" && o.metadata?.delayedInstallSubtype === "sentry",
      )!;
      state = applyChoice(state, "runner", selected.id);
      const destination = last(state);
      if (victim) {
        expect(destination.publicPayload).toMatchObject({
          ...flags(true, false, false),
          amounts: { removedCounterAmount: 0, remainingCounters: 1 },
        });
        expect(destination.publicPayload.delayedInstallSubtype).toBeUndefined();
        state = applyChoice(
          state,
          "runner",
          state.pendingChoice!.options.find((o) => o.value === victim)!.id,
        );
      }
      const completion = last(state);
      expect(state.cardInstances[target]!.selectedSubtype).toBe("sentry");
      expect(completion.publicPayload).toMatchObject({
        ...flags(false, true, false),
        delayedInstallSubtype: "sentry",
      });
      const restored = replay(initial, state);
      verify(state, restored, opening.eventId, 150, (item, t, locale) =>
        expect(item.title).not.toContain(
          t("details.delayedInstallSubtype", { subtype: "sentry" }),
        ),
      );
      if (memory)
        verify(state, restored, destination.eventId, 150, (item, t) =>
          expect(item.title).not.toContain(
            t("details.delayedInstallSubtype", { subtype: "sentry" }),
          ),
        );
      verify(state, restored, completion.eventId, 150, (item, t, locale) =>
        assertRendered(
          item,
          locale,
          t("details.delayedInstallSubtype", { subtype: "sentry" }),
        ),
      );
    },
  );
  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ] as const)(
    "records actual additional agenda cost or removal (automatic=%s, payable=%s)",
    (automatic, payable) => {
      let state = fixture(`delayed-arasaka-${automatic}-${payable}`, [331]);
      if (payable) scoreRunnerAgendaForTest(state, 588);
      const target = moveRunnerCardCopyToGrip(state, 331);
      state = prepare(state, target);
      setCardCounterForTest(state, target, "shell", 1);
      const initial = structuredClone(state),
        points = agendaPoints(state, "runner");
      state = automatic ? nextTurn(state) : remove(state, target);
      const event = last(state);
      expect(state.runner.rig.hardware.includes(target)).toBe(payable);
      expect(
        state.specialZones?.removedFromGame?.includes(target) ?? false,
      ).toBe(!payable);
      expect(agendaPoints(state, "runner")).toBe(points - (payable ? 1 : 0));
      const receipt = automatic
        ? event.publicPayload.resolvedEffects?.find(
            (effect) =>
              effect.counterType === "shell" && effect.cardDefinitionId === 331,
          )
        : event.publicPayload;
      expect(receipt).toMatchObject({
        ...flags(false, payable, !payable),
        removedCounterAmount: 1,
        remainingCounters: 0,
      });
      if (payable)
        expect(receipt).toMatchObject({
          agendaPointCostPaid: 1,
          installAgendaPointCost: 1,
          delayedInstallNormalCreditCostWaived: true,
        });
      else expect(receipt?.agendaPointCostPaid).toBeUndefined();
      const restored = replay(initial, state);
      verify(state, restored, event.eventId, 331, (item, t, locale) => {
        const card = catalog(locale)[331]!.title;
        assertRendered(
          item,
          locale,
          t(
            payable
              ? "details.delayedInstallInstalled"
              : "details.delayedInstallRemoved",
            { card },
          ),
        );
        if (payable)
          assertRendered(
            item,
            locale,
            t("details.delayedInstallAgendaPaid", { amount: 1 }),
          );
        else
          expect(item.title).not.toContain(
            t("details.delayedInstallInstalled", { card }),
          );
      });
    },
  );
  it("keeps two automatic sources independent and reports one actual installation", () => {
    let state = fixture("two-shell-sources", [223], 2);
    const target = moveRunnerCardCopyToGrip(state, 223);
    state = prepare(state, target);
    setCardCounterForTest(state, target, "shell", 2);
    const initial = structuredClone(state);
    state = nextTurn(state);
    if (state.pendingChoice)
      state = applyChoice(state, "runner", state.pendingChoice.options[0]!.id);
    expect(state.runner.rig.programs).toContain(target);
    const events = state.eventLog
      .slice(initial.eventLog.length)
      .filter((event) =>
        event.publicPayload.resolvedEffects?.some(
          (effect) => effect.counterType === "shell",
        ),
      );
    const native = events.flatMap((event) =>
      event.publicPayload.resolvedEffects!.filter(
        (effect) => effect.counterType === "shell",
      ),
    );
    expect(
      native.map((effect) => [
        effect.removedCounterAmount,
        effect.remainingCounters,
        effect.delayedInstallInstalledTarget,
      ]),
    ).toEqual([
      [1, 1, false],
      [1, 0, true],
    ]);
    const restored = replay(initial, state);
    for (const viewer of viewers)
      for (const locale of locales) {
        const rendered = events.flatMap((event) =>
          items(byViewer(state, viewer, event.eventId), viewer, locale),
        );
        expect(
          events.flatMap((event) =>
            items(byViewer(restored, viewer, event.eventId), viewer, locale),
          ),
        ).toEqual(rendered);
        const t = translate(locale),
          card = catalog(locale)[223]!.title,
          source = catalog(locale)[388]!.title;
        expect(
          rendered.filter((item) =>
            item.title.includes(
              t("effect.shellCountersRemoved", { source, card, amount: 1 }),
            ),
          ),
        ).toHaveLength(2);
        expect(
          rendered.filter((item) =>
            item.title.includes(t("details.delayedInstallInstalled", { card })),
          ),
        ).toHaveLength(1);
      }
  });
  it("binds a start-turn target choice to its exact same-event counter effect once", () => {
    let state = fixture("choose-shell-target", [597, 602]);
    const a = moveRunnerCardCopyToGrip(state, 597);
    state = prepare(state, a);
    const b = moveRunnerCardCopyToGrip(state, 602);
    state = prepare(state, b);
    const initial = structuredClone(state);
    state = nextTurn(state);
    const option = state.pendingChoice!.options.find((o) => o.value === b)!;
    state = applyChoice(state, "runner", option.id);
    const event = last(state);
    expect(event.publicPayload).toMatchObject({
      abilityId: "start_turn_remove_shell_counter",
      targets: { targetCardDefinitionId: 602 },
      amounts: { removedCounterAmount: 1, remainingCounters: 1 },
    });
    const effect = event.publicPayload.resolvedEffects!.find(
      (e) => e.counterType === "shell",
    );
    expect(effect).toBeDefined();
    expect(event.publicPayload.delayedInstallCounterEffectId).toBe(
      effect!.effectId,
    );
    verify(
      state,
      replay(initial, state),
      event.eventId,
      602,
      (item, t, locale) =>
        expect(item.title).toContain(
          t("effect.shellCountersRemoved", {
            source: catalog(locale)[388]!.title,
            card: catalog(locale)[602]!.title,
            amount: 1,
          }),
        ),
    );
    const corrupted = byViewer(state, "observer", event.eventId);
    const altered = structuredClone(corrupted);
    altered.publicPayload.delayedInstallCounterEffectId = 999;
    expect(() => items(altered, "observer", "en")).toThrow(
      "chronicle_delayed_install_counter_effect_unbound",
    );
    const absent = structuredClone(corrupted);
    delete absent.publicPayload.delayedInstallCounterEffectId;
    expect(() => items(absent, "observer", "en")).toThrow(
      "chronicle_delayed_install_counter_effect_unbound",
    );
    const badCost = structuredClone(corrupted);
    badCost.publicPayload.resolvedEffects!.find(
      (e) => e.effectId === effect!.effectId,
    )!.installAgendaPointCost = 1;
    expect(() => items(badCost, "observer", "en")).toThrow(
      "chronicle_delayed_install_counter_effect_unbound",
    );
  });
  it("reports an automatic MU opening as zero removals, then one actual completion", () => {
    let state = fixture("automatic-shell-mu", [597, 597]);
    const victim = installRunnerProgramForTest(state, 597);
    state.runner.memoryLimit = state.runner.memoryUsed;
    const target = moveRunnerCardCopyToGrip(state, 597);
    state = prepare(state, target);
    setCardCounterForTest(state, target, "shell", 1);
    const initial = structuredClone(state);
    state = nextTurn(state);
    const opening = last(state);
    const effect = opening.publicPayload.resolvedEffects?.find(
      (effect) => effect.counterType === "shell",
    );
    expect(effect).toMatchObject({
      ...flags(true, false, false),
      removedCounterAmount: 0,
      remainingCounters: 1,
    });
    state = applyChoice(
      state,
      "runner",
      state.pendingChoice!.options.find((o) => o.value === victim)!.id,
    );
    const completed = last(state);
    expect(completed.publicPayload).toMatchObject({
      ...flags(false, true, false),
      amounts: {
        removedCounterAmount: 1,
        remainingCounters: 0,
        trashedCount: 1,
      },
    });
    const restored = replay(initial, state);
    verify(state, restored, opening.eventId, 597, (item, t, locale) =>
      expect(item.title).not.toContain(
        t("details.delayedInstallInstalled", {
          card: catalog(locale)[597]!.title,
        }),
      ),
    );
    verify(state, restored, completed.eventId, 597, (item, t, locale) =>
      assertRendered(
        item,
        locale,
        t("details.delayedInstallInstalled", {
          card: catalog(locale)[597]!.title,
        }),
      ),
    );
  });
  it("does not invent installation on absent or contradictory results or an unbound target; hidden grip changes are irrelevant", () => {
    let base = fixture("shell-held-card-twin", [597, 602]);
    const target = moveRunnerCardCopyToGrip(base, 597);
    base = prepare(base, target);
    const unrelated = base.runner.grip.find((id) => id !== target)!;
    expect(unrelated).toBeDefined();
    const twin = structuredClone(base);
    twin.cardInstances[unrelated]!.definitionId =
      twin.cardInstances[unrelated]!.definitionId === 602 ? 595 : 602;
    const state = remove(base, target),
      changed = remove(twin, target);
    for (const viewer of ["corp", "observer"] as const) {
      const event = byViewer(state, viewer, last(state).eventId),
        other = byViewer(changed, viewer, last(changed).eventId);
      expect(other).toEqual(event);
      for (const locale of locales)
        expect(items(other, viewer, locale)).toEqual(
          items(event, viewer, locale),
        );
      const missing = structuredClone(event);
      delete missing.publicPayload.delayedInstallInstalledTarget;
      expect(() => items(missing, viewer, "en")).toThrow(
        "chronicle_delayed_install_outcome_unbound",
      );
      const falseZero = structuredClone(event);
      falseZero.publicPayload.remainingCounters = 0;
      falseZero.publicPayload.amounts!.remainingCounters = 0;
      expect(() => items(falseZero, viewer, "en")).toThrow(
        "chronicle_delayed_install_outcome_unbound",
      );
      const noPayment = structuredClone(event);
      delete noPayment.publicPayload.paidCredits;
      delete noPayment.publicPayload.amounts?.paidCredits;
      noPayment.publicPayload.costs = [{ credits: 1 }];
      expect(() => items(noPayment, viewer, "en")).toThrow(
        "chronicle_delayed_install_outcome_unbound",
      );
      const contradiction = structuredClone(event);
      contradiction.publicPayload.delayedInstallInstalledTarget = true;
      expect(() => items(contradiction, viewer, "en")).toThrow(
        "chronicle_delayed_install_outcome_unbound",
      );
      const conflictingId = structuredClone(event);
      conflictingId.publicPayload.targetCardDefinitionId = 602;
      expect(conflictingId.publicPayload.targets?.targetCardDefinitionId).toBe(
        597,
      );
      expect(() => items(conflictingId, viewer, "en")).toThrow(
        "chronicle_delayed_install_target_unbound",
      );
      const conflictingAmount = structuredClone(event);
      conflictingAmount.publicPayload.remainingCounters = 2;
      expect(conflictingAmount.publicPayload.amounts?.remainingCounters).toBe(
        1,
      );
      expect(() => items(conflictingAmount, viewer, "en")).toThrow(
        "chronicle_delayed_install_outcome_unbound",
      );
      const wrongTarget = structuredClone(event);
      delete wrongTarget.publicPayload.targetCardDefinitionId;
      delete wrongTarget.publicPayload.targets?.targetCardDefinitionId;
      expect(() => items(wrongTarget, viewer, "en")).toThrow(
        "chronicle_delayed_install_target_unbound",
      );
    }
  });

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ] as const)(
    "reports the actual chosen Afreet host, not an offered destination (automatic=%s, replacement=%s)",
    (automatic, replacement) => {
      let state = fixture(
        `shell-host-${automatic}-${replacement}`,
        [213, 235, 597, 35],
      );
      const host = installRunnerProgramForTest(state, 213);
      let victim: CardInstanceId | undefined;
      if (replacement) {
        victim = installRunnerProgramForTest(state, 597);
        const other = installRunnerProgramForTest(state, 35);
        for (const id of [victim, other]) {
          state.cardInstances[id]!.hostedOn = host;
          state.runner.memoryUsed -=
            CARD_DEFINITIONS_BY_ID[
              state.cardInstances[id]!.definitionId
            ]!.memoryCost!;
        }
      }
      const target = moveRunnerCardCopyToGrip(state, 235);
      state = prepare(state, target);
      setCardCounterForTest(state, target, "shell", 1);
      const initial = structuredClone(state);
      state = automatic ? nextTurn(state) : remove(state, target);
      const opening = last(state);
      expect(state.pendingChoice!.options.map((o) => o.value)).toContain(host);
      state = applyChoice(
        state,
        "runner",
        state.pendingChoice!.options.find((o) => o.value === host)!.id,
      );
      const destination = last(state);
      if (victim) {
        expect(destination.publicPayload).toMatchObject({
          ...flags(true, false, false),
          amounts: { removedCounterAmount: 0, remainingCounters: 1 },
        });
        expect(
          destination.publicPayload.targets?.hostDefinitionId,
        ).toBeUndefined();
        state = applyChoice(
          state,
          "runner",
          state.pendingChoice!.options.find((o) => o.value === victim)!.id,
        );
        expect(state.runner.heap).toContain(victim);
      }
      const completed = last(state);
      expect(state.cardInstances[target]!.hostedOn).toBe(host);
      expect(completed.publicPayload).toMatchObject({
        ...flags(false, true, false),
        targets: { targetCardDefinitionId: 235, hostDefinitionId: 213 },
      });
      const restored = replay(initial, state);
      verify(state, restored, opening.eventId, 235, (item, t, locale) =>
        expect(item.title).not.toContain(catalog(locale)[213]!.title),
      );
      if (victim)
        verify(state, restored, destination.eventId, 235, (item, t, locale) =>
          expect(item.title).not.toContain(catalog(locale)[213]!.title),
        );
      verify(state, restored, completed.eventId, 235, (item, t, locale) => {
        const card = catalog(locale)[235]!.title;
        const hosted = t("details.accessRigHosted", {
          card,
          host: catalog(locale)[213]!.title,
        });
        assertRendered(
          item,
          locale,
          t("details.delayedInstallInstalled", { card: hosted }),
        );
        if (victim)
          assertRendered(
            item,
            locale,
            t("details.muTrashed", {
              count: 1,
              cards: catalog(locale)[597]!.title,
            }),
          );
      });
    },
  );
});
