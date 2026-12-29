import { describe, expect, it } from "vitest";
import { parseFragment } from "parse5";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { listPublicCardViews } from "@netgrid/cards/server";
import { applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, PublicGameEvent, PublicResolvedGameEffect, ServerId } from "@netgrid/shared";
import { apply, applyChoice, toRunnerTurn, moveRunnerCardCopyToGrip, putCorpRootInRemote, putCorpCardOnTopOfRd, putCorpIceOnServer, putCorpIceCopyOnServer, toRunnerTurnFromCorpMain, v181CardReleaseGame, moveRunnerCardToGrip, sourceDefinition } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest, passRootRezWindowBeforeAccessIfOpen, continueRunThroughMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { hiddenTwin } from "@netgrid/engine/test-fixtures/hidden-information-twin";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { ChronicleEntry } from "../features/chronicle/ChronicleEntry";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditText, markupAttributes } from "../test-utils/markup";
import { cueOwnsAction, deriveOpponentActionCues } from "./action-cues";
import { counterTitle, installedCounterLocation } from "../features/chronicle/model/counter-detail";
import { chronicleServerLabel } from "../features/chronicle/model/chronicle-public-location";
import { chronicleEventProjectionPlan, formatChronicleEvent, formatChronicleEffectItems, shouldSuppressChronicleEventItem, type ChronicleItem, type ChronicleTranslate } from "./chronicle";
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
function fixture(seed: string, sources: number[], shields = 0, charges = 0, iceCount = 0, bankedCharges = false) {
  let state = createGameAfterSetup({
    seed,
    runnerDeck: { id: `runner-${seed}`, name: "synthetic fort virus fixture", side: "runner", identity: 587,
      cards: [...[...new Set(sources)].map(id => ({ id, quantity: sources.filter(s => s === id).length })), { id: 595, quantity: 12 }, { id: 597, quantity: 2 }] },
    corpDeck: { id: `corp-${seed}`, name: "synthetic opponent fixture", side: "corp", identity: 3,
      cards: [{ id: 588, quantity: 6 }, { id: 589, quantity: 2 }, { id: 596, quantity: 8 }, { id: 575, quantity: 1 }, ...(iceCount ? [{ id: 491, quantity: iceCount }] : []), ...(bankedCharges ? [{ id: 6, quantity: 1 }] : [])] },
    agendaPointsToWin: 7,
  });
  if (bankedCharges) {
    state = apply(state, "corp", a => a.type === "mandatory_draw");
    const agenda = putCorpRootInRemote(state, 6);
    state.cardInstances[agenda]!.advancementCounters = 3;
    state = apply(state, "corp", a => a.type === "score_agenda" && a.payload?.cardId === agenda);
    expect(state.corpRunnerVirusCounterPreventionCharges).toBe(2);
    state = toRunnerTurnFromCorpMain(state);
  } else state = toRunnerTurn(state);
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
  const iceIds = Array.from({ length: iceCount }, () => putCorpIceCopyOnServer(state, "rd", 491));
  for (const id of iceIds) { state.cardInstances[id]!.rezzed = true; state.cardInstances[id]!.faceup = true; }
  return { state, sourceIds, iceIds };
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
    (event.publicPayload.resolvedEffects ?? []).filter(e => e.fortVirusCounter && !e.fortVirusCounter.targetScope).map(effect => ({ eventId: event.eventId, effect })));
}
function inspectAll(initial: GameState, final: GameState) {
  const restored = replay(initial, final);
  const receipts = fortEffects(final, initial);
  for (const id of new Set(receipts.map(r => r.eventId))) for (const viewer of viewers) {
    const event = byViewer(final, viewer, id);
    const live = JSON.parse(JSON.stringify(event)) as PublicGameEvent;
    const replayed = byViewer(restored, viewer, id);
    expect(replayed).toEqual(live);
    const effects = live.publicPayload.resolvedEffects!.filter(e => e.fortVirusCounter && !e.fortVirusCounter.targetScope);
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
        const e = event.publicPayload.resolvedEffects!.find(e => e.counterType === "pattel" && e.fortVirusCounter?.targetScope)!;
        expect(e).toBeDefined();
        const pattel = expectedIceNarrative(e, locale);
        expect(narrative.split(pattel).length - 1).toBe(1);
        const legacy = translate(locale)("details.virusOnBrokenIce", { target: catalog(locale)[491]!.title, added: 1, remaining: 1 });
        expect(narrative).not.toContain(legacy);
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

// Controlled starting board; two installed physical Pattel copies, actual
// native run/break/access and bound assignment/defence choices afterwards.
function runBrokenIce(seed: string, iceCount: number, prevention: "none" | "charge" | "paid", pox = false, derez = false) {
  const { state: initial, sourceIds, iceIds } = fixture(seed, [258, 258, 233, ...(pox ? [261] : []), ...(derez ? [37] : [])], prevention === "paid" ? 1 : 0, 0, iceCount, prevention === "charge");
  const dwarf = sourceIds[2]!;
  expect(new Set(iceIds).size).toBe(iceCount);
  expect(initial.corp.servers.find(s => s.id === "rd")?.ice).toEqual(iceIds);
  let state = apply(initial, "runner", a => a.type === "start_run" && a.payload?.serverId === "rd");
  const runId = state.run!.runId;
  for (let n = 0; n < 20 && !getLegalActions(state,"runner").some(a => a.type === "access_card"); n++) {
    const actions = getLegalActions(state, "runner");
    const broken = actions.find(a => a.type === "break_subroutine" && a.payload?.breakerId === dwarf);
    const pump = actions.find(a => a.type === "pump_breaker" && a.payload?.breakerId === dwarf);
    const move = actions.find(a => a.type === "continue_run");
    const corp = getLegalActions(state,"corp").find(a => a.type === "decline_rez");
    const derezAction = derez && actions.find(a=>a.payload?.runnerUtilityAbility === "derez_fully_broken_passed_ice" && a.payload.targetIceId === iceIds.at(-1));
    const offered = derezAction || broken || (state.run?.encounteredIceId && state.run.brokenSubroutineIndexes.length === 0 ? pump : undefined) || move || corp;
    if (!offered) throw Error(`Missing run progress at ${state.timingPoint}`);
    state = apply(state, offered.side, a => a.actionId === offered.actionId);
  }
  expect(new Set(state.run?.fullyBrokenIceIds)).toEqual(new Set(iceIds));
  state = apply(state, "runner", a => a.type === "access_card");
  expect(state.run).toBeUndefined();
  return { initial, state, sourceIds: sourceIds.slice(0,2), iceIds, runId };
}
function assignBrokenIce(f: ReturnType<typeof runBrokenIce>, shared: boolean) {
  const choices = f.state.pendingChoice!;
  expect(choices.options.length).toBe(4);
  const selected = f.sourceIds.map((source, i) => choices.options.find(o => o.metadata?.sourceCardInstanceId === source && o.metadata?.targetCardInstanceId === f.iceIds[shared ? 0 : i])!.id);
  const duplicate = choices.options.filter(o => o.metadata?.sourceCardInstanceId === f.sourceIds[0]).map(o => o.id);
  const before = hashState(f.state);
  const offer = getLegalActions(f.state,"runner").find(a=>a.type==="resolve_choice")!;
  const invalid = applyAction(f.state,{matchId:f.state.matchId,side:"runner",actionId:offer.actionId,clientKnownStateVersion:f.state.stateVersion,selectedChoices:{choiceId:choices.choiceId,selectedOptionIds:duplicate}});
  expect(invalid.ok).toBe(false); expect(hashState(invalid.state)).toBe(before);
  const restored = JSON.parse(JSON.stringify(f.state)) as GameState;
  expect(hashState(restored)).toBe(before);
  return applyChoicesNative(restored, selected);
}
function applyChoicesNative(state: GameState, selectedOptionIds: string[]) {
  const action = getLegalActions(state, "runner").find(a=>a.type==="resolve_choice")!;
  const result = applyAction(state,{matchId:state.matchId,side:"runner",actionId:action.actionId,clientKnownStateVersion:state.stateVersion,selectedChoices:{choiceId:state.pendingChoice!.choiceId,selectedOptionIds}});
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function iceEffects(state: GameState, initial: GameState) {
  return state.eventLog.slice(initial.eventLog.length).flatMap(event => (event.publicPayload.resolvedEffects ?? []).filter(e => e.counterType === "pattel" && e.reason === "runner_virus_successful_run").map(effect => ({eventId:event.eventId,effect})));
}
function expectedIceNarrative(e: PublicResolvedGameEffect, locale: (typeof locales)[number]) {
  const t=translate(locale), cards=catalog(locale), receipt=e.fortVirusCounter!;
  const location=installedCounterLocation(receipt.targetScope!,t);
  const target=e.targetCardDefinitionId===undefined?location:t("details.counterTargetNamed",{card:cards[e.targetCardDefinitionId]!.title,location});
  return [t("details.fortVirusCounterResult",{source:cards[e.sourceDefinitionId!]!.title,fort:target,counter:counterTitle(e.counterType,t,e.addedCounterAmount),added:e.addedCounterAmount!,remaining:e.remainingCounters!}),...(receipt.pending?[t("details.fortVirusCounterPending",{amount:receipt.pending})]:[]),...(receipt.prevented?[t("details.fortVirusCounterPrevented",{amount:receipt.prevented})]:[]),...(receipt.creditsPaid?[t("details.fortVirusCounterPaid",{amount:receipt.creditsPaid})]:[]),...(receipt.chargesSpent?[t("details.fortVirusCounterCharges",{amount:receipt.chargesSpent})]:[])].join(" ");
}
function assertIcePresentation(f: ReturnType<typeof runBrokenIce>, final:GameState, viewer:(typeof viewers)[number], locale:(typeof locales)[number]) {
  const t=translate(locale), cards=catalog(locale);
  const events=final.eventLog.slice(f.initial.eventLog.length).map(e=>byViewer(final,viewer,e.eventId));
  const expected=events.flatMap(event=>(event.publicPayload.resolvedEffects??[]).filter(e=>e.counterType==="pattel" && e.reason==="runner_virus_successful_run").map(effect=>({event,effect,title:expectedIceNarrative(effect,locale)})));
  if(viewer === "corp") {
    const cues = deriveOpponentActionCues({viewerSide:viewer,playerView:getPlayerView(final,viewer),events,translate:t,contextByEventId:Object.fromEntries(events.map(event=>[event.eventId,{cardPresentationsById:cards}]))});
    for (const title of new Set(expected.map(e=>e.title))) expect(cues.filter(cue=>cue.title===title)).toHaveLength(expected.filter(e=>e.title===title).length);
    expect(cues.filter(cue=>cue.actionUse?.clicks===1 && cue.actionType==="start_run")).toHaveLength(1);
    const independent = cues.filter(cue => cue.actionType === "successful_run_ice_counter_result");
    expect(independent).toHaveLength(expected.length);
    for (const receipt of expected) {
      const cue = independent.find(cue => cue.cueId.endsWith(`:effect:${receipt.event.eventId}:effect:${receipt.effect.effectId}`))!;
      expect(cue).toMatchObject({title:receipt.title, actor:"runner", highlight:{kind:"run",serverId:receipt.effect.fortVirusCounter!.targetScope!.serverId}});
      expect(cueOwnsAction(cue)).toBe(false);
      for (const field of ["relatedCard","relatedCardPositionBadge","actionUse","sound","creditChanges"] as const) expect(cue[field]).toBeUndefined();
    }
    for(const raw of [...f.iceIds,...f.sourceIds]) expect(JSON.stringify(independent)).not.toContain(`"${raw}"`);
  }
  for(const {event,effect,title} of expected) {
    const rendered=items(event,viewer,locale);
    const matched=rendered.filter(item=>item.id===`${event.eventId}:effect:${effect.effectId}`);
    expect(matched).toHaveLength(1);
    expect(matched[0]).toMatchObject({title,cardDefinitionId:258,visibility:"public"});
    assertRendered(matched[0]!,locale,title);
  }
  for(const mode of ["simple","full"] as const) {
    const markup=renderToStaticMarkup(createElement(IntlProvider,{locale,messages:messages[locale],timeZone:"UTC",children:createElement(ChroniclePanel,{events,side:viewer,cardDetailsById:{},cardPresentationsById:cards,displayMode:"text-card",detailMode:mode,cardLanguage:locale,onFocusCard:()=>{}})}));
    const text=accessibleCreditText(markup);
    for(const title of new Set(expected.map(e=>e.title))) expect(text.split(title).length-1).toBe(expected.filter(e=>e.title===title).length);
    const plan=chronicleEventProjectionPlan(events,t);
    const start=events.find(e=>e.publicPayload.actionType==="start_run")!;
    const use=plan.actionUseByEventId[start.eventId]!;
    expect(use.clicks).toBe(1);
    expect(markupAttributes(markup,"span","aria-label").filter(label=>label===use.title)).toHaveLength(1);
    expect(text.split(counterTitle("pattel",t)).length-1).toBe(expected.length);
    const pox=events.flatMap(e=>e.publicPayload.resolvedEffects??[]).filter(e=>e.counterType==="pox" && e.fortVirusCounter).length;
    expect(text.split(counterTitle("pox",t)).length-1).toBe(pox);
  }
  // Clipped history ending at a still-open prevention choice: no future event
  // is present, so only the unresolved exact per-target receipt is rendered.
  if(final.pendingVirusCounterPrevention) {
    const opening=events.at(-1)!;
    const pending=expected.filter(r=>r.event.eventId===opening.eventId);
    expect(pending.length).toBeGreaterThan(0);
    for(const {effect,title} of pending) {
      expect(effect.addedCounterAmount).toBe(0); expect(effect.fortVirusCounter?.prevented).toBe(0);
      expect(title).toContain(t("details.fortVirusCounterPending",{amount:1}));
      expect(items(opening,viewer,locale).filter(item=>item.title===title)).toHaveLength(1);
    }
  }
}
function inspectIce(f: ReturnType<typeof runBrokenIce>, final: GameState) {
  const restored = replay(f.initial,final);
  const receipts = iceEffects(final,f.initial);
  for (const id of new Set(receipts.map(r=>r.eventId))) for (const viewer of viewers) {
    const event=byViewer(final,viewer,id), replayed=byViewer(restored,viewer,id);
    expect(replayed).toEqual(event);
    const effects=(event.publicPayload.resolvedEffects ?? []).filter(e=>e.counterType==="pattel" && e.reason==="runner_virus_successful_run");
    expect(effects.map(e=>e.effectId)).toEqual([...new Set(effects.map(e=>e.effectId))]);
    for (const e of effects) {
      expect(e.targetCardInstanceId).toBeUndefined();
      expect(e.sourceDefinitionId).toBe(258);
      expect(e.targetCardDefinitionId).toBe(491);
      expect(e.runId).toBe(f.runId);
      const expectedSources = viewer === "runner" ? f.sourceIds : f.sourceIds.map(source => f.initial.cardInstances[source]!.publicInstallation);
      expect(expectedSources).toContain(e.sourceCardInstanceId);
      for (const raw of [...f.iceIds, ...(viewer === "runner" ? [] : f.sourceIds)]) expect(JSON.stringify(e)).not.toContain(`"${raw}"`);
    }
  }
  for(const viewer of viewers) for(const locale of locales) assertIcePresentation(f,final,viewer,locale);
  return receipts.map(r=>r.effect);
}
it.each(["different", "shared", "single"] as const)("binds native Pattel receipt per physical source and ICE position (%s)", (mode)=>{
  const f=runBrokenIce(`native-pattel-${mode}`,mode==="single"?1:2,"none",true);
  const done=mode==="single"?f.state:assignBrokenIce(f,mode==="shared");
  const expected=f.sourceIds.map((source,i)=>({sourceCardInstanceId:f.initial.cardInstances[source]!.publicInstallation,runId:f.runId,sourceDefinitionId:258,targetCardDefinitionId:491,addedCounterAmount:1,remainingCounters:mode==="different"?1:i+1,fortVirusCounter:{pending:0,prevented:0,creditsPaid:0,chargesSpent:0,targetScope:{kind:"installed_corp_card",serverId:"rd",area:"ice",positionKey:`ice:${mode==="different"?i:0}`}},counterMutation:{scope:{kind:"installed_corp_card",serverId:"rd",area:"ice",positionKey:`ice:${mode==="different"?i:0}`},before:mode==="different"?0:i,after:mode==="different"?1:i+1,amount:1}}));
  expect(f.iceIds.map(id=>done.cardInstances[id]?.counters?.pattel??0)).toEqual(mode==="different"?[1,1]:mode==="shared"?[2,0]:[2]);
  expect(done.poxCountersByServer?.rd).toBe(3);
  expect(fortEffects(done,f.initial).filter(r=>r.effect.counterType==="pox")).toHaveLength(1);
  expect(inspectIce(f,done)).toMatchObject(expected);
  if (mode === "single") {
    const event=byViewer(done,"corp",iceEffects(done,f.initial)[0]!.eventId);
    const owned=structuredClone(event);
    // Synthetic simultaneous access-owned impact: confirms that adding ICE
    // followups does not broaden the pre-existing access cue ownership.
    owned.publicPayload.actionType="access_card";
    owned.publicPayload.cardDefinitionId=491;
    owned.publicPayload.title="Wall of Static";
    owned.publicPayload.resolvedEffects!.push({effectId:Math.max(...owned.publicPayload.resolvedEffects!.map(e=>e.effectId))+1,kind:"add_tags",visibility:"public",side:"runner",amount:1,reason:"access_effect"} as PublicResolvedGameEffect);
    const t=translate("de"), cards=catalog("de");
    const cues=deriveOpponentActionCues({viewerSide:"corp",playerView:getPlayerView(done,"corp"),events:[owned],translate:t,contextByEventId:{[owned.eventId]:{cardPresentationsById:cards}}});
    expect(cues).toHaveLength(2);
    expect(cues.every(cue=>cue.actionType==="successful_run_ice_counter_result" && cue.sound===undefined)).toBe(true);
  }
  if (mode === "different") {
    const event=byViewer(done,"corp",iceEffects(done,f.initial)[0]!.eventId);
    // Synthetic transport variations of the actual receipt, not game actions.
    const missingReceipts=structuredClone(event);
    missingReceipts.publicPayload.resolvedEffects=missingReceipts.publicPayload.resolvedEffects!.filter(e=>e.counterType!=="pattel");
    expect(missingReceipts.publicPayload.brokenIceVirusCounterAssignmentCount).toBe(2);
    for (const viewer of viewers) for (const locale of locales)
      expect(()=>items(missingReceipts,viewer,locale)).toThrow(/^chronicle_fort_virus_counter_/);
    const missing=structuredClone(event);
    missing.publicPayload.resolvedEffects=missing.publicPayload.resolvedEffects!.filter((e,i,array)=>e.counterType!=="pattel" || array.findIndex(x=>x.counterType==="pattel")===i);
    expect(()=>items(missing,"corp","de")).toThrow(/^chronicle_fort_virus_counter_/);
    const malformed=structuredClone(event);
    delete malformed.publicPayload.resolvedEffects!.find(e=>e.counterType==="pattel")!.fortVirusCounter!.targetScope;
    expect(()=>items(malformed,"corp","de")).toThrow(/^chronicle_fort_virus_counter_/);
    for (const viewer of viewers) for (const locale of locales) {
      const missingTargetTitle = { ...catalog(locale) };
      delete missingTargetTitle[491];
      expect(() => formatChronicleEffectItems(event, viewer, missingTargetTitle, translate(locale), { eventItemSuppressed: true }))
        .toThrow("choice_card_title_missing: 491");
    }
  }
});
it.each(["charge", "paid-pass", "pass-paid"] as const)("keeps native Pattel provenance through actual prevention (%s)", (mode)=>{
  const f=runBrokenIce(`native-pattel-${mode}`,2,mode==="charge"?"charge":"paid");
  const opened=assignBrokenIce(f,false);
  expect(opened.runner.clicks).toBe(f.state.runner.clicks);
  if(mode==="charge") {
    expect(opened.corpRunnerVirusCounterPreventionCharges??0).toBe(0);
    expect(opened.corp.credits).toBe(f.state.corp.credits);
    expect(f.iceIds.map(id=>opened.cardInstances[id]?.counters?.pattel??0)).toEqual([0,0]);
    expect(inspectIce(f,opened)).toMatchObject(f.sourceIds.map((source,i)=>({sourceCardInstanceId:f.initial.cardInstances[source]!.publicInstallation,addedCounterAmount:0,remainingCounters:0,fortVirusCounter:{pending:0,prevented:1,creditsPaid:0,chargesSpent:1,targetScope:{positionKey:`ice:${i}`}}})));
    return;
  }
  expect(opened.pendingChoice?.source).toBe("card_implementation.counter_prevention_replacement");
  expect(opened.pendingVirusCounterPrevention?.targets).toHaveLength(2);
  expect(inspectIce(f,opened)).toMatchObject(f.sourceIds.map((source,i)=>({sourceCardInstanceId:f.initial.cardInstances[source]!.publicInstallation,addedCounterAmount:0,remainingCounters:0,fortVirusCounter:{pending:1,prevented:0,creditsPaid:0,chargesSpent:0,targetScope:{positionKey:`ice:${i}`}}})));
  const restored = JSON.parse(JSON.stringify(opened)) as GameState;
  expect(hashState(restored)).toBe(hashState(opened));
  const offered = getLegalActions(restored, "corp").find(action => action.type === "resolve_choice")!;
  const preventionOption = restored.pendingChoice!.options.find(option => option.id.startsWith("prevent_"))!;
  for (const defect of ["missing-source", "invalid-run", "invalid-position"] as const) {
    const corrupt = structuredClone(restored);
    const target = corrupt.pendingVirusCounterPrevention!.targets[0]!;
    expect(target.kind).toBe("card");
    if (target.kind !== "card" || !target.successfulRunSource) throw Error("native Pattel origin missing");
    if (defect === "missing-source") Reflect.deleteProperty(target, "successfulRunSource");
    if (defect === "invalid-run") Object.assign(target.successfulRunSource, { runId: "bogus" });
    if (defect === "invalid-position") Object.assign(target.successfulRunSource.targetScope, { positionKey: "ice:99" });
    const before = hashState(corrupt), credits = corrupt.corp.credits;
    const rejected = applyAction(corrupt, {
      matchId: corrupt.matchId, side: "corp", actionId: offered.actionId,
      clientKnownStateVersion: corrupt.stateVersion,
      selectedChoices: { choiceId: corrupt.pendingChoice!.choiceId, selectedOptionIds: [preventionOption.id] },
    });
    expect(rejected.ok).toBe(false);
    if (rejected.ok) throw Error("corrupt Pattel origin accepted");
    expect(rejected.error.message).toContain("installed_ice_virus_counter_prevention_binding_invalid");
    expect(hashState(corrupt)).toBe(before);
    expect(corrupt.corp.credits).toBe(credits);
    expect(corrupt.pendingVirusCounterPrevention!.targets).toHaveLength(2);
  }
  const pay = (s:GameState)=>applyChoice(s,"corp",s.pendingChoice!.options.find(o=>o.id.startsWith("prevent_"))!.id);
  let done=mode==="paid-pass"?pay(restored):applyChoice(restored,"corp","pass");
  if(done.pendingChoice) done=pay(done);
  expect(done.pendingVirusCounterPrevention).toBeUndefined();
  expect(done.pendingChoice).toBeUndefined();
  expect(done.activeSide).toBe("runner");
  expect(done.runner.clicks).toBe(opened.runner.clicks);
  expect(done.corp.credits).toBe(opened.corp.credits-1);
  expect(f.iceIds.map(id=>done.cardInstances[id]?.counters?.pattel??0)).toEqual(mode==="paid-pass"?[0,1]:[1,0]);
  expect(inspectIce(f,done).filter(e=>e.fortVirusCounter?.pending===0)).toMatchObject(f.sourceIds.map((source,i)=>{const prevent=i===(mode==="paid-pass"?0:1);return {sourceCardInstanceId:f.initial.cardInstances[source]!.publicInstallation,addedCounterAmount:prevent?0:1,remainingCounters:prevent?0:1,fortVirusCounter:{pending:0,prevented:prevent?1:0,creditsPaid:prevent?1:0,chargesSpent:0,targetScope:{positionKey:`ice:${i}`}}};}));
});

it("does not republish a natively derezzed broken ICE definition through choice or receipt", () => {
  const f = runBrokenIce("native-pattel-derez", 2, "none", false, true);
  const hidden = f.iceIds[1]!, visible = f.iceIds[0]!;
  expect(f.state.cardInstances[hidden]).toMatchObject({ faceup: false, rezzed: false });
  expect(f.state.eventLog.some(e => e.publicPayload.runnerUtilityAbility === "derez_fully_broken_passed_ice")).toBe(true);
  const choice = f.state.pendingChoice!;
  const hiddenOptions = choice.options.filter(o => o.metadata?.targetCardInstanceId === hidden);
  expect(hiddenOptions).toHaveLength(2);
  const localizedTitle = catalog("en")[491]!.title;
  for(const opt of hiddenOptions) expect(opt.label).not.toContain(localizedTitle);
  const actor = getPlayerView(f.state,"runner");
  const hiddenView = actor.servers.find(s=>s.id==="rd")!.ice[1]!;
  expect(hiddenView.known).toBe(false);
  const actorHidden = actor.pendingChoice!.options.filter(o=>o.metadata?.targetCardInstanceId === hiddenView.instanceId);
  expect(actorHidden).toHaveLength(2);
  for(const opt of actorHidden) { expect(opt.label).not.toContain(localizedTitle); expect(opt.card?.known).not.toBe(true); expect(JSON.stringify(opt)).not.toContain(`"${hidden}"`); }
  const targets = [hidden,visible];
  const selected = f.sourceIds.map((source,i)=>choice.options.find(o=>o.metadata?.sourceCardInstanceId === source && o.metadata?.targetCardInstanceId === targets[i])!.id);
  const done=applyChoicesNative(JSON.parse(JSON.stringify(f.state)),selected);
  expect(f.iceIds.map(id=>done.cardInstances[id]?.counters?.pattel??0)).toEqual([1,1]);
  const receipts=iceEffects(done,f.initial); expect(receipts).toHaveLength(2);
  for (const viewer of viewers) {
    const e=byViewer(done,viewer,receipts[0]!.eventId);
    expect(e.publicPayload.targetCardDefinitionIds).toBeUndefined();
    expect(e.publicPayload.targetCardDefinitionId).toBeUndefined();
    expect(e.publicPayload.targets?.targetCardDefinitionId).toBeUndefined();
    const outcomes=e.publicPayload.resolvedEffects!.filter(x=>x.counterType==="pattel");
    expect(outcomes[0]?.targetCardDefinitionId).toBeUndefined();
    expect(outcomes[0]?.fortVirusCounter?.targetScope?.positionKey).toBe("ice:1");
    expect(outcomes[1]?.targetCardDefinitionId).toBe(491);
    expect(JSON.stringify(outcomes)).not.toContain(`"${hidden}"`);
    expect(byViewer(replay(f.initial,done),viewer,receipts[0]!.eventId)).toEqual(e);
    for(const locale of locales) assertIcePresentation(f,done,viewer,locale);
  }
});
