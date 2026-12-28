import { describe, expect, it } from "vitest";
import { parseFragment } from "parse5";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { listPublicCardViews } from "@netgrid/cards/server";
import { createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, PublicGameEvent, PublicResolvedGameEffect, ServerId } from "@netgrid/shared";
import { apply, applyChoice, toRunnerTurn, moveRunnerCardCopyToGrip, putCorpRootInRemote, putCorpCardOnTopOfRd, putCorpIceOnServer, v181CardReleaseGame, moveRunnerCardToGrip, sourceDefinition } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest, passRootRezWindowBeforeAccessIfOpen, continueRunThroughMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { hiddenTwin } from "@netgrid/engine/test-fixtures/hidden-information-twin";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { ChronicleEntry } from "../features/chronicle/ChronicleEntry";
import { counterTitle } from "../features/chronicle/model/counter-detail";
import { chronicleServerLabel } from "../features/chronicle/model/chronicle-public-location";
import { formatChronicleEvent, formatChronicleEffectItems, shouldSuppressChronicleEventItem, type ChronicleItem, type ChronicleTranslate } from "./chronicle";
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

// Only the starting board/decks are synthetic. Installs, run, access/decline,
// prevention and all observed public results use native LegalActions/applyAction.
function fixture(seed: string, sources: number[], shields = 0, charges = 0) {
  let state = toRunnerTurn(createGameAfterSetup({
    seed,
    runnerDeck: { id: `runner-${seed}`, name: "synthetic fort virus fixture", side: "runner", identity: 587,
      cards: [...[...new Set(sources)].map(id => ({ id, quantity: sources.filter(s => s === id).length })), { id: 595, quantity: 12 }, { id: 597, quantity: 2 }] },
    corpDeck: { id: `corp-${seed}`, name: "synthetic opponent fixture", side: "corp", identity: 3,
      cards: [{ id: 588, quantity: 6 }, { id: 589, quantity: 2 }, { id: 596, quantity: 8 }, { id: 575, quantity: 1 }] },
    agendaPointsToWin: 7,
  }));
  state.runner.credits = 40;
  state.runner.clicks = 20;
  state.runner.memoryLimit = 12;
  state.corp.credits = 5;
  const sourceIds = sources.map(id => {
    const instanceId = moveRunnerCardCopyToGrip(state, id);
    state = apply(state, "runner", a => a.type === "install_card" && a.payload?.cardId === instanceId);
    return instanceId;
  });
  putCorpRootInRemote(state, 575);
  putCorpCardOnTopOfRd(state, 596);
  for (let n = 0; n < shields; n++) addRezzedCorpRootForTest(state, 531, `r${n + 2}`, `fort_shield_${n}`);
  if (charges) state.corpRunnerVirusCounterPreventionCharges = charges;
  state.poxCountersByServer = { rd: 2, r1: 2 };
  state.serverAgendaCostCountersByServer = { r1: 3 };
  return { state, sourceIds };
}
function runThroughAccess(initial: GameState, fort: Exclude<ServerId, "new_remote">) {
  let state = apply(initial, "runner", a => a.type === "start_run" && a.payload?.serverId === fort);
  const runId = state.run?.runId;
  expect(runId).toBeTypeOf("number");
  expect(fortEffects(state, initial)).toHaveLength(0);
  state = passRootRezWindowBeforeAccessIfOpen(state);
  for (let n = 0; state.run && !state.pendingChoice && n < 8; n++) {
    const runner = getLegalActions(state, "runner").find(a => ["continue_run", "access_card", "decline_trash", "steal_agenda"].includes(a.type));
    const corp = getLegalActions(state, "corp").find(a => a.type === "decline_rez");
    const action = runner ?? corp;
    if (!action) throw Error(`Missing native run progress at ${state.timingPoint}`);
    state = apply(state, action.side, a => a.actionId === action.actionId);
  }
  expect(state.run).toBeUndefined();
  return { state, runId };
}
function fortEffects(state: GameState, initial: GameState) {
  return state.eventLog.slice(initial.eventLog.length).flatMap(event =>
    (event.publicPayload.resolvedEffects ?? []).filter(e => e.fortVirusCounter).map(effect => ({ eventId: event.eventId, effect })));
}
function inspectAll(initial: GameState, final: GameState) {
  const restored = replay(initial, final);
  const receipts = fortEffects(final, initial);
  for (const id of new Set(receipts.map(r => r.eventId))) for (const viewer of viewers) {
    const event = byViewer(final, viewer, id);
    const live = JSON.parse(JSON.stringify(event)) as PublicGameEvent;
    const replayed = byViewer(restored, viewer, id);
    expect(replayed).toEqual(live);
    const effects = live.publicPayload.resolvedEffects!.filter(e => e.fortVirusCounter);
    expect(effects.map(e => e.effectId)).toEqual([...new Set(effects.map(e => e.effectId))]);
    for (const locale of locales) {
      const rendered = items(live, viewer, locale);
      expect(items(replayed, viewer, locale)).toEqual(rendered);
      // A duplicate with another ID, primary title or generic detail must not
      // evade the numeric item assertion. Count the actual counter kind in all
      // visible narrative lines, not merely in entries with the effect ID.
      const narrative = rendered.flatMap(i => [i.title, i.description ?? ""]).join("\n");
      for (const kind of new Set(effects.map(e => e.counterType))) {
        const counter = counterTitle(kind, translate(locale));
        expect(narrative.split(counter).length - 1).toBe(effects.filter(e => e.counterType === kind).length);
      }
      for (const e of effects) {
        const t = translate(locale), source = catalog(locale)[e.sourceDefinitionId!]!.title;
        const receipt = e.fortVirusCounter!;
        const expected = [t("details.fortVirusCounterResult", {
          source, fort: chronicleServerLabel(e.serverId, t), counter: counterTitle(e.counterType, t, e.addedCounterAmount),
          added: e.addedCounterAmount!, remaining: e.remainingCounters!,
        }), ...(receipt.pending ? [t("details.fortVirusCounterPending", { amount: receipt.pending })] : []),
        ...(receipt.prevented ? [t("details.fortVirusCounterPrevented", { amount: receipt.prevented })] : []),
        ...(receipt.creditsPaid ? [t("details.fortVirusCounterPaid", { amount: receipt.creditsPaid })] : []),
        ...(receipt.chargesSpent ? [t("details.fortVirusCounterCharges", { amount: receipt.chargesSpent })] : [])].join(" ");
        const matched = rendered.filter(i => i.id === `${id}:effect:${e.effectId}`);
        expect(matched).toHaveLength(1);
        expect(matched[0]).toMatchObject({ title: expected, cardDefinitionId: e.sourceDefinitionId, visibility: "public" });
        assertRendered(matched[0]!, locale, expected);
      }
    }
  }
  return receipts.map(r => r.effect);
}

describe("native attacked-fort virus counter receipts", () => {
  it("keeps Pox on a central and excludes Fait until successful remote access", () => {
    const { state: initial } = fixture("fort-central", [261, 237]);
    const { state, runId } = runThroughAccess(initial, "rd");
    expect(state.poxCountersByServer?.rd).toBe(3);
    expect(state.serverAgendaCostCountersByServer).toEqual({ r1: 3 });
    expect(inspectAll(initial, state)).toMatchObject([{ sourceDefinitionId: 261, counterType: "pox", serverId: "rd", runId, addedCounterAmount: 1, remainingCounters: 3,
      fortVirusCounter: { pending: 0, prevented: 0, creditsPaid: 0, chargesSpent: 0 },
      counterMutation: { scope: { kind: "server", serverId: "rd" }, before: 2, after: 3, amount: 1 },
    }]);
  });
  it("keeps identical copies and distinct counter kinds as independent receipts on a remote", () => {
    const { state: initial } = fixture("fort-multiple", [261, 261, 237]);
    const { state, runId } = runThroughAccess(initial, "r1");
    expect(state.poxCountersByServer?.r1).toBe(4);
    expect(state.serverAgendaCostCountersByServer?.r1).toBe(4);
    const e = inspectAll(initial, state);
    expect(e).toHaveLength(3);
    expect(new Set(e.map(f => f.sourceCardInstanceId)).size).toBe(3);
    expect(e.filter(f => f.counterType === "pox").map(f => f.remainingCounters)).toEqual([3, 4]);
    expect(e.filter(f => f.counterType === "fait")).toMatchObject([{ sourceDefinitionId: 237, addedCounterAmount: 1, remainingCounters: 4 }]);
    expect(e.every(f => f.runId === runId && f.serverId === "r1" && f.addedCounterAmount === 1)).toBe(true);
  });
  it("keeps independent Pattel broken-ICE outcome alongside exactly one Pox receipt", () => {
    // Native counterpart of the established mixed Pattel/Pox smoke case.
    let setup = toRunnerTurn(v181CardReleaseGame("v181-pattel-pox-purge"));
    setup.runner.credits = 40;
    for (const id of [258, 261, 233]) moveRunnerCardToGrip(setup, id);
    for (const id of [258, 261, 233]) setup = apply(setup, "runner", a => a.type === "install_card" && sourceDefinition(setup, a) === id);
    const ice = putCorpIceOnServer(setup, "rd", 491);
    putCorpCardOnTopOfRd(setup, 596);
    setup.poxCountersByServer = { rd: 2 };
    const initial = setup;
    let state = apply(initial, "runner", a => a.type === "start_run" && a.payload?.serverId === "rd");
    const runId = state.run!.runId;
    state = apply(state, "corp", a => a.type === "rez_ice");
    const dwarf = state.runner.rig.programs.find(id => state.cardInstances[id]?.definitionId === 233)!;
    state = apply(state, "runner", a => a.type === "pump_breaker" && a.payload?.breakerId === dwarf);
    state = apply(state, "runner", a => a.type === "break_subroutine" && a.payload?.breakerId === dwarf);
    state = apply(state, "runner", a => a.type === "continue_run");
    state = continueRunThroughMovementWindow(state);
    state = apply(state, "runner", a => a.type === "access_card");
    expect(state.cardInstances[ice]?.counters?.pattel).toBe(1);
    expect(state.poxCountersByServer?.rd).toBe(3);
    expect(inspectAll(initial, state)).toMatchObject([{ sourceDefinitionId: 261, runId, serverId: "rd", addedCounterAmount: 1, remainingCounters: 3 }]);
    const id = fortEffects(state, initial)[0]!.eventId;
    for (const viewer of viewers) {
      const event = byViewer(state, viewer, id);
      expect(event.publicPayload).toMatchObject({ abilityId: "broken_ice_virus_counter", brokenIceVirusCounterAdded: 1, remainingCounters: 1, targetCardDefinitionId: 491 });
      for (const locale of locales) {
        const narrative = items(event, viewer, locale).flatMap(i => [i.title, i.description ?? ""]).join("\n");
        const pattel = translate(locale)("details.virusOnBrokenIce", { target: catalog(locale)[491]!.title, added: 1, remaining: 1 });
        expect(narrative.split(pattel).length - 1).toBe(1);
        expect(narrative.split(counterTitle("pox", translate(locale))).length - 1).toBe(1);
      }
    }
  });
  it("reports zero added and actual consumed protection charge", () => {
    const { state: initial } = fixture("fort-charge", [261], 0, 1);
    const { state, runId } = runThroughAccess(initial, "rd");
    expect(state.poxCountersByServer?.rd).toBe(2);
    expect(state.corpRunnerVirusCounterPreventionCharges ?? 0).toBe(0);
    expect(inspectAll(initial, state)).toMatchObject([{ runId, addedCounterAmount: 0, remainingCounters: 2, fortVirusCounter: { pending: 0, prevented: 1, creditsPaid: 0, chargesSpent: 1 } }]);
  });
  it("binds pass, paid prevention and automatic queue completion to the closed originating run", () => {
    const { state: initial } = fixture("fort-queue", [261, 261, 237, 237], 2);
    const { state: opened, runId } = runThroughAccess(initial, "r1");
    expect(opened.pendingChoice?.source).toBe("card_implementation.counter_prevention_replacement");
    expect(opened.pendingVirusCounterPrevention?.targets).toHaveLength(4);
    expect(opened.run).toBeUndefined();
    const pending = inspectAll(initial, opened);
    expect(pending).toHaveLength(4);
    expect(pending.every(e => e.runId === runId && e.serverId === "r1" && e.addedCounterAmount === 0 && e.fortVirusCounter?.pending === 1 && e.fortVirusCounter.prevented === 0)).toBe(true);
    let state = applyChoice(opened, "corp", "pass");
    const pay = (s: GameState) => applyChoice(s, "corp", s.pendingChoice!.options.find(o => o.id.startsWith("prevent_"))!.id);
    state = pay(state);
    state = pay(state);
    expect(state.pendingVirusCounterPrevention).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.credits).toBe(initial.corp.credits - 2);
    const completed = inspectAll(initial, state).filter(e => e.fortVirusCounter?.pending === 0);
    expect(completed).toHaveLength(4);
    expect(completed.map(e => [e.addedCounterAmount, e.fortVirusCounter!.prevented, e.fortVirusCounter!.creditsPaid])).toEqual([[1,0,0],[0,1,1],[0,1,1],[1,0,0]]);
    expect(completed.map(e => [e.sourceDefinitionId, e.sourceCardInstanceId, e.serverId, e.runId])).toEqual(pending.map(e => [e.sourceDefinitionId, e.sourceCardInstanceId, e.serverId, e.runId]));
    for (const kind of ["pox", "fait"] as const) {
      const base = kind === "pox" ? 2 : 3;
      let running = base;
      for (const e of completed.filter(e => e.counterType === kind)) {
        running += e.addedCounterAmount!;
        expect(e.remainingCounters).toBe(running);
      }
      expect(kind === "pox" ? state.poxCountersByServer?.r1 : state.serverAgendaCostCountersByServer?.r1).toBe(running);
    }
    // Deliberately corrupted imported continuation, not a native event.
    const corrupt = structuredClone(opened);
    Reflect.deleteProperty(corrupt.pendingVirusCounterPrevention!.targets[0]!, "runId");
    expect(() => applyChoice(corrupt, "corp", "pass")).toThrow();
    expect(corrupt.poxCountersByServer?.r1).toBe(2);
    expect(corrupt.serverAgendaCostCountersByServer?.r1).toBe(3);
  });
  it("does not depend on unrelated concealed Runner cards", () => {
    const { state: initial } = fixture("fort-twin", [261]);
    const left = initial.runner.grip[0]!, right = initial.runner.stack.find(id => initial.cardInstances[id]!.definitionId !== initial.cardInstances[left]!.definitionId)!;
    expect(right).toBeDefined();
    const twin = hiddenTwin(initial, left, right);
    const a = runThroughAccess(initial, "rd").state, b = runThroughAccess(twin, "rd").state;
    const ae = fortEffects(a, initial), be = fortEffects(b, twin);
    expect(ae).toHaveLength(1);
    expect(be).toEqual(ae);
    for (const viewer of ["corp", "observer"] as const) {
      const av = byViewer(a, viewer, ae[0]!.eventId), bv = byViewer(b, viewer, be[0]!.eventId);
      expect(av).toEqual(bv);
      expect(JSON.stringify(av)).not.toContain(`"${left}"`);
      expect(JSON.stringify(av)).not.toContain(`"${right}"`);
    }
  });
  it("rejects missing and contradictory public bindings without private diagnostics", () => {
    const { state: initial } = fixture("fort-corrupt", [261]);
    const { state } = runThroughAccess(initial, "rd");
    const event = byViewer(state, "observer", fortEffects(state, initial)[0]!.eventId);
    const index = event.publicPayload.resolvedEffects!.findIndex(e => !!e.fortVirusCounter);
    for (const damage of [
      (e: PublicResolvedGameEffect) => Reflect.deleteProperty(e, "kind"),
      (e: PublicResolvedGameEffect) => Reflect.deleteProperty(e, "visibility"),
      (e: PublicResolvedGameEffect) => { e.visibility = "private_to_side"; },
      (e: PublicResolvedGameEffect) => { e.reason = "card_resolver"; },
      (e: PublicResolvedGameEffect) => Reflect.deleteProperty(e, "runId"),
      (e: PublicResolvedGameEffect) => Reflect.deleteProperty(e, "sourceCardInstanceId"),
      (e: PublicResolvedGameEffect) => Reflect.deleteProperty(e, "sourceDefinitionId"),
      (e: PublicResolvedGameEffect) => Reflect.deleteProperty(e, "fortVirusCounter"),
      (e: PublicResolvedGameEffect) => Reflect.deleteProperty(e, "remainingCounters"),
      (e: PublicResolvedGameEffect) => { e.serverId = "hq"; },
      (e: PublicResolvedGameEffect) => { e.addedCounterAmount = 0; },
      (e: PublicResolvedGameEffect) => { e.remainingCounters = 4; },
      (e: PublicResolvedGameEffect) => Reflect.deleteProperty(e.counterMutation!, "scope"),
      (e: PublicResolvedGameEffect) => { e.counterMutation!.before = 0; },
      (e: PublicResolvedGameEffect) => Reflect.deleteProperty(e, "effectId"),
    ]) {
      // Deliberately malformed input, never a native event.
      const malformed = structuredClone(event);
      damage(malformed.publicPayload.resolvedEffects![index]!);
      for (const locale of locales) expect(() => items(malformed, "observer", locale)).toThrow(/^chronicle_fort_virus_counter_/);
    }
    const duplicated = structuredClone(event);
    duplicated.publicPayload.resolvedEffects!.push(duplicated.publicPayload.resolvedEffects![index]!);
    expect(() => items(duplicated, "observer", "de")).toThrow("chronicle_fort_virus_counter_effect_id_invalid");
  });
});
