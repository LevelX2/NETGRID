import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { chronicleCorpusTitles, testCardTitle } from "../../../tests/fixtures/card-title";
import { franchisePosition } from "../../../tests/cards/employee-owned-franchise/fixture";
import { corpBoard } from "../../../tests/maintenance-window/extension-fixture";
import { fixture as blueprint } from "../../../tests/maintenance-window/made-to-measure-blueprint/fixture";
import { fixture as supplies } from "../../../tests/maintenance-window/neutral-operations/fixture";
import { fixture as emergencyMandate, offer as mandateOffer, apply as mandateApply, choice as mandateChoice } from "../../../tests/maintenance-window/emergency-mandate/fixture";
import { scoredIceReserveFixture, scoreReserve, nextReserveTurn } from "../../../packages/engine/src/test-fixtures/scored-ice-reserve-fixture";
import { markerAccess } from "../../../tests/fixtures/access-payment";
import { actionCueWindow, cueOwnsAction, deriveEventPresentation, deriveOpponentActionCues } from "./action-cues";
import { confirmedEventSounds, resourceEffectSounds } from "../features/actions/local-action-sounds";
import { chronicleDeliveries } from "../features/chronicle/model/chronicle-deliveries";
import { applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { DEMO_DECKS, projectChronicleSequences } from "@netgrid/shared";
import {
  MECHANIC_SMOKE_DECKS, MECHANIC_SMOKE_GAMES, putCorpIceCopyOnServer,
  ONR_V1_RUNNER_DECK, ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK, moveRunnerCardToGrip,
  scoreCorpAgendaForTest, setCardCounterForTest, sourceDefinition,
  apply, applyChoice, applyChoices, removeEverywhere, installRunnerProgramForTest, moveRunnerCardCopyToGrip, putCorpIceOnServer, putCorpRootInRemote,
  toRunnerTurn, toRunnerTurnFromCorpMain, v193CardReleaseGame, encounterIce,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest, addRezzedCorpRootForTest, passRootRezWindowBeforeAccessIfOpen } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { hiddenTwin, playerOutput } from "../../../packages/engine/src/test-fixtures/hidden-information-twin";
import { moveCard } from "../../../packages/engine/src/game/state/move-card";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { presentation } from "../test-utils/chronicle-run-start";
import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import corpus from "./__fixtures__/chronicle-localization-corpus.json";
import {
  chronicleEventProjectionPlan,
  shouldSuppressChronicleEventItem,
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleContext,
  type ChronicleTranslate,
} from "./chronicle";
import type { PublicCardPresentationsById } from "./public-card-presentation";

const catalogs = corpus.catalogs as unknown as PublicCardPresentationsById[];
const locales = { de, en, fr };
type Locale = keyof typeof locales;

function translator(locale: Locale): ChronicleTranslate {
  return createTranslator({
    locale,
    messages: locales[locale],
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
}

function example(id: number, override?: Record<string, unknown>) {
  const row = corpus.cases.find((row) => row.id === id)!;
  const event: PublicGameEvent = {
    eventId: id,
    type: row.payload.actionType,
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload: {
      ...row.payload,
      ...override,
    } as PublicGameEvent["publicPayload"],
  };
  return { row, event };
}

function render(id: number, locale: Locale, override?: Record<string, unknown>) {
  const { row, event } = example(id, override);
  const before = structuredClone(event);
  const translate = translator(locale);
  const cardPresentationsById = {
    ...chronicleCorpusTitles(locale),
    ...catalogs[row.catalog],
  };
  const side = row.side as Side;
  const items = row.kind === "event"
    ? [formatChronicleEvent(event, side, {
        ...row.context,
        cardPresentationsById,
        translate,
      } as Omit<ChronicleContext, "side">)]
    : formatChronicleEffectItems(event, side, cardPresentationsById, translate, { eventItemSuppressed: true });
  expect(event).toEqual(before);
  return items;
}

function runWithRig(ids: number[], extraEvents: number[] = []) {
  const initial = createGameAfterSetup({
    seed: "supplement-1",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards.filter(c => ![545, 589, 590].includes(c.id)),
        ...[545, 589, 590].map(id => ({ id, quantity: 1 }))],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, ...[145, 214, 306, 374, 383, 1279, ...[373, 1054].filter(id => ids.includes(id)), ...extraEvents].map(id => ({ id, quantity: 2 }))],
    },
  });
  const corp = apply(initial, "corp", a => a.type === "mandatory_draw");
  corp.corp.credits = 40;
  putCorpIceOnServer(corp, "rd", 590);
  putCorpIceOnServer(corp, "rd", 589);
  let start = toRunnerTurnFromCorpMain(corp);
  start.runner.credits = 40;
  start.runner.clicks = ids.length + 1;
  for (const id of ids) {
    const source = moveRunnerCardCopyToGrip(start, id);
    start = apply(start, "runner", a => a.type === "install_card" && a.source === source);
  }
  return start;
}

it.each([214, 145])("separates the activated run source from the roll of %i", id => {
  const start = runWithRig([id, 1279]);
  const run = apply(start, "runner", a => a.type === "activated_card_ability" && a.payload?.serverId === "rd");
  const replay = replayEvents(start, run.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(run));
  const cards = listPublicCardViews();
  const roll = Math.floor(run.randomDrawRecords.at(-1)!.value * 6) + 1;
  for (const side of ["corp", "runner", "observer"] as const) {
    const event = side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(run.eventLog.at(-1)!))
      : getPlayerView(run, side).publicEvents.at(-1)!;
    expect(event.publicPayload.sourceDefinitionId).toBe(1279);
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const source = ui.cardPresentationsById[id]!.title;
      const title = ui.translate("details.runStrengthRoll", { source, roll, strength: roll });
      expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, ui.translate))
        .toMatchObject([{ cardDefinitionId: id, title }]);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        expect(panel).toContain(ui.cardPresentationsById[1279]!.title);
        expect(panel.split(title), panel).toHaveLength(2);
      }
    }
  }
});

it.each([[214, 214], [145, 214]])("keeps both rolls in the selected order for %i and %i", (first, second) => {
  const start = runWithRig([second, first]);
  const opened = apply(start, "runner", a => a.type === "start_run" && a.payload?.serverId === "rd");
  const { remaining } = opened.pendingRunStartSourceOrder!;
  const selected = remaining.find(s => opened.cardInstances[s.sourceCardId]!.definitionId === first)!;
  const option = opened.pendingChoice!.options.find(o => o.value === `random_strength:${selected.sourceCardId}`)!;
  const run = applyChoice(opened, "runner", option.id);
  const replay = replayEvents(start, run.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(run));
  const cards = listPublicCardViews();
  const rolls = run.randomDrawRecords.slice(start.randomDrawRecords.length).map(d => Math.floor(d.value * 6) + 1);
  expect(rolls).toHaveLength(2);
  expect(run.run?.runStartRandomStrengthByBreaker?.[selected.sourceCardId]).toBe(rolls[0]);
  for (const side of ["corp", "runner", "observer"] as const) {
    const events = side === "observer"
      ? run.eventLog.slice(-2).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
      : getPlayerView(run, side).publicEvents.slice(-2);
    const effects = events[1]!.publicPayload.resolvedEffects!;
    expect(effects.map(e => [e.effectId, e.sourceDefinitionId, e.dieRoll])).toEqual([[0, first, rolls[0]], [1, second, rolls[1]]]);
    for (const source of remaining) expect(JSON.stringify(effects)).not.toContain(source.sourceCardId);
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const titles = [first, second].map((id, i) => ui.translate("details.runStrengthRoll", {
        source: ui.cardPresentationsById[id]!.title, roll: rolls[i]!, strength: rolls[i]!,
      }));
      expect(withChroniclePresentationForTest(events[1]!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, ui.translate)
        .map(item => item.title)).toEqual(titles);
      // The panel shows the most recent outcome first.
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render(events, mode);
        const lastAt = panel.indexOf(titles[1]!);
        expect(lastAt, panel).toBeGreaterThanOrEqual(0);
        expect(panel.indexOf(titles[0]!, lastAt + 1), panel).toBeGreaterThan(lastAt);
      }
    }
  }
});

it("places the run roll before the immediate bypass of an already rezzed ICE", () => {
  const start = runWithRig([214]);
  const outer = start.corp.servers.find(s => s.id === "rd")!.ice.at(-1)!;
  Object.assign(start.cardInstances[outer]!, { faceup: true, rezzed: true });
  const job = moveRunnerCardCopyToGrip(start, 306);
  const run = apply(start, "runner", a => a.type === "play_event" && a.source === job && a.payload?.serverId === "rd");
  const replay = replayEvents(start, run.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(run));
  const cards = listPublicCardViews();
  for (const side of ["corp", "runner", "observer"] as const) {
    const event = side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(run.eventLog.at(-1)!))
      : getPlayerView(run, side).publicEvents.at(-1)!;
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const items = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, ui.translate, { runGroupServerId: "rd" });
      expect(items.map(i => i.cardDefinitionId)).toEqual([214, 306]);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        const passAt = panel.indexOf(ui.cardPresentationsById[589]!.title);
        expect(passAt, panel).toBeGreaterThanOrEqual(0);
        expect(panel.indexOf(items[0]!.title), panel).toBeGreaterThan(passAt);
      }
    }
  }
});

function puzzleTurn(copies: number, reward = false) {
  const initial = createGameAfterSetup({
    seed: "delayed-corp-trash",
    corpDeck: { ...DEMO_DECKS.demo_corp_001, cards: [
      ...DEMO_DECKS.demo_corp_001.cards.filter(c => ![17, 1312].includes(c.id)), { id: 17, quantity: 2 }, { id: 1312, quantity: 1 },
    ] },
    runnerDeck: { ...DEMO_DECKS.demo_runner_001, cards: [
      ...DEMO_DECKS.demo_runner_001.cards.filter(c => ![374, 383, 732].includes(c.id)),
      ...[374, 383, 732].map(id => ({ id, quantity: 1 })),
    ] },
  });
  const corp = apply(initial, "corp", a => a.type === "mandatory_draw");
  corp.corp.credits = 40;
  // Place both copies on distinct actual forts, then use native runs/rez.
  const first = putCorpIceOnServer(corp, "hq", 17);
  const second = Object.values(corp.cardInstances).find(c => c.definitionId === 17 && c.instanceId !== first)!.instanceId;
  removeEverywhere(corp, second);
  corp.corp.servers.find(s => s.id === "rd")!.ice.push(second);
  Object.assign(corp.cardInstances[second]!, { zone: { side: "corp", zone: "serverIce", serverId: "rd" }, faceup: false, rezzed: false });
  let start = toRunnerTurnFromCorpMain(corp);
  start.runner.credits = 40;
  start.runner.clicks = 12;
  for (const id of reward ? [374, 383, 732] : [374]) {
    const source = moveRunnerCardCopyToGrip(start, id);
    start = apply(start, "runner", a => a.type === "install_card" && a.source === source);
  }
  if (reward) start = apply(start, "runner", a => a.payload?.runnerUtilityAbility === "optional_extra_action_with_delayed_damage");
  const before = structuredClone(start);
  const ids = [first, second].slice(0, copies);
  for (const fort of (["hq", "rd"] as const).slice(0, copies)) {
    start = encounterIce(start, fort, 17);
    expect(start.run?.encounteredIceId).toBe(fort === "hq" ? first : second);
    start = apply(start, "runner", a => a.type === "continue_run");
    expect(start.run).toBeUndefined();
  }
  expect(start.runnerTurnFlags?.delayedCorpInstalledCardTrashAtTurnEndIds ?? []).toEqual([...ids].sort());
  return { before, scheduled: start, ids, first, second };
}

function assertDelayedTrashPanel(finished: ReturnType<typeof puzzleTurn>["scheduled"], expected: number[]) {
  const cards = listPublicCardViews();
  const restoredState = JSON.parse(JSON.stringify(finished)) as typeof finished;
  expect(hashState(restoredState)).toBe(hashState(finished));
  for (const side of ["corp", "runner", "observer"] as const) {
    const read = (state: typeof finished) => side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(state.eventLog.at(-1)!))
      : getPlayerView(state, side).publicEvents.at(-1)!;
    const event = read(finished);
    expect(read(restoredState)).toEqual(event);
    const receipts = event.publicPayload.resolvedEffects?.filter(e => e.reason === "delayed_corp_installed_trash_at_turn_end") ?? [];
    expect(receipts.map(e => e.cardDefinitionId).sort((a,b) => a! - b!)).toEqual([...expected].sort((a,b) => a-b));
    const restored = JSON.parse(JSON.stringify(event)) as PublicGameEvent;
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const items = formatChronicleEffectItems(restored, side, ui.cardPresentationsById, ui.translate, { eventItemSuppressed: true });
      const ids = receipts.map(e => `${event.eventId}:effect:${e.effectId}`);
      expect(items.filter(i => ids.includes(i.id)).map(i => i.id)).toEqual(ids);
      const payout = event.publicPayload.resolvedEffects?.find(e => e.reason === "field_reporter_end_turn_payout");
      if (payout) {
        const payoutIndex = items.findIndex(i => i.id === `${event.eventId}:effect:${payout.effectId}`);
        expect(payoutIndex).toBeGreaterThanOrEqual(0);
        expect(payoutIndex).toBeLessThan(items.findIndex(i => i.id === ids[0]));
      }
      for (const receipt of receipts) {
        const def = receipt.cardDefinitionId!;
        const card = ui.cardPresentationsById[def]!.title;
        const title = ui.translate("effect.cardTrashedAtTurnEnd", {card});
        expect(items.filter(i => i.id === `${event.eventId}:effect:${receipt.effectId}`)).toMatchObject([{ title, cardTitle: card, cardDefinitionId: def, actor: "corp", category: "card", icon: "discard", importance: "important", visibility: "public" }]);
        const count = expected.filter(d => d === def).length;
        expect(items.filter(i => i.title === title)).toHaveLength(count);
        for (const mode of ["simple", "medium", "full"] as const)
          expect(ui.render([restored], mode).split(title), `${side}/${locale}/${mode}`).toHaveLength(count + 1);
      }
    }
  }
}

it.each([1, 2])("publishes each native delayed Corp trash when the Runner turn actually ends (%i)", copies => {
  const { before, scheduled, ids } = puzzleTurn(copies);
  const announced = scheduled.eventLog.at(-1)!;
  expect(announced.publicPayload.resolvedEffects?.some(e => e.subroutineType === "end_the_run_and_trash_source_at_end_of_turn")).toBe(true);
  expect(announced.publicPayload.resolvedEffects?.some(e => e.kind === "trash_card")).toBe(false);
  for (const side of ["corp", "runner", "observer"] as const) {
    const event = side === "observer" ? spectatorEvent(projectEngineEventToPublicEvent(announced))
      : getPlayerView(scheduled, side).publicEvents.at(-1)!;
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(listPublicCardViews(), locale, side);
      const source = ui.cardPresentationsById[17]!.title;
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        expect(panel).toContain(ui.translate("effect.sourceTrashScheduledAtTurnEnd", { source }));
        expect(panel).not.toContain(ui.translate("effect.cardTrashedAtTurnEnd", { card: source }));
      }
    }
  }
  for (const id of ids) expect(scheduled.corp.archives).not.toContain(id);
  const finished = apply(scheduled, "runner", a => a.type === "end_turn");
  expect(finished.activeSide).toBe("corp");
  for (const id of ids) {
    expect(finished.corp.archives).toContain(id);
    expect(finished.cardInstances[id]).toMatchObject({ zone: { side: "corp", zone: "archives" }, faceup: true });
  }
  const replay = replayEvents(before, finished.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(finished));
  for (const side of ["corp", "runner", "observer"] as const) {
    const event = side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(finished.eventLog.at(-1)!))
      : getPlayerView(finished, side).publicEvents.at(-1)!;
    const effects = event.publicPayload.resolvedEffects ?? [];
    const results = effects.filter(e => e.kind === "trash_card" && e.reason === "delayed_corp_installed_trash_at_turn_end");
    expect(results).toHaveLength(copies);
    expect(new Set(results.map(e => e.effectId)).size).toBe(copies);
    expect(results).toEqual([...ids].sort().map(() => expect.objectContaining({ side: "corp", amount: 1, visibility: "public", cardDefinitionId: 17 })));
    const payout = effects.find(e => e.reason === "field_reporter_end_turn_payout");
    expect(payout).toMatchObject({kind: "gain_credits", amount: copies});
    expect(effects.indexOf(payout!)).toBeLessThan(effects.indexOf(results[0]!));
    for (const id of ids) expect(JSON.stringify(results)).not.toContain(id);
  }
  assertDelayedTrashPanel(finished, ids.map(() => 17));
});

it("completes delayed Corp trash in the real first-damage reward continuation", () => {
  const { before, scheduled, ids } = puzzleTurn(1, true);
  const opened = apply(scheduled, "runner", a => a.type === "end_turn");
  expect(opened.pendingChoice?.presentationKey).toBe("first_damage_draw");
  expect(opened.corp.archives).not.toContain(ids[0]);
  expect(opened.eventLog.at(-1)!.publicPayload.resolvedEffects?.some(e => e.reason === "delayed_corp_installed_trash_at_turn_end")).toBeFalsy();
  expect(opened.eventLog.at(-1)!.publicPayload.resolvedEffects?.some(e => e.kind === "damage" && e.reason === "end_of_turn")).toBe(true);
  const restored = JSON.parse(JSON.stringify(opened)) as typeof opened;
  for (const option of ["decline", "draw"]) {
    const finished = applyChoice(restored, "runner", option);
    expect(finished.activeSide).toBe("corp");
    expect(finished.corp.archives).toContain(ids[0]);
    expect(finished.eventLog.at(-1)!.publicPayload.actionType).toBe("resolve_choice");
    expect(finished.eventLog.at(-1)!.publicPayload.resolvedEffects?.filter(e => e.reason === "delayed_corp_installed_trash_at_turn_end")).toMatchObject([{ kind: "trash_card", cardDefinitionId: 17, amount: 1 }]);
    const replay = replayEvents(before, finished.eventLog.slice(before.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(finished));
    expect(replay.state.eventLog.at(-1)?.publicPayload).toEqual(finished.eventLog.at(-1)?.publicPayload);
    assertDelayedTrashPanel(finished, [17]);
  }
});

it("reports only actual scheduled Corp departures, not duplicate, gone or empty markers", () => {
  for (const scenario of ["duplicate", "gone", "empty"] as const) {
    const { scheduled, ids } = puzzleTurn(scenario === "empty" ? 0 : 1);
    if (scenario === "duplicate") scheduled.runnerTurnFlags!.delayedCorpInstalledCardTrashAtTurnEndIds = [ids[0]!, ids[0]!];
    if (scenario === "gone") {
      moveCard(scheduled, ids[0]!, { side: "corp", zone: "archives" }, { faceup: true, rezzed: true });
    }
    const start = structuredClone(scheduled);
    const finished = apply(start, "runner", a => a.type === "end_turn");
    const effects = finished.eventLog.at(-1)!.publicPayload.resolvedEffects ?? [];
    expect(effects.filter(e => e.reason === "delayed_corp_installed_trash_at_turn_end")).toHaveLength(scenario === "duplicate" ? 1 : 0);
    expect(finished.corp.archives.length - start.corp.archives.length).toBe(scenario === "duplicate" ? 1 : 0);
    expect(finished.runnerTurnFlags?.delayedCorpInstalledCardTrashAtTurnEndIds).toBeUndefined();
    const replay = replayEvents(start, finished.eventLog.slice(start.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(finished));
  }
});

it("binds copied Puzzle subroutine trash to the actual House of Mirrors installation", () => {
  const { scheduled, first } = puzzleTurn(1);
  // Controlled starting placement, actual copy choice and subsequent run/turn transitions.
  const mirrors = putCorpIceOnServer(scheduled, "archives", 1312);
  const before = structuredClone(scheduled);
  let state = encounterIce(scheduled, "archives", 1312);
  const copy = state.pendingChoice!.options.find(o => o.metadata?.targetCardInstanceId === first)!;
  expect(copy.metadata?.creditCost).toBe(1);
  state = applyChoice(state, "corp", copy.id);
  expect(state.run?.encounterIceProfileCopy?.sourceIceId).toBe(mirrors);
  state = apply(state, "runner", a => a.type === "continue_run");
  expect(state.run).toBeUndefined();
  expect(state.runnerTurnFlags?.delayedCorpInstalledCardTrashAtTurnEndIds).toEqual([first, mirrors].sort());
  const finished = apply(state, "runner", a => a.type === "end_turn");
  expect(finished.corp.archives).toEqual(expect.arrayContaining([first, mirrors]));
  expect(finished.eventLog.at(-1)!.publicPayload.resolvedEffects?.filter(e => e.reason === "delayed_corp_installed_trash_at_turn_end").map(e => e.cardDefinitionId)).toEqual([first, mirrors].sort().map(id => finished.cardInstances[id]!.definitionId));
  const replay = replayEvents(before, finished.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(finished));
  assertDelayedTrashPanel(finished, [17, 1312]);
});

it("keeps controlled concealed scheduled source twins equal until the actual Archives reveal", () => {
  const { scheduled, first } = puzzleTurn(0);
  // Controlled private precondition. No public run or source identity is forged.
  scheduled.runnerTurnFlags!.delayedCorpInstalledCardTrashAtTurnEndIds = [first];
  const other = Object.values(scheduled.cardInstances).find(c => c.definitionId === 1312)!.instanceId;
  const twin = hiddenTwin(scheduled, first, other);
  expect(playerOutput(scheduled, "runner")).toEqual(playerOutput(twin, "runner"));
  for (const [start, id, def] of [[scheduled, first, 17], [twin, other, 1312]] as const) {
    const finished = apply(start, "runner", a => a.type === "end_turn");
    expect(finished.cardInstances[id]).toMatchObject({ faceup: true, zone: { side: "corp", zone: "archives" } });
    for (const event of [getPlayerView(finished, "runner").publicEvents.at(-1)!, getPlayerView(finished, "corp").publicEvents.at(-1)!, spectatorEvent(projectEngineEventToPublicEvent(finished.eventLog.at(-1)!) )]) {
      const receipts = event.publicPayload.resolvedEffects?.filter(e => e.reason === "delayed_corp_installed_trash_at_turn_end");
      expect(receipts).toMatchObject([{ cardDefinitionId: def, amount: 1, visibility: "public" }]);
      expect(JSON.stringify(receipts)).not.toContain(id);
    }
    const replay = replayEvents(start, finished.eventLog.slice(start.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(finished));
  }
});

it("keeps independent actual Archive Service payout separate from the delayed rule trash", () => {
  const { scheduled, first, second } = puzzleTurn(1);
  // Controlled real marker and ICE counter; the native next-turn owner trashes
  // the other physical card and actually pays Service, not the rule's Puzzle.
  scheduled.archiveService = { sourceDefinitionId: 1056, markers: 1, rule: {
    counterAmount: 1, runnerTagAmount: 1, runnerCreditsPerCorpTrash: 1,
    corpRemovalClicks: 1, corpRemovalCredits: 1,
  } };
  setCardCounterForTest(scheduled, second, "kludge", 1);
  const before = structuredClone(scheduled);
  const finished = apply(scheduled, "runner", a => a.type === "end_turn");
  expect(finished.corp.archives).toEqual(expect.arrayContaining([first, second]));
  expect(finished.archiveService?.latestCompletedTrash?.cardIds).toEqual([second]);
  expect(finished.runner.credits - before.runner.credits).toBe(2); // reporter +1, Service +1
  const replay = replayEvents(before, finished.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(finished));
  for (const side of ["corp", "runner", "observer"] as const) {
    const event = side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(finished.eventLog.at(-1)!))
      : getPlayerView(finished, side).publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({ archiveServiceTrashCount: 1, archiveServiceRunnerCredits: 1, archiveServiceTrashedDefinitionIds: "17" });
    expect(event.publicPayload.resolvedEffects?.filter(e => e.reason === "delayed_corp_installed_trash_at_turn_end")).toMatchObject([{ cardDefinitionId: 17, amount: 1 }]);
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(listPublicCardViews(), locale, side);
      const card = ui.cardPresentationsById[17]!.title;
      const service = ui.translate("details.archiveServiceTrash", { title: ui.cardPresentationsById[1056]!.title, cards: card, credits: 1 });
      const delayed = ui.translate("effect.cardTrashedAtTurnEnd", { card });
      expect(ui.show(event).title).toContain(service);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        expect(panel.split(service)).toHaveLength(2);
        expect(panel.split(delayed)).toHaveLength(2);
      }
    }
  }
});

it("diagnoses malformed native-derived delayed Corp trash and never trusts flat CSV", () => {
  const { scheduled } = puzzleTurn(1);
  const finished = apply(scheduled, "runner", a => a.type === "end_turn");
  const native = getPlayerView(finished, "runner").publicEvents.at(-1)!;
  const ui = presentation(listPublicCardViews(), "en", "runner");
  const show = (event: PublicGameEvent) => formatChronicleEffectItems(event, "runner", ui.cardPresentationsById, ui.translate, { eventItemSuppressed: true });
  const flat = structuredClone(native);
  flat.publicPayload.corpInstalledCardsTrashedAtTurnEnd = 1;
  flat.publicPayload.corpInstalledCardTrashAtTurnEndDefinitionIds = "17";
  expect(show(flat)).toEqual(show(native));
  flat.publicPayload.resolvedEffects = flat.publicPayload.resolvedEffects!.filter(e => e.reason !== "delayed_corp_installed_trash_at_turn_end");
  expect(() => show(flat)).toThrow("chronicle_delayed_corp_trash_unbound");
  for (const replacement of [
    { effectId: undefined }, { effectId: -1 }, { kind: "gain_credits" },
    { amount: 0 }, { amount: 2 }, { side: "runner" }, { atTurnStart: true },
    { cardDefinitionId: undefined }, { cardDefinitionId: 999999999, cardTitle: "Puzzle" },
    { redactedKind: "installed_card" }, { sourceCardInstanceId: "private-source" },
    { targetCardInstanceId: "private-target" }, { visibility: "private_to_side" },
  ]) {
    const event = structuredClone(native);
    Object.assign(event.publicPayload.resolvedEffects!.find(e => e.reason === "delayed_corp_installed_trash_at_turn_end")!, replacement);
    expect(() => show(event), JSON.stringify(replacement)).toThrow("chronicle_delayed_corp_trash_unbound");
  }
  const duplicate = structuredClone(native);
  const receipt = duplicate.publicPayload.resolvedEffects!.find(e => e.reason === "delayed_corp_installed_trash_at_turn_end")!;
  duplicate.publicPayload.resolvedEffects!.push(structuredClone(receipt));
  expect(() => show(duplicate)).toThrow("chronicle_delayed_corp_trash_unbound");
});

function endWithReporters(copies: number, tag: boolean, protection: number[] = [], grants = 0) {
  const rig = copies === 1 ? [374, 214] : [374, 383, 214, 374];
  rig.push(...protection);
  let start = runWithRig(rig, grants ? [328] : []);
  if (tag) {
    const asset = putCorpRootInRemote(start, 545);
    Object.assign(start.cardInstances[asset]!, { faceup: true, rezzed: true });
    start.runner.tags = 1;
    start.runnerTurnFlags!.runnerReceivedTagThisTurn = true;
  }
  const grantIds = Object.values(start.cardInstances).filter(c => c.definitionId === 328).slice(0, grants).map(c => c.instanceId);
  for (const id of grantIds) {
    removeEverywhere(start, id);
    start.runner.grip.push(id);
    Object.assign(start.cardInstances[id]!, {zone:{side:"runner",zone:"grip"},faceup:true});
  }
  start.runner.clicks += grants;
  const grantStart = structuredClone(start);
  const grantStates: (typeof start)[] = [];
  for (const id of grantIds) {
    start = apply(start, "runner", a => a.type === "play_event" && a.source === id);
    grantStates.push(structuredClone(start));
  }
  if (copies === 2)
    start = apply(start, "runner", a => a.payload?.runnerUtilityAbility === "optional_extra_action_with_delayed_damage");
  const job = moveRunnerCardCopyToGrip(start, 306);
  const run = apply(start, "runner", a => a.type === "play_event" && a.source === job && a.payload?.serverId === "rd");
  const passed = apply(run, "corp", a => a.type === "rez_ice");
  const approach = apply(passed, "runner", a => a.type === "continue_run");
  const rez = apply(approach, "corp", a => a.type === "rez_ice");
  const ended = apply(rez, "runner", a => a.type === "continue_run");
  const after = apply(ended, "runner", a => a.type === "end_turn");
  return { start, run, passed, ended, after, grantStart, grantStates, grantIds };
}

it("separates the end-turn tag cause from the simultaneous ICE payout and its prevention", () => {
  const { start, ended: state, after: offered } = endWithReporters(1, true, [373]);
  const pass = applyChoice(offered, "runner", "pass");
  const use = applyChoice(offered, "runner", offered.pendingChoice!.options.find(o => o.id !== "pass")!.id);
  expect(offered.runner.credits - state.runner.credits).toBe(2);
  expect(pass.runner.tags).toBe(2);
  expect(use.runner.tags).toBe(1);
  for (const end of [pass, use]) {
    const replay = replayEvents(start, end.eventLog.slice(start.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
  }
  const cards = listPublicCardViews();
  for (const side of ["corp", "runner", "observer"] as const) {
    const last = (s: typeof start) => side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(s.eventLog.at(-1)!))
      : getPlayerView(s, side).publicEvents.at(-1)!;
    const window = last(offered), declined = last(pass), protectedEvent = last(use);
    expect(window.publicPayload).toMatchObject({
      sourceDefinitionId: 374, eventModificationCauseDefinitionId: 545, imminentTagAmount: 1,
    });
    expect(declined.publicPayload).toMatchObject({
      eventModificationCauseDefinitionId: 545,
      resolvedEffects: [{ kind: "add_tags", sourceDefinitionId: 545, amount: 1, runnerTagsAfter: 2 }],
    });
    expect(protectedEvent.publicPayload).toMatchObject({
      eventModificationCauseDefinitionId: 545, sourceDefinitionId: 373, preventedTags: 1,
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const view = presentation(cards, locale, side);
      const name = (id: number) => testCardTitle(id, locale);
      const t = view.translate;
      const open = view.render([window], "simple");
      expect(open).toContain(name(374));
      expect(open).toContain(t("details.tagPreventionOpened", { source: name(545), amount: 1 }));
      expect(open).not.toContain(name(373));
      const subject = t(side === "runner" ? "actor.you" : "actor.runner");
      const received = view.render([declined], "simple");
      expect(received).toContain(t("details.tagPreventionPassed", { subject }));
      expect(received.split(name(545))).toHaveLength(2);
      expect(received).not.toContain(name(374));
      const avoided = view.render([protectedEvent], "full");
      expect(avoided).toContain(name(545));
      expect(avoided.split(t("details.sourceTrashed", { source: name(373) }))).toHaveLength(2);
      if(side!=="observer") for(const [state,event] of [[offered,window],[pass,declined],[use,protectedEvent]] as const) checkEndTurnTagCues(state,event,view,side);
    }
  }
});

function twoEndTurnSources(protection: number[], credits: number, grants = 0) {
  const { ended, grantStart, grantStates, grantIds } = endWithReporters(1, true, protection, grants);
  addRezzedCorpRootForTest(ended, 545, "r2", "second");
  ended.corp.credits = credits;
  const offered = apply(ended, "runner", a => a.type === "end_turn");
  return { ended, offered, grantStart, grantStates, grantIds };
}

function checkPublicSequence(
  start: ReturnType<typeof runWithRig>,
  states: (typeof start)[],
  check: (events: PublicGameEvent[], view: ReturnType<typeof presentation>, locale: Locale, side: Side | "observer") => void,
) {
  const cards = listPublicCardViews();
  const replays = states.map(end => {
    const replay = replayEvents(start, end.eventLog.slice(start.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    return replay.state;
  });
  for (const side of ["corp", "runner", "observer"] as const) {
    const read = (s: typeof start) => side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(s.eventLog.at(-1)!))
      : getPlayerView(s, side).publicEvents.at(-1)!;
    const events = states.map(read);
    expect(replays.map(read)).toEqual(events);
    for (const locale of ["de", "en", "fr"] as const)
      check(events, presentation(cards, locale, side), locale, side);
  }
}

function drawSounds(state: ReturnType<typeof runWithRig>, side: Side, view: ReturnType<typeof presentation>) {
  const playerView = getPlayerView(state, side);
  const event = playerView.publicEvents.at(-1)!;
  const { translate, cardPresentationsById } = view;
  return [false, true].map(actionCuesEnabled => {
    const shown = deriveEventPresentation({
      viewerSide: side, playerView, events: [event], translate,
      contextByEventId: { [event.eventId]: { cardPresentationsById } },
    }, { actionCuesEnabled, matchEnded: !!state.winner });
    const sounds = [...shown.cues, shown.actionSound(event), ...resourceEffectSounds(event)];
    if (event.publicPayload.strategicPlanningGroupChoiceResolved)
      expect(sounds.map(cue => cue?.sound)).not.toContain("choice");
    return sounds.flatMap(cue => cue?.sound === "draw" ? [cue.soundCount ?? 1] : []);
  });
}

it("keeps a base draw decision separate from the next extra draw offer", () => {
  const { beforeStart, offered, id } = franchisePosition({ optionalExtra: true });
  const base = applyChoice(offered, "corp", offered.pendingChoice!.options.find(o => o.value === id)!.id);
  const spend = applyChoice(base, "corp", "skip");
  const keep = applyChoice(base, "corp", "draw");
  const extra = applyChoice(spend, "corp", "draw");
  checkPublicSequence(beforeStart, [base, spend, keep, extra], ([open, spent, kept, selected], view, locale) => {
    const source = testCardTitle(1104, locale);
    const skip = view.translate("details.baseDrawSkipOpened", { source, count: 6 });
    const draw = view.translate("details.extraDrawOpened", { source: testCardTitle(411, locale), amount: 1 });
    expect(view.render([open!], "full")).toContain(skip);
    for (const result of [spent!, kept!]) {
      expect(result.publicPayload).not.toHaveProperty("choiceId");
      const panel = view.render([open!, result], "full");
      expect(panel).not.toContain(skip);
      expect(panel).toContain(source);
      expect(panel.split(draw)).toHaveLength(2);
      const wrongOffer = { ...open!, publicPayload: {
        ...open!.publicPayload, scoredAgendaStartDrawOpened: { sourceDefinitionId: 1104, franchiseCounters: 5 },
      } };
      expect(view.render([wrongOffer, result], "full")).toContain(view.translate("details.baseDrawSkipOpened", { source, count: 5 }));
    }
    const panel = view.render([open!, spent!, selected!], "full");
    expect(panel).not.toContain(draw);
    expect(panel).toContain(source);
    expect(panel).toContain(view.show(selected!).title);
  });
});

function scoredAgendaStart(other?: number) {
  const state = apply(MECHANIC_SMOKE_GAMES.counterRecurring("spotcheck-employee-empowerment"), "corp", a => a.type === "mandatory_draw");
  state.corp.maxHandSize = 100;
  const id = scoreCorpAgendaForTest(state, 411);
  if (other) {
    const next = scoreCorpAgendaForTest(state, other);
    if (other === 410) setCardCounterForTest(state, next, "bit", 2);
  }
  return { start: apply(state, "corp", a => a.type === "end_turn"), id };
}

it.each([undefined, 410, 411])("separates the scored agenda draw offer, decision and receipt with %s", other => {
  const { start, id } = scoredAgendaStart(other);
  const order = apply(start, "runner", a => a.type === "end_turn");
  const offer = other ? applyChoice(order, "corp", order.pendingChoice!.options.find(o => o.value === id)!.id) : order;
  const yes = applyChoice(offer, "corp", "draw");
  const no = applyChoice(offer, "corp", "skip");
  const ready = other === 411 ? applyChoice(yes, "corp", "skip") : yes;
  expect(ready.corp.hq).toEqual(offer.corp.hq);
  const draw = apply(ready, "corp", a => a.type === "mandatory_draw");
  const action = apply(draw, "corp", a => a.type === "activated_card_ability" && sourceDefinition(draw, a) === 411);
  expect(draw.corp.hq.length).toBe(ready.corp.hq.length + 2);
  expect(action.corp.hq.length).toBe(draw.corp.hq.length + 2);
  checkPublicSequence(start, [offer, yes, no, ready, draw, action], ([open, accepted, skipped, last, drawn, used], view, locale, side) => {
    const { translate: t, render, show } = view;
    const source = testCardTitle(411, locale), subject = t(side === "corp" ? "actor.you" : "actor.corp");
    const prompt = t("details.extraDrawOpened", { source, amount: 1 });
    const answer = t("details.extraDrawSelected", { subject, source, amount: 1 });
    const decline = t("details.extraDrawDeclined", { subject, source });
    expect(publicChronicleCardDefinitionIds(open!)).toContain(411);
    expect(open!.publicPayload.scoredAgendaStartDrawOpened).toEqual({ sourceDefinitionId: 411, amount: 1 });
    expect(render([open!], "full").split(prompt)).toHaveLength(2);
    expect(show(accepted!).title).toBe(answer);
    expect(show(skipped!).title).toBe(decline);
    for (const result of [accepted!, skipped!]) {
      expect(result.publicPayload).not.toHaveProperty("choiceId");
      expect(result.publicPayload).not.toHaveProperty("drawnCards");
      const panel = render([open!, result], "full");
      expect(panel.split(prompt), panel).toHaveLength(other === 411 ? 2 : 1);
      if (other === 410) expect(panel).toContain(testCardTitle(410, locale));
    }
    const sequence = other === 411 ? [open!, accepted!, last!] : [open!, accepted!];
    const panel = render(sequence, "full");
    expect(panel).not.toContain(prompt);
    expect(panel).toContain(source);
    const receipt = t("effect.cardsDrawn", { subject, count: 1, source });
    expect(render([drawn!], "full").split(receipt)).toHaveLength(2);
    expect(show(used!).title).toContain(source);
    expect(show(used!).title).toContain("2");
    expect(render([open!, { ...accepted!, stateVersionBefore: 99 }], "full")).toContain(prompt);
    expect(render([open!, { ...accepted!, turnSerial: 99 }], "full")).toContain(prompt);
    if (!other) {
      const wrongOffer = { ...open!, publicPayload: {
        ...open!.publicPayload, scoredAgendaStartDrawOpened: { sourceDefinitionId: 411, amount: 2 },
      } };
      expect(render([wrongOffer, accepted!], "full")).toContain(t("details.extraDrawOpened", { source, amount: 2 }));
      expect(() => show({ ...accepted!, publicPayload: { ...accepted!.publicPayload, selectedAdditionalDrawCount: 0 } }))
        .toThrow("chronicle_scored_agenda_draw_decision_invalid");
    }
  });
});

it("retains the scored agenda decision before the ICE reserve opens", () => {
  const f = scoredIceReserveFixture(491, [411]);
  const start = applyChoices(scoreReserve(f.state, f.source), "corp", f.targets.slice(0, 2));
  const id = scoreCorpAgendaForTest(start, 411);
  const order = nextReserveTurn(start);
  const offer = applyChoice(order, "corp", order.pendingChoice!.options.find(o => o.value === id)!.id);
  const yes = applyChoice(offer, "corp", "draw"), no = applyChoice(offer, "corp", "skip");
  checkPublicSequence(start, [offer, yes, no], ([open, accepted, skipped], view, locale, side) => {
    const source = testCardTitle(411, locale), subject = view.translate(side === "corp" ? "actor.you" : "actor.corp");
    const next = view.translate("details.iceReserve_turn_opened", { source: testCardTitle(1243, locale) });
    for (const result of [accepted!, skipped!]) {
      const decision = view.translate(result === accepted ? "details.extraDrawSelected" : "details.extraDrawDeclined", { subject, source, amount: 1 });
      const panel = view.render([open!, result], "full");
      expect(panel).toContain(decision);
      expect(panel).toContain(next);
      expect(panel).not.toContain(view.translate("details.extraDrawOpened", { source, amount: 1 }));
    }
  });
});

it.each([411, 1104])("preserves the scored agenda source %i before a tag roll offer", id => {
  const start = id === 1104 ? franchisePosition().beforeStart : scoredAgendaStart().start;
  addRezzedCorpRootForTest(start, 25, "r1", "satellite");
  start.runnerTurnFlags!.runAttemptsThisTurn = 4;
  const offer = apply(start, "runner", a => a.type === "end_turn");
  const yes = applyChoice(offer, "corp", "draw"), no = applyChoice(offer, "corp", "skip");
  expect(yes.pendingChoice?.source).toBe("corp.start_turn_tag_roll");
  checkPublicSequence(start, [offer, yes, no], ([open, accepted, skipped], view, locale) => {
    const source = testCardTitle(id, locale);
    const question = id === 411 ? view.translate("details.extraDrawOpened", { source, amount: 1 })
      : view.translate("details.baseDrawSkipOpened", { source, count: 6 });
    for (const result of [accepted!, skipped!]) {
      expect(result.publicPayload).toMatchObject({
        sourceDefinitionId: id, turnStartTagRollOpenedSourceDefinitionId: 25,
        turnStartTagRollOpened: {
          sourceDefinitionId: 25, turnSerial: yes.turnSerial,
          originStateVersion: yes.stateVersion,
          sourceOrdinal: yes.pendingAddTagContinuation?.kind === "corp_start_turn_satellite_choice"
            ? yes.pendingAddTagContinuation.nextRootCardIndex : undefined,
          runAttempts: 4, dieFaces: 6, tagOn: 1,
        },
      });
      const roll = view.translate("details.turnStartTagRollOpened", { source: testCardTitle(25, locale), count: 4, faces: 6, tagOn: 1 });
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = view.render([open!, result], mode);
        expect(panel).not.toContain(question);
        expect(panel).toContain(source);
        expect(panel.split(roll)).toHaveLength(2);
      }
      expect(publicChronicleCardDefinitionIds(result)).toEqual(expect.arrayContaining([id, 25]));
      if (id === 411) expect(view.show(result).cardDefinitionId).toBe(id);
    }
  });
});

function nativeTurnStartRoll(
  protection: number[], grants: number, positive: boolean,
) {
  // A real native run and Reporter payout; vary only fixture physical copy IDs
  // to obtain a controlled actual hit/miss, never precompute or alter a draw.
  const base = endWithReporters(1, false, protection, grants).ended;
  expect(base.runnerTurnFlags?.runAttemptsThisTurn).toBe(1);
  for (let i = 0; i < 32; i++) {
    const start = structuredClone(base);
    if (protection.includes(1054)) start.corp.credits = 2;
    const firstId = addRezzedCorpRootForTest(start, 25, "r1", `roll-first-${i}`);
    const secondId = addRezzedCorpRootForTest(start, 25, "r2", `roll-second-${i}`);
    const opened = apply(start, "runner", a => a.type === "end_turn");
    const used = applyChoice(opened, "corp", "use");
    const decision = used.eventLog.at(-1)!.publicPayload.turnStartTagRollDecision!;
    const result = used.eventLog.at(-1)!.publicPayload.resolvedEffects?.find(effect => effect.turnStartTagRoll);
    const hits = decision.decision === "use" && decision.pending
      ? decision.rolls.filter(value => value === decision.tagOn).length
      : result ? String(result.dieRolls).split(",").map(Number).filter(value => value === decision.tagOn).length : 0;
    if ((hits > 0) === positive) return { start, opened, used, firstId, secondId };
  }
  throw Error("native turn-start roll fixture did not reach requested branch");
}

function checkTurnStartRollCues(state: ReturnType<typeof runWithRig>, event: PublicGameEvent, view: ReturnType<typeof presentation>, side: Side) {
  const count = (event.publicPayload.resolvedEffects ?? []).filter(e => e.turnStartTagRoll && e.kind === "add_tags" && e.amount! > 0).length;
  const input = {
    viewerSide: side, playerView: getPlayerView(state, side), events: [event],
    translate: view.translate, contextByEventId: { [event.eventId]: { cardPresentationsById: view.cardPresentationsById } },
    includeOwnActions: true, includeAutomaticEffectCues: true,
  };
  for (const actionCuesEnabled of [true, false]) {
    const result = deriveEventPresentation(input, { actionCuesEnabled, matchEnded: false });
    const sounds = confirmedEventSounds(event, result.actionSound(event));
    expect(sounds.filter(cue => cue.sound === "gain_tag"), JSON.stringify(event.publicPayload.turnStartTagRollDecision)).toEqual(Array(count).fill({ sound: "gain_tag", soundCount: 1 }));
    expect(result.cues.filter(cue => cue.sound === "gain_tag")).toHaveLength(0);
    if (actionCuesEnabled) {
      const badges = result.cues.filter(cue => cue.presentationKind === "tag_gain");
      expect(badges).toHaveLength(count);
      if (count) {
        const effect = event.publicPayload.resolvedEffects!.find(e => e.turnStartTagRoll && e.kind === "add_tags")!;
        expect(badges[0]).toMatchObject({ actor: "runner", iconBadge: `+${effect.amount}`, cardDefinitionId: effect.sourceDefinitionId });
        expect(badges[0]?.cueId).toContain(`:effect:${event.eventId}:effect:${effect.effectId}`);
        expect(badges[0]?.relatedCard).toBeUndefined();
        expect(cueOwnsAction(badges[0]!)).toBe(false);
      }
    }
  }
  const stale = deriveEventPresentation({ ...input, lastPresentedEventId: event.eventId }, { actionCuesEnabled: true, matchEnded: false });
  expect(stale.cues).toHaveLength(0);
}

it.each([false, true])("shows the native same-definition turn-start roll and distinct next offer (%s hit)", positive => {
  const { start, opened, used, firstId, secondId } = nativeTurnStartRoll([], 0, positive);
  const declined = applyChoice(structuredClone(opened), "corp", "decline");
  const done = applyChoice(used, "corp", "decline");
  expect(opened.randomDrawRecords).toHaveLength(start.randomDrawRecords.length);
  expect(declined.randomDrawRecords).toHaveLength(opened.randomDrawRecords.length);
  expect(used.randomDrawRecords).toHaveLength(opened.randomDrawRecords.length + 1);
  expect(done.randomDrawRecords).toHaveLength(used.randomDrawRecords.length);
  expect(used.runner.tags - opened.runner.tags).toBe(positive ? 1 : 0);
  checkPublicSequence(start, [opened, declined, used, done], ([open, skip, result, last], view, locale, side) => {
    const source = testCardTitle(25, locale), t = view.translate;
    const first = open!.publicPayload.turnStartTagRollOpened!;
    const second = result!.publicPayload.turnStartTagRollOpened!;
    const roll = result!.publicPayload.resolvedEffects!.find(e => e.turnStartTagRoll)!;
    const projected = projectChronicleSequences([open!, result!, last!]);
    expect(projected.diagnostics).toEqual([]);
    const rollGroups = projected.sequences.filter(sequence => sequence.steps.some(step => step.part.receipt.kind === "turnStartTagRoll"));
    expect(rollGroups.map(group => [group.condition, group.steps.map(step => [step.part.originStateVersion, step.part.step, step.part.receipt])])).toEqual([
      ["continuous", [[first.originStateVersion, 0, { kind: "turnStartTagRoll", phase: "opened" }],
        [first.originStateVersion, 1, { kind: "turnStartTagRoll", phase: "result", effectId: roll.effectId }]]],
      ["continuous", [[second.originStateVersion, 0, { kind: "turnStartTagRoll", phase: "opened" }],
        [second.originStateVersion, 1, { kind: "turnStartTagRoll", phase: "declined" }]]],
    ]);
    expect(second).toEqual({ ...first, originStateVersion: result!.stateVersionAfter, sourceOrdinal: first.sourceOrdinal + 1 });
    expect(roll).toMatchObject({ turnStartTagRoll: first, tagsAdded: positive ? 1 : 0 });
    expect(skip!.publicPayload.turnStartTagRollDecision).toEqual({ ...first, decision: "decline" });
    expect(skip!.publicPayload.turnStartTagRollOpened).toEqual(second);
    for (const e of [open!, skip!, result!, last!]) {
      const receipts = [e.publicPayload.chronicleParts, e.publicPayload.turnStartTagRollOpened, e.publicPayload.turnStartTagRollDecision,
        ...((e.publicPayload.resolvedEffects ?? []).map(f => f.turnStartTagRoll))];
      expect(JSON.stringify(receipts)).not.toContain(firstId);
      expect(JSON.stringify(receipts)).not.toContain(secondId);
      expect(JSON.stringify(receipts)).not.toContain("choiceId");
    }
    const prompt = t("details.turnStartTagRollOpened", { source, count: 1, faces: 6, tagOn: 1 });
    const decline = t("details.turnStartTagRollDeclined", { source, count: 1 });
    const title = t("details.turnStartTagRollResult", { source, count: 1, rolls: roll.dieRolls!, tags: roll.tagsAdded! });
    const payout = t("details.endTurnPayout", { source: testCardTitle(374, locale), amount: 2, count: 2 });
    for (const mode of ["simple", "medium", "full"] as const) {
      const openPanel = view.render([open!], mode);
      expect(openPanel.split(prompt)).toHaveLength(2);
      expect(openPanel.split(payout)).toHaveLength(2);
      const skipPanel = view.render([open!, skip!], mode);
      expect(skipPanel.split(decline)).toHaveLength(2);
      expect(skipPanel.split(prompt)).toHaveLength(2);
      const mismatchedDecline = structuredClone(skip!);
      mismatchedDecline.publicPayload.turnStartTagRollDecision!.sourceOrdinal += 8;
      Reflect.deleteProperty(mismatchedDecline.publicPayload, "turnStartTagRollOpened");
      Reflect.deleteProperty(mismatchedDecline.publicPayload, "turnStartTagRollOpenedSourceDefinitionId");
      expect(view.renderMarkup([open!, mismatchedDecline], mode)).toContain('data-chronicle-diagnostic="binding_mismatch"');
      expect(view.render([open!, mismatchedDecline], mode)).toContain(prompt);
      expect(view.render([open!, mismatchedDecline], mode)).not.toContain(decline);
      const resultPanel = view.render([open!, result!], mode);
      expect(resultPanel.split(title), `${mode}: ${resultPanel}`).toHaveLength(2);
      expect(resultPanel.split(prompt)).toHaveLength(2);
      const items = formatChronicleEffectItems(result!, side, view.cardPresentationsById, t, { eventItemSuppressed: true });
      expect(items.findIndex(item => item.title === title)).toBeLessThan(items.findIndex(item => item.title === prompt));
      const finished = view.render([open!, result!, last!], mode);
      expect(finished.split(title)).toHaveLength(2);
      expect(finished.split(decline)).toHaveLength(2);
      expect(finished).not.toContain(prompt);
      const truncated = view.renderMarkup([result!], mode);
      expect(truncated).toContain('data-chronicle-diagnostic="missing_start"');
      expect(view.render([result!], mode)).toContain(title);
      const malformed = structuredClone(result!);
      malformed.publicPayload.turnStartTagRollDecision!.sourceOrdinal += 8;
      expect(view.renderMarkup([open!, malformed], mode)).toMatch(/data-chronicle-diagnostic="(invalid_receipt|binding_mismatch)"/);
      expect(view.render([open!, malformed], mode)).toContain(prompt);
      const duplicate = view.render([open!, result!, structuredClone(result!), last!], mode);
      expect(duplicate.split(title)).toHaveLength(2);
    }
    if (side !== "observer") {
      for (const [state, event] of [[opened, open!], [declined, skip!], [used, result!], [done, last!]] as const)
        checkTurnStartRollCues(state, event, view, side);
      for (const corrupt of ["amount", "id", "source"] as const) {
        const invalid = structuredClone(result!);
        const effect = invalid.publicPayload.resolvedEffects!.find(e => e.turnStartTagRoll)!;
        if (corrupt === "amount") effect.amount = effect.tagsAdded = 2;
        if (corrupt === "id") Object.assign(effect, { effectId: null });
        if (corrupt === "source") Object.assign(effect.turnStartTagRoll!, { sourceDefinitionId: 999999 });
        const input = { viewerSide: side, playerView: getPlayerView(used, side), events: [invalid],
          translate: t, contextByEventId: { [invalid.eventId]: { cardPresentationsById: view.cardPresentationsById } },
          includeOwnActions: true, includeAutomaticEffectCues: true };
        for (const actionCuesEnabled of [true, false]) {
          const presentation = deriveEventPresentation(input, { actionCuesEnabled, matchEnded: false });
          expect(presentation.cues.some(cue => cue.presentationKind === "tag_gain")).toBe(false);
          expect(confirmedEventSounds(invalid, presentation.actionSound(invalid)).some(cue => cue.sound === "gain_tag")).toBe(false);
        }
      }
      const tip = { eventId: result!.eventId, historyRevision: result!.historyRevision ?? 0 };
      expect(actionCueWindow([open!, result!], tip).newEvents).toEqual([]);
      expect(actionCueWindow([open!], tip).newEvents).toEqual([]);
    }
  });
});

it("diagnoses missing required turn-start roll opener inside the complete native history", () => {
  const { start, opened, used } = nativeTurnStartRoll([373], 0, true);
  const pass = applyChoice(used, "runner", "pass");
  const history = getPlayerView(pass, "corp").publicEvents;
  expect(history[0]?.type).toBe("game_created");
  expect(history.length).toBeLessThan(80);
  expect(history.slice(1).every((e, i) => e.eventId === history[i]!.eventId + 1 &&
    e.stateVersionBefore === history[i]!.stateVersionAfter)).toBe(true);
  const replay = replayEvents(start, pass.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  const damaged = structuredClone(history);
  const opener = damaged.find(e => e.eventId === opened.eventLog.at(-1)!.eventId)!;
  delete opener.publicPayload.turnStartTagRollOpened;
  delete opener.publicPayload.turnStartTagRollOpenedSourceDefinitionId;
  const ui = presentation(listPublicCardViews(), "de", "corp");
  const title = ui.translate("details.turnStartTagRollResult", {
    source: testCardTitle(25, "de"), count: 1, rolls: "1", tags: 1,
  });
  const result = ui.render(damaged, "full");
  expect(result).toContain(title);
  const markup = ui.renderMarkup(damaged, "full");
  expect(markup).toContain('data-chronicle-diagnostic="invalid_receipt"');
  expect(markup).not.toContain('data-chronicle-diagnostic="missing_start"');
  const missingPart = structuredClone(damaged);
  const event = missingPart.find(e => e.eventId === opener.eventId)!;
  event.publicPayload.chronicleParts = event.publicPayload.chronicleParts!.filter(part =>
    part.receipt.kind !== "turnStartTagRoll" || part.receipt.phase !== "opened");
  if (!event.publicPayload.chronicleParts.length) delete event.publicPayload.chronicleParts;
  const missingMarkup = ui.renderMarkup(missingPart, "full");
  expect(missingMarkup).toContain('data-chronicle-diagnostic="binding_mismatch"');
  expect(missingMarkup).not.toContain('data-chronicle-diagnostic="missing_start"');
  expect(ui.render(missingPart, "full")).toContain(title);
});

it("does not suppress the native turn-start roll question or pending series when a terminal is contradicted", () => {
  const { start, opened, used } = nativeTurnStartRoll([373], 0, true);
  const pass = applyChoice(used, "runner", "pass");
  const replay = replayEvents(start, pass.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  const events = [opened, used, pass].map(s => getPlayerView(s, "corp").publicEvents.at(-1)!);
  const [offer, answer, terminal] = events;
  const repeated = structuredClone(terminal!);
  repeated.eventId += 1;
  repeated.stateVersionBefore = terminal!.stateVersionAfter;
  repeated.stateVersionAfter = repeated.stateVersionBefore + 1;
  // Controlled contradictory new journal identity: duplicate the first
  // result only, not the independent next source offer.
  delete repeated.publicPayload.turnStartTagRollOpened;
  delete repeated.publicPayload.turnStartTagRollOpenedSourceDefinitionId;
  repeated.publicPayload.resolvedEffects = repeated.publicPayload.resolvedEffects!.filter(e => e.turnStartTagRoll);
  repeated.publicPayload.chronicleParts = repeated.publicPayload.chronicleParts!.filter(p =>
    p.receipt.kind === "turnStartTagRoll" && p.receipt.phase === "result");
  const ui = presentation(listPublicCardViews(), "de", "corp");
  const source = testCardTitle(25, "de");
  const prompt = ui.translate("details.turnStartTagRollOpened", { source, count: 1, faces: 6, tagOn: 1 });
  const pending = ui.translate("details.turnStartTagRollPending", { source, count: 1, rolls: "1", hits: 1 });
  const markup = ui.renderMarkup([offer!, answer!, terminal!, repeated], "full");
  expect(markup).toMatch(/data-chronicle-diagnostic="(binding_mismatch|unexpected_part)"/);
  for (const event of [terminal!, repeated])
    expect(markup.includes(`data-read-key="${event.eventId}:tag-gain"`)).toBe(false);
  const rendered = ui.render([offer!, answer!, terminal!, repeated], "full");
  expect(rendered.split(prompt)).toHaveLength(3); // original plus independent second offer
  expect(rendered).toContain(pending);
  const t = ui.translate;
  const title = t("details.turnStartTagRollResult", { source, count: 1, rolls: "1", tags: 1 });
  expect(rendered).not.toContain(title);
  const delivery = [offer!, answer!, terminal!, repeated];
  const projected = projectChronicleSequences(delivery);
  const originalOrigin = offer!.publicPayload.turnStartTagRollOpened!.originStateVersion;
  expect(projected.sequences.some(group => group.steps.some(step => step.part.originStateVersion === originalOrigin))).toBe(false);
  expect(projected.rejectedGroups.flatMap(group => group.steps).filter(step =>
    step.part.originStateVersion === originalOrigin && step.part.receipt.kind === "turnStartTagRoll" && step.part.receipt.phase === "result"
  ).map(step => step.event.eventId)).toEqual([terminal!.eventId, repeated.eventId]);
  const input = {
    viewerSide: "corp" as const, playerView: getPlayerView(pass, "corp"), events: delivery,
    translate: t, contextByEventId: Object.fromEntries(delivery.map(e => [e.eventId, { cardPresentationsById: ui.cardPresentationsById }])),
    includeOwnActions: true, includeAutomaticEffectCues: true,
  };
  for (const actionCuesEnabled of [true, false]) {
    const presentation = deriveEventPresentation(input, { actionCuesEnabled, matchEnded: false });
    expect(presentation.cues.some(cue => cue.presentationKind === "tag_gain")).toBe(false);
    for (const event of [terminal!, repeated])
      expect(confirmedEventSounds(event, presentation.actionSound(event)).some(cue => cue.sound === "gain_tag")).toBe(false);
  }
});

it("rejects a native turn-start result contradicted by a decline of the same original offer", () => {
  const { start, opened, used } = nativeTurnStartRoll([373], 0, true);
  const pass = applyChoice(used, "runner", "pass");
  const declined = applyChoice(structuredClone(opened), "corp", "decline");
  expect(pass.runner.tags - opened.runner.tags).toBe(1);
  expect(declined.runner.tags).toBe(opened.runner.tags);
  expect(declined.randomDrawRecords).toEqual(opened.randomDrawRecords);
  for (const state of [pass, declined]) {
    const replay = replayEvents(start, state.eventLog.slice(start.eventLog.length));
    expect(replay.ok).toBe(true);
  }
  const last = (state: typeof opened) => getPlayerView(state, "corp").publicEvents.at(-1)!;
  const offer = last(opened), answer = last(used), terminal = last(pass);
  const originalOrigin = offer.publicPayload.turnStartTagRollOpened!.originStateVersion;
  const actualDecline = last(declined);
  expect(actualDecline.publicPayload.turnStartTagRollDecision).toMatchObject({ originStateVersion: originalOrigin, decision: "decline" });
  expect(actualDecline.publicPayload.turnStartTagRollOpened).toBeDefined();
  expect(actualDecline.publicPayload.turnStartTagRollOpened!.originStateVersion).not.toBe(originalOrigin);
  // Controlled contradictory journal only: actual decline from the same native
  // opener, new contiguous event identity, without its independent next opener.
  const contradiction = structuredClone(actualDecline);
  contradiction.eventId = terminal.eventId + 1;
  contradiction.stateVersionBefore = terminal.stateVersionAfter;
  contradiction.stateVersionAfter = contradiction.stateVersionBefore + 1;
  const nextOrigin = contradiction.publicPayload.turnStartTagRollOpened!.originStateVersion;
  delete contradiction.publicPayload.turnStartTagRollOpened;
  delete contradiction.publicPayload.turnStartTagRollOpenedSourceDefinitionId;
  contradiction.publicPayload.chronicleParts = contradiction.publicPayload.chronicleParts!.filter(part =>
    !(part.originStateVersion === nextOrigin && part.receipt.kind === "turnStartTagRoll" && part.receipt.phase === "opened"));
  const delivery = [offer, answer, terminal, contradiction];
  const projected = projectChronicleSequences(delivery);
  expect(projected.diagnostics).toContainEqual({ eventId: contradiction.eventId, historyRevision: contradiction.historyRevision ?? 0, code: "unexpected_part" });
  expect(projected.sequences.some(group => group.steps.some(step => step.part.originStateVersion === originalOrigin))).toBe(false);
  const ui = presentation(listPublicCardViews(), "de", "corp");
  const t = ui.translate, source = testCardTitle(25, "de");
  const prompt = t("details.turnStartTagRollOpened", { source, count: 1, faces: 6, tagOn: 1 });
  const pending = t("details.turnStartTagRollPending", { source, count: 1, rolls: "1", hits: 1 });
  const result = t("details.turnStartTagRollResult", { source, count: 1, rolls: "1", tags: 1 });
  const decline = t("details.turnStartTagRollDeclined", { source, count: 1 });
  expect(ui.render([offer, answer, terminal], "full")).toContain(result);
  expect(ui.render([offer, actualDecline], "full")).toContain(decline);
  for (const mode of ["simple", "medium", "full"] as const) {
    const markup = ui.renderMarkup(delivery, mode);
    const rendered = ui.render(delivery, mode);
    expect(rendered.split(prompt)).toHaveLength(3);
    expect(rendered).toContain(pending);
    expect(markup).toContain('data-chronicle-diagnostic="unexpected_part"');
    expect(rendered).not.toContain(result);
    expect(rendered).not.toContain(decline);
    expect(markup).not.toContain(`data-read-key="${terminal.eventId}:tag-gain"`);
  }
  const input = {
    viewerSide: "corp" as const, playerView: getPlayerView(pass, "corp"), events: delivery,
    translate: t, contextByEventId: Object.fromEntries(delivery.map(e => [e.eventId, { cardPresentationsById: ui.cardPresentationsById }])),
    includeOwnActions: true, includeAutomaticEffectCues: true,
  };
  for (const actionCuesEnabled of [true, false]) {
    const presentation = deriveEventPresentation(input, { actionCuesEnabled, matchEnded: false });
    expect(presentation.cues.some(cue => cue.presentationKind === "tag_gain")).toBe(false);
    for (const event of [terminal, contradiction])
      expect(confirmedEventSounds(event, presentation.actionSound(event)).some(cue => cue.sound === "gain_tag")).toBe(false);
  }
});

it.each([false, true])("keeps the received turn-start roll and independent native Emergency Mandate damage from confirming tags twice (tag prevention %s)", withTagPrevention => {
  let start = emergencyMandate(1, true, true);
  addRezzedCorpRootForTest(start, 25, "r1", "satellite-damage");
  if (withTagPrevention) {
    const source = moveRunnerCardCopyToGrip(start, 373);
    start = mandateApply(start, mandateOffer(start, a => a.type === "install_card" && a.source === source));
  }
  // Same controlled history count as the native Engine regression, no run replay.
  start.runnerTurnFlags = { ...start.runnerTurnFlags!, runAttemptsThisTurn: 16 };
  let opened = mandateApply(start, mandateOffer(start, a => a.type === "end_turn" && a.side === "runner"));
  if (opened.pendingChoice?.source === "discard_phase") {
    const discard = opened.pendingChoice;
    opened = mandateApply(opened, mandateOffer(opened, a => a.type === "resolve_choice"), {
      choiceId: discard.choiceId, selectedOptionIds: discard.options.slice(0, discard.minSelections).map(option => option.id),
    });
  }
  expect(opened.pendingChoice?.source).toBe("corp.start_turn_tag_roll");
  const rolled = mandateChoice(opened, "use");
  if (withTagPrevention) {
    expect(rolled.eventModificationWindow?.eventType).toBe("add_tag");
    expect(rolled.runner.tags).toBe(opened.runner.tags);
  }
  const used = withTagPrevention ? mandateChoice(rolled, "pass") : rolled;
  const tags = used.runner.tags - opened.runner.tags;
  expect(tags).toBeGreaterThan(0);
  expect(used.eventModificationWindow?.eventType).toBe("damage");
  let done = used;
  for (let i = 0; i < 4 && done.eventModificationWindow?.eventType === "damage"; i++) done = mandateChoice(done, "pass");
  expect(done.eventModificationWindow).toBeUndefined();
  expect(done.runner.tags).toBe(used.runner.tags);
  expect(done.runner.grip.length).toBe(used.runner.grip.length - 2);
  expect(replayEvents(start, done.eventLog.slice(start.eventLog.length)).ok).toBe(true);
  for (const side of ["corp", "runner", "observer"] as const) {
    const history = side === "observer" ? done.eventLog.map(event => spectatorEvent(projectEngineEventToPublicEvent(event))) : getPlayerView(done, side).publicEvents;
    const offer = history.find(event => event.eventId === opened.eventLog.at(-1)!.eventId)!;
    const roll = history.find(event => event.eventId === rolled.eventLog.at(-1)!.eventId)!;
    const pending = history.find(event => event.eventId === used.eventLog.at(-1)!.eventId)!;
    const terminal = history.find(event => event.publicPayload.resolvedEffects?.some(effect => effect.turnStartTagRoll))!;
    expect(roll.publicPayload.turnStartTagRollDecision).toMatchObject({ decision: "use", pending: true });
    if (withTagPrevention) {
      expect(roll.publicPayload.turnStartTagRollReceived).toBeUndefined();
      expect(pending.publicPayload.turnStartTagRollDecision).toBeUndefined();
    }
    expect(pending.publicPayload.turnStartTagRollReceived).toMatchObject({ ...offer.publicPayload.turnStartTagRollOpened!, receivedTags: tags });
    expect(pending.publicPayload.resolvedEffects).toContainEqual(expect.objectContaining({ kind: "damage_pending", sourceDefinitionId: 724 }));
    const actual = terminal.publicPayload.resolvedEffects!.find(effect => effect.turnStartTagRoll)!;
    expect(actual.tagsAdded).toBe(tags);
    const delivery = history.filter(event => event.eventId >= offer.eventId && event.eventId <= terminal.eventId);
    // Native public facts above; controlled accepted Undo replacement suffixes,
    // not an actual UI Undo or a second game. Keep IDs/versions and payloads.
    const revisedHistory = history.filter(event => event.eventId <= terminal.eventId).map(event => ({
      ...event, historyRevision: event.eventId >= terminal.eventId ? 2 : withTagPrevention && event.eventId >= pending.eventId ? 1 : 0,
    }));
    const revisedWindow = revisedHistory.filter(event => event.eventId >= offer.eventId);
    const accepted = chronicleDeliveries(revisedWindow, revisedHistory);
    if (accepted.diagnostic) throw Error(`Unexpected delivery rejection: ${accepted.diagnostic.code}`);
    const revised = accepted.events;
    expect(revised.map(event => [event.eventId, event.stateVersionBefore, event.stateVersionAfter, event.publicPayload]))
      .toEqual(delivery.map(event => [event.eventId, event.stateVersionBefore, event.stateVersionAfter, event.publicPayload]));
    expect(projectChronicleSequences(revised).sequences.some(group => group.condition === "continuous" &&
      group.steps[0]?.event.eventId === offer.eventId && group.steps.at(-1)?.event.eventId === terminal.eventId)).toBe(true);
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(listPublicCardViews(), locale, side);
      const values = { source: testCardTitle(25, locale), count: 16, rolls: actual.dieRolls!.split(",").join(", "), tags };
      const title = ui.translate("details.turnStartTagRollResult", values);
      const receivedTitle = ui.translate("details.turnStartTagRollReceived", values);
      for (const mode of ["simple", "medium", "full"] as const) {
        if (withTagPrevention) {
          expect.soft(ui.render([pending], mode), "isolated later receipt has no corroborating roll binding").not.toContain(receivedTitle);
          expect.soft(ui.renderMarkup([pending], mode)).toContain(`data-read-key="${pending.eventId}:tag-gain"`);
        } else expect(ui.render([pending], mode)).toContain(receivedTitle);
        expect(ui.render(delivery.filter(event => event.eventId <= pending.eventId), mode)).toContain(receivedTitle);
        const clipped = delivery.filter(event => event.eventId >= roll.eventId);
        expect(ui.render(clipped, mode)).toContain(title);
        expect.soft(ui.render(clipped, mode), "visible pending and terminal are contiguous despite clipped opener").not.toContain(receivedTitle);
        expect(ui.render(delivery, mode).split(title)).toHaveLength(2);
        expect(ui.render(delivery, mode)).not.toContain(receivedTitle);
        const markup = ui.renderMarkup(delivery, mode);
        expect.soft(markup, `generic tag row at received pending event ${pending.eventId}`).not.toContain(`data-read-key="${pending.eventId}:tag-gain"`);
        expect(markup).toContain(`data-read-key="${pending.eventId}:effect:${pending.publicPayload.resolvedEffects!.find(effect => effect.kind === "damage_pending")!.effectId}"`);
        const revisedMarkup = ui.renderMarkup(revised, mode);
        const revisedText = ui.render(revised, mode);
        expect.soft(revisedText.split(title), `mixed revisions ${side}/${locale}/${mode}: terminal once`).toHaveLength(2);
        expect.soft(revisedText, `mixed revisions ${side}/${locale}/${mode}: settled received progress`).not.toContain(receivedTitle);
        expect.soft(revisedMarkup, `mixed revisions ${side}/${locale}/${mode}: no duplicate generic tag`).not.toContain(`data-read-key="${pending.eventId}:tag-gain"`);
        expect.soft(revisedMarkup, `mixed revisions ${side}/${locale}/${mode}: independent damage`).toContain(`data-read-key="${pending.eventId}:effect:${pending.publicPayload.resolvedEffects!.find(effect => effect.kind === "damage_pending")!.effectId}"`);
      }
      const malformed = structuredClone(pending);
      malformed.publicPayload.turnStartTagRollReceived!.receivedTags += 1;
      expect(ui.renderMarkup([malformed], "full")).toContain('data-chronicle-diagnostic="invalid_receipt"');
      expect(ui.render([malformed], "full")).not.toContain(receivedTitle);
      expect(ui.renderMarkup([malformed], "full")).toContain(`data-read-key="${pending.eventId}:tag-gain"`);
      if (locale === "de") {
        const foreign = structuredClone(pending);
        foreign.publicPayload.turnStartTagRollReceived!.sourceDefinitionId = 724;
        const bad = delivery.map(event => event.eventId === pending.eventId ? foreign : event);
        const markup = ui.renderMarkup(bad, "full");
        expect.soft(markup, "foreign marker diagnostic with original binding visible").toContain('data-chronicle-diagnostic="invalid_receipt"');
        expect.soft(markup, "foreign marker cannot hide actual flat tag receipt").toContain(`data-read-key="${pending.eventId}:tag-gain"`);
        expect.soft(ui.render(bad, "full")).not.toContain(ui.translate("details.turnStartTagRollReceived", { ...values, source: testCardTitle(724, locale) }));
        if (withTagPrevention && side === "corp") {
          // Controlled contradictory delivery, not a second actual tag receipt:
          // the actual later marker is claimed again after its native terminal.
          const repeated = structuredClone(pending);
          repeated.eventId = terminal.eventId + 1;
          repeated.stateVersionBefore = terminal.stateVersionAfter;
          repeated.stateVersionAfter = repeated.stateVersionBefore + 1;
          const contradictory = [...delivery, repeated];
          const duplicateMarkup = ui.renderMarkup(contradictory, "full");
          expect.soft(duplicateMarkup, "receipt appended after its terminal is contradictory").toContain('data-chronicle-diagnostic="invalid_receipt"');
          expect.soft(duplicateMarkup, "ambiguous later receipt cannot own original flat facts").toContain(`data-read-key="${pending.eventId}:tag-gain"`);
          expect.soft(duplicateMarkup, "appended marker cannot own later flat facts").toContain(`data-read-key="${repeated.eventId}:tag-gain"`);
          expect.soft(ui.render(contradictory, "full")).not.toContain(receivedTitle);
          const missing = structuredClone(roll);
          delete missing.publicPayload.turnStartTagRollDecision;
          missing.publicPayload.chronicleParts = missing.publicPayload.chronicleParts!.filter(part => part.receipt.kind !== "turnStartTagRoll");
          if (!missing.publicPayload.chronicleParts.length) delete missing.publicPayload.chronicleParts;
          const missingPending = delivery.filter(event => event.eventId <= pending.eventId).map(event => event.eventId === roll.eventId ? missing : event);
          expect(ui.renderMarkup(missingPending, "full")).toContain('data-chronicle-diagnostic="invalid_receipt"');
          expect(ui.renderMarkup(missingPending, "full")).toContain(`data-read-key="${pending.eventId}:tag-gain"`);
          expect(ui.render(missingPending, "full")).not.toContain(receivedTitle);
        }
      }
    }
    if (side === "observer") continue;
    const ui = presentation(listPublicCardViews(), "de", side);
    const input = { viewerSide: side, playerView: getPlayerView(done, side), events: delivery,
      translate: ui.translate, contextByEventId: Object.fromEntries(delivery.map(e => [e.eventId, { cardPresentationsById: ui.cardPresentationsById }])),
      includeOwnActions: true, includeAutomaticEffectCues: true };
    for (const actionCuesEnabled of [true, false]) for (const includeAutomaticEffectCues of [true, false]) {
      const cueInput = { ...input, includeAutomaticEffectCues };
      const presentation = deriveEventPresentation(cueInput, { actionCuesEnabled, matchEnded: false });
      const tagCues = presentation.cues.filter(cue => cue.presentationKind === "tag_gain");
      expect.soft(tagCues.map(cue => cue.eventId), `${side} tag badges, enabled=${actionCuesEnabled}`).toEqual(actionCuesEnabled ? [terminal.eventId] : []);
      const taggedEvents = delivery.flatMap(event => confirmedEventSounds(event, presentation.actionSound(event))
        .filter(sound => sound.sound === "gain_tag").map(() => event.eventId));
      expect.soft(taggedEvents, `${side} tag sounds, enabled=${actionCuesEnabled}`).toEqual([terminal.eventId]);
      // Feed the actual cue delivery window a replaced native old tip, then
      // use only its accepted events/new suffix for direct confirmations.
      const replacement = actionCueWindow(revised, { eventId: terminal.eventId, historyRevision: 0 });
      if (replacement.diagnostic) throw Error(replacement.diagnostic.code);
      expect(replacement.replaced).toBe(true);
      expect(replacement.newEvents.map(event => event.eventId)).toEqual(
        revised.filter(event => event.historyRevision! > 0).map(event => event.eventId));
      const revisedPresentation = deriveEventPresentation({ ...cueInput, events: replacement.events, lastPresentedEventId: replacement.lastPresentedEventId }, { actionCuesEnabled, matchEnded: false });
      expect.soft(revisedPresentation.cues.filter(cue => cue.presentationKind === "tag_gain").map(cue => cue.eventId), `mixed revisions ${side} badges, enabled=${actionCuesEnabled}`).toEqual(actionCuesEnabled ? [terminal.eventId] : []);
      const revisedTagged = replacement.newEvents.flatMap(event => confirmedEventSounds(event, revisedPresentation.actionSound(event))
        .filter(sound => sound.sound === "gain_tag").map(() => event.eventId));
      expect.soft(revisedTagged, `mixed revisions ${side} sounds, enabled=${actionCuesEnabled}`).toEqual([terminal.eventId]);
      expect(actionCueWindow(revised, replacement.latest).newEvents).toEqual([]);
      const foreign = structuredClone(pending);
      foreign.publicPayload.turnStartTagRollReceived!.sourceDefinitionId = 724;
      const badDelivery = delivery.map(event => event.eventId === pending.eventId ? foreign : event);
      const bad = deriveEventPresentation({ ...cueInput, events: badDelivery }, { actionCuesEnabled, matchEnded: false });
      expect(confirmedEventSounds(foreign, bad.actionSound(foreign)).some(sound => sound.sound === "gain_tag")).toBe(true);
      if (actionCuesEnabled) expect(bad.cues.some(cue => cue.eventId === pending.eventId && cue.presentationKind === "tag_gain")).toBe(true);
    }
  }
});

it("keeps the actual turn-start roll when the Runner prevents the tag or passes", () => {
  const { start, opened, used } = nativeTurnStartRoll([373], 0, true);
  expect(used.pendingChoice?.side).toBe("runner");
  const pass = applyChoice(JSON.parse(JSON.stringify(used)), "runner", "pass");
  const avoidOption = used.pendingChoice!.options.find(o => o.id !== "pass")!.id;
  const avoid = applyChoice(JSON.parse(JSON.stringify(used)), "runner", avoidOption);
  expect(pass.runner.tags - opened.runner.tags).toBe(1);
  expect(avoid.runner.tags - opened.runner.tags).toBe(0);
  expect(pass.randomDrawRecords).toEqual(used.randomDrawRecords);
  expect(avoid.randomDrawRecords).toEqual(used.randomDrawRecords);
  checkPublicSequence(start, [opened, used, pass, avoid], ([open, pending, passEvent, avoidEvent], view, locale, side) => {
    const source = testCardTitle(25, locale), t = view.translate;
    const answer = pending!.publicPayload.turnStartTagRollDecision!;
    expect(answer).toMatchObject({ decision: "use", pending: true, rolls: [1] });
    expect(pending!.publicPayload.resolvedEffects?.some(e => e.turnStartTagRoll)).not.toBe(true);
    const prompt = t("details.turnStartTagRollOpened", { source, count: 1, faces: 6, tagOn: 1 });
    const pendingTitle = t("details.turnStartTagRollPending", { source, count: 1, rolls: "1", hits: 1 });
    for (const mode of ["simple", "medium", "full"] as const) {
      const interim = view.render([open!, pending!], mode);
      expect(interim).not.toContain(prompt);
      expect(interim.split(pendingTitle)).toHaveLength(2);
      for (const event of [passEvent!, avoidEvent!]) {
        const actual = event.publicPayload.resolvedEffects!.find(e => e.turnStartTagRoll)!;
        const final = t("details.turnStartTagRollResult", { source, count: 1, rolls: "1", tags: actual.tagsAdded! });
        const complete = view.render([open!, pending!, event], mode);
        expect(complete).not.toContain(pendingTitle);
        expect(complete.split(final), `${mode}: ${complete}`).toHaveLength(2);
        // Missing middle action cannot settle the earlier question.
        const gap = view.renderMarkup([open!, event], mode);
        expect(gap).toContain('data-chronicle-diagnostic="step_gap"');
        const mismatch = structuredClone(event);
        mismatch.publicPayload.resolvedEffects!.find(e => e.turnStartTagRoll)!.turnStartTagRoll!.sourceOrdinal += 8;
        expect(view.renderMarkup([open!, pending!, mismatch], mode)).toMatch(/data-chronicle-diagnostic="binding_mismatch"/);
        const invalid = structuredClone(event);
        const effect = invalid.publicPayload.resolvedEffects!.find(e => e.turnStartTagRoll)!;
        effect.amount = effect.tagsAdded = 2;
        const markup = view.renderMarkup([open!, pending!, invalid], mode);
        expect(markup).toContain('data-chronicle-diagnostic="invalid_receipt"');
        expect(accessibleCreditText(markup)).not.toContain(t("details.turnStartTagRollResult", { source, count: 1, rolls: "1", tags: 2 }));
      }
    }
    if (side !== "observer") for (const [state, event] of [[opened, open!], [used, pending!], [pass, passEvent!], [avoid, avoidEvent!]] as const)
      checkTurnStartRollCues(state, event, view, side);
  });
});

it("keeps the actual turn-start roll through automatic and one-use protection", () => {
  // Automatic shield (1054) and an actual granted one-shot (328) remain
  // independent receipts. Only paid-through tag consumes the grant.
  const shield = nativeTurnStartRoll([1054], 1, true);
  const declined = applyChoice(JSON.parse(JSON.stringify(shield.used)), "corp", "buy_through_0");
  const paid = applyChoice(JSON.parse(JSON.stringify(shield.used)), "corp", "buy_through_1");
  expect(shield.used.runnerTagAvoidance?.grants).toHaveLength(1);
  expect(declined.runnerTagAvoidance?.grants).toHaveLength(1);
  expect(paid.runnerTagAvoidance?.grants).toHaveLength(0);
  expect(declined.corp.credits - shield.used.corp.credits).toBe(0);
  expect(paid.corp.credits - shield.used.corp.credits).toBe(-1);
  expect(paid.randomDrawRecords).toEqual(shield.used.randomDrawRecords);
  expect(declined.randomDrawRecords).toEqual(shield.used.randomDrawRecords);
  checkPublicSequence(shield.start, [shield.opened, shield.used, declined, paid], ([open, pending, skip, through], view, locale, side) => {
    const t = view.translate, source = testCardTitle(25, locale);
    const final = t("details.turnStartTagRollResult", { source, count: 1, rolls: "1", tags: 0 });
    const consumed = t("details.tagAvoidanceConsumed", { source: testCardTitle(328, locale), remaining: 0 });
    for (const mode of ["simple", "medium", "full"] as const) {
      const skipped = view.render([open!, pending!, skip!], mode);
      expect(skipped.split(final)).toHaveLength(2);
      expect(skipped).not.toContain(consumed);
      const paidPanel = view.render([open!, pending!, through!], mode);
      expect(paidPanel.split(final)).toHaveLength(2);
      expect(paidPanel.split(consumed)).toHaveLength(2);
    }
    if (side !== "observer") for (const [state, event] of [[shield.opened, open!], [shield.used, pending!], [declined, skip!], [paid, through!]] as const)
      checkTurnStartRollCues(state, event, view, side);
  });
});

function runnerDrawPosition(city: "off" | "active" | "hidden", crash: boolean, source?: number, left?: number, shield = false) {
  let state = toRunnerTurn(createGameAfterSetup({
    seed: "chronicle-09a6",
    runnerDeck: { ...ONR_V1_RUNNER_DECK, cards: [...ONR_V1_RUNNER_DECK.cards, { id: 369, quantity: 1 }, ...(shield ? [{ id: 373, quantity: 1 }] : [])] },
    corpDeck: ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
    agendaPointsToWin: 7,
  }));
  state.runner.credits = 12;
  if (shield) {
    const card = moveRunnerCardToGrip(state, 373);
    state = apply(state, "runner", a => a.type === "install_card" && a.source === card);
  }
  if (crash) {
    const card = moveRunnerCardToGrip(state, 369);
    state = apply(state, "runner", a => a.type === "install_card" && a.source === card);
  }
  if (city !== "off") {
    const card = putCorpRootInRemote(state, 525);
    state.corp.credits = 5;
    if (city === "active") Object.assign(state.cardInstances[card]!, { faceup: true, rezzed: true });
  }
  const card = source && moveRunnerCardToGrip(state, source);
  if (left !== undefined) for (const id of state.runner.stack.splice(left)) {
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, { faceup: true, zone: { side: "runner", zone: "heap" } });
  }
  const draw = apply(state, "runner", a => card ? a.type === "play_event" && a.source === card : a.type === "draw_card");
  return { state, draw };
}

it.each([
  ["pay_credit", false], ["take_tag", false], ["pay_credit", true], ["take_tag", true],
] as const)("uses the shared tax receipt after %s with Crash %s", (option, crash) => {
  const { draw } = runnerDrawPosition("active", crash);
  const answer = applyChoice(draw, "runner", option);
  expect(answer.runner.credits).toBe(draw.runner.credits - Number(option === "pay_credit"));
  expect(answer.runner.tags).toBe(draw.runner.tags + Number(option === "take_tag"));
  checkPublicSequence(draw, [answer], ([event], view, locale, side) => {
    const source = testCardTitle(525, locale);
    const subject = view.translate(side === "runner" ? "actor.you" : "actor.runner");
    const tax = view.translate("details.drawTaxChoice", {
      source, subject, credits: Number(option === "pay_credit"), tags: Number(option === "take_tag"),
    });
    const item = view.show(event!);
    expect(item.title).toBe(tax);
    expect(shouldSuppressChronicleEventItem(event!, undefined, item.hasProjectedOutcome)).toBe(false);
    if (locale === "de")
      expect(formatChronicleEvent(event!, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(item);
    for (const mode of ["simple", "medium", "full"] as const) {
      const panel = view.render([event!], mode);
      expect(panel.split(tax), panel).toHaveLength(2);
      if (locale !== "en") expect(panel).not.toContain("City Surveillance");
    }
    if (side !== "observer") expect(drawSounds(answer, side, view)).toEqual(crash ? [[1], [1]] : [[], []]);
  });
});

it("keeps the tax cause and the chosen prevention separate in every viewer", () => {
  const { draw } = runnerDrawPosition("active", false, undefined, undefined, true);
  const open = applyChoice(draw, "runner", "take_tag");
  const pass = applyChoice(open, "runner", "pass");
  const use = applyChoice(open, "runner", open.pendingChoice!.options.find(o => o.id !== "pass")!.id);
  expect(pass.runner.tags).toBe(draw.runner.tags + 1);
  expect(use.runner.tags).toBe(draw.runner.tags);
  expect(draw.runner.rig.resources).toHaveLength(1);
  expect(pass.runner.rig.resources).toContain(draw.runner.rig.resources[0]);
  expect(use.runner.rig.resources).not.toContain(draw.runner.rig.resources[0]);
  expect(use.runner.heap).toContain(draw.runner.rig.resources[0]);
  for (const end of [pass, use]) checkPublicSequence(draw, [open, end], (events, view, locale, side) => {
    if (locale === "de") for (const e of events) {
      expect(formatChronicleEvent(e, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(view.show(e));
    }
    const source = testCardTitle(525, locale), protection = testCardTitle(373, locale);
    const question = view.translate("details.tagPreventionOpened", { source, amount: 1 });
    for (const mode of ["simple", "medium", "full"] as const) {
      const text = view.render([events[0]!], mode);
      expect(text.split(question)).toHaveLength(2);
      expect(text).not.toContain(protection);
      const resolved = view.render([events[1]!], mode);
      if (end === use) {
        expect(resolved).toContain(protection);
        expect(resolved).toContain(source);
      }
    }
    if (side !== "observer") expect(drawSounds(end, side, view)).toEqual([[], []]);
  });
});

it.each([
  ["off", "trash", undefined], ["off", "top", undefined],
  ["active", "trash", 307], ["active", "top", 307],
  ["hidden", "trash", undefined], ["hidden", "top", undefined],
] as const)("shows the confirmed Crash Everett %s/%s decision from source %s", (city, choice, source) => {
  const { state, draw } = runnerDrawPosition(city, true, source);
  const steps = payDrawTaxes(draw), open = steps.at(-1)!;
  const chosen = open.pendingChoice!.options.find(o => o.id.startsWith(choice + "_"))!;
  const result = applyChoice(open, "runner", chosen.id);
  const id = String(chosen.value).split(":")[0]!;
  expect(choice === "trash" ? result.runner.heap : result.runner.stack).toContain(id);
  expect(result.runner.grip).not.toContain(id);
  expect(result.pendingChoice).toBeUndefined();
  checkPublicSequence(state, [...steps, result], (events, view, locale, side) => {
    const event = events.at(-1)!;
    expect(event.publicPayload).toMatchObject({ drawReplacementSourceDefinitionId: 369, crashEverettDisposition: choice });
    expect(JSON.stringify(event)).not.toContain(id);
    if (choice === "trash") {
      const target = result.cardInstances[id]!.definitionId;
      const effectId = event.publicPayload.drawReplacementTrashEffectId;
      expect(event.publicPayload.resolvedEffects?.find(e => e.effectId === effectId)).toMatchObject({
        kind: "trash_card", side: "runner", visibility: "public", sourceDefinitionId: 369, cardDefinitionId: target,
      });
      expect(publicChronicleCardDefinitionIds(event)).toContain(target);
      expect(result.cardInstances[id]).toMatchObject({ faceup: true, rezzed: false });
    } else {
      expect(event.publicPayload).not.toHaveProperty("drawReplacementTrashEffectId");
    }
    const t = view.translate, replacement = testCardTitle(369, locale);
    const text = choice === "trash"
      ? t(result.cardInstances[id]!.definitionId === 369 ? "event.cardTrashed" : "effect.namedCardTrashedBySource", {
          subject: t(side === "runner" ? "actor.you" : "actor.runner"),
          source: replacement, card: testCardTitle(result.cardInstances[id]!.definitionId, locale),
        })
      : t("details.drawReplacementReturned", { source: replacement });
    const item = view.show(event);
    expect(item.title).toBe(text);
    const malformed = structuredClone(event);
    if (choice === "trash") delete malformed.publicPayload.drawReplacementTrashEffectId;
    else malformed.publicPayload.drawReplacementTrashEffectId = 0;
    expect(() => view.show(malformed)).toThrow();
    if (choice === "trash") {
      const missingSource = { ...view.cardPresentationsById };
      delete missingSource[369];
      expect(() => formatChronicleEvent(event, side, {
        translate: t, cardPresentationsById: missingSource,
      })).toThrow();
    }
    expect(shouldSuppressChronicleEventItem(event, undefined, item.hasProjectedOutcome)).toBe(false);
    if (locale === "de")
      expect(formatChronicleEvent(event, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(item);
    for (const mode of ["simple", "medium", "full"] as const) {
      expect(view.render([event], mode).split(text)).toHaveLength(2);
      if (choice === "trash") {
        const independent = structuredClone(event);
        const effects = independent.publicPayload.resolvedEffects!;
        const claimed = effects.find(e => e.effectId === independent.publicPayload.drawReplacementTrashEffectId)!;
        effects.push({ ...claimed, effectId: Math.max(...effects.map(e => e.effectId)) + 1, reason: "independent_test_followup" });
        expect(view.render([independent], mode).split(text)).toHaveLength(3);
      }
    }
    if (side !== "observer") expect(drawSounds(result, side, view)).toEqual([[], []]);
  });
});

it.each(["rez", "pass"] as const)("publishes the actual pre-draw Corp %s decision without a hidden source", decision => {
  const { state, draw } = runnerDrawPosition("hidden", false);
  const option = draw.pendingChoice!.options.find(o => decision === "pass" ? o.id === "pass" : o.id.startsWith("rez_"))!;
  const result = applyChoice(draw, "corp", option.id);
  expect(result.runner.stack).toEqual(state.runner.stack.slice(1));
  expect(result.corp.credits).toBe(draw.corp.credits - Number(decision === "rez"));
  checkPublicSequence(state, [draw, result], ([open, event], view, locale, side) => {
    expect(publicChronicleCardDefinitionIds(open!)).not.toContain(525);
    const rez = event!.publicPayload.resolvedEffects?.filter(e => e.kind === "rez_card") ?? [];
    expect(rez).toMatchObject(decision === "rez"
      ? [{ side: "corp", visibility: "public", sourceDefinitionId: 525, cardDefinitionId: 525, paidCredits: 1 }]
      : []);
    if (decision === "pass") expect(publicChronicleCardDefinitionIds(event!)).not.toContain(525);
    if (locale === "de")
      expect(withChroniclePresentationForTest(event!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, view.cardPresentationsById, undefined)).toEqual(withChroniclePresentationForTest(event!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, view.cardPresentationsById, view.translate));
    const subject = view.translate(side === "corp" ? "actor.you" : "actor.corp"), source = testCardTitle(525, locale);
    const line = view.translate("event.cardRezzed", { subject, card: source });
    for (const mode of ["simple", "medium", "full"] as const) {
      const text = view.render([event!], mode);
      expect(text.split(line)).toHaveLength(decision === "rez" ? 2 : 1);
      expect(text.split(view.translate("details.rezPaid", { amount: 1 }))).toHaveLength(decision === "rez" ? 2 : 1);
      if (decision === "pass") expect(text).not.toContain(source);
      if (decision === "rez") {
        const shown = withChroniclePresentationForTest(event!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, view.cardPresentationsById, view.translate);
        expect(shown.find(item => item.cardDefinitionId === 525)?.chips).not.toContain(view.translate("effect.automatic"));
      }
    }
    if (side !== "observer") expect(drawSounds(result, side, view)).toEqual([[1], [1]]);
  });
});

it.each((["off", "active", "hidden"] as const).flatMap(tax =>
  [undefined, 307].flatMap(source => (["trash", "top"] as const).map(disposition => [tax, source, disposition] as const)),
))("settles only the bound replacement question for %s tax, source %s and %s", (tax, source, disposition) => {
  const { state, draw } = runnerDrawPosition(tax, true, source);
  const steps = payDrawTaxes(draw), opened = steps.at(-1)!;
  const selected = opened.pendingChoice!.options.find(o => o.id.startsWith(disposition + "_"))!;
  const end = applyChoice(opened, "runner", selected.id);
  const target = end.cardInstances[String(selected.value).split(":")[0]!]!.definitionId;
  checkPublicSequence(state, [...steps, end], (events, view, locale, side) => {
    const open = events.at(-2)!, close = events.at(-1)!, before = structuredClone(events);
    const question = view.translate("details.drawReplacementChoiceOpened", { source: testCardTitle(369, locale) });
    const text = disposition === "trash"
      ? view.translate(target === 369 ? "event.cardTrashed" : "effect.namedCardTrashedBySource", {
          subject: view.translate(side === "runner" ? "actor.you" : "actor.runner"),
          source: testCardTitle(369, locale), card: testCardTitle(target, locale),
        })
      : view.translate("details.drawReplacementReturned", { source: testCardTitle(369, locale) });
    expect(view.show(open).actor).toBe("runner");
    const settled = chronicleSequencePresentation(events);
    expect(settled.diagnostics).toEqual([]);
    const projected = settled.present(open);
    const expected = { ...open.publicPayload };
    delete expected.crashEverettChoiceOpened;
    expect(projected.publicPayload).toEqual(expected);
    const gap = { ...close, eventId: close.eventId + 1 };
    const wrongSource = structuredClone(open);
    wrongSource.publicPayload.chronicleParts!.find(p => p.receipt.kind === "drawReplacementOpened")!.sourceDefinitionId = 525;
    for (const mode of ["simple", "medium", "full"] as const) {
      expect(view.render(events.slice(0, -1), mode).split(question)).toHaveLength(2);
      const completed = view.render(events, mode);
      expect(completed).not.toContain(question);
      expect(completed.split(text)).toHaveLength(2);
      expect(view.render([...events.slice(0, -1), gap], mode).split(question)).toHaveLength(2);
      expect(view.render([wrongSource, close], mode).split(question)).toHaveLength(2);
      if (!source && tax === "off") {
        const subject = view.translate(side === "runner" ? "actor.you" : "actor.runner");
        expect(completed.split(view.translate("event.cardsDrawn", { subject, count: 2 }))).toHaveLength(2);
      }
    }
    if (!source && tax === "off" && disposition === "top") {
      // Controlled formatter-only variant without a complete encounter-payment receipt.
      const continuation: PublicGameEvent = {
        ...open, type: "continue_run",
        publicPayload: {
          actor: "runner" as const, actionType: "continue_run", encounterContinue: true,
          encounterTaxServerId: "r1", crashEverettChoiceOpened: true,
          drawReplacementSourceDefinitionId: 369, chronicleParts: open.publicPayload.chronicleParts!,
        },
      };
      expect(view.show(continuation).coveredByEncounterTax).not.toBe(true);
    }
    expect(events).toEqual(before);
    if (locale === "de")
      expect(formatChronicleEvent(open, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(view.show(open));
  });
});

function payDrawTaxes(draw: ReturnType<typeof runWithRig>) {
  const steps = [draw];
  let step = draw;
  while (step.runnerDrawSequence) {
    const side = step.pendingChoice!.side;
    step = applyChoice(step, side, side === "corp" ? "pass" : "pay_credit");
    steps.push(step);
  }
  return steps;
}

it.each([
  ["off", 1, undefined, 0], ["off", 2, undefined, 1],
  ["active", 1, undefined, 0], ["hidden", 2, undefined, 1],
  ["off", 0, 307, undefined], ["hidden", 2, 307, 0], ["active", 3, 307, 0],
  ["off", 4, 307, 1], ["active", 4, 307, 1],
] as const)("counts the actual Crash Everett extra card with %s tax, %i left and source %s", (city, left, source, extra) => {
  const { state, draw } = runnerDrawPosition(city, true, source, left);
  const steps = payDrawTaxes(draw);
  const end = steps.at(-1)!;
  expect(end.runner.stack).toHaveLength(0);
  expect(end.pendingChoice?.options.length).toBe(left ? 2 * left : undefined);
  expect(getPlayerView(end, "corp").pendingChoice).toBeUndefined();
  checkPublicSequence(state, steps, events => {
    const receipts = events.filter(e => e.publicPayload.crashEverettChoiceOpened);
    expect(receipts).toEqual(left ? [events.at(-1)] : []);
    expect(receipts[0]?.publicPayload.drawReplacementExtraDrawn).toBe(extra);
    for (const id of state.runner.stack) expect(JSON.stringify(events)).not.toContain(id);
  });
});

it.each([
  ["off", false, undefined], ["off", true, undefined], ["active", true, undefined], ["hidden", true, undefined],
  ["active", false, 307], ["hidden", false, 307], ["active", true, 307], ["hidden", false, 291],
] as const)("confirms only Runner cards that arrived in this step with %s tax, Crash %s and source %s", (city, crash, source) => {
  const { state, draw } = runnerDrawPosition(city, crash, source);
  const states = payDrawTaxes(draw);
  const step = states.at(-1)!;
  const total = (source === 307 ? 3 : source === 291 ? 5 : 1) + Number(crash);
  expect(step.runner.stack).toEqual(state.runner.stack.slice(total));
  checkPublicSequence(state, states, (events, view, locale, side) => {
    const subject = view.translate(side === "runner" ? "actor.you" : "actor.runner");
    const basic = (count: number) => view.translate("event.cardsDrawn", { subject, count });
    const details = events.map((e, i) => {
      const current = states[i]!, before = i ? states[i - 1]! : state;
      const count = before.runner.stack.length - current.runner.stack.length;
      const p = e.publicPayload;
      for (const id of state.runner.stack.slice(0, total)) expect(JSON.stringify(e)).not.toContain(id);
      if (city === "hidden") expect(publicChronicleCardDefinitionIds(e)).not.toContain(525);
      if (!i && !source) {
        expect(p.amount).toBe(count);
        const beginning = count ? basic(count) : view.translate("event.drawStarted", { subject });
        const question = p.crashEverettChoiceOpened === true
          ? view.translate("details.drawReplacementChoiceOpened", { source: testCardTitle(369, locale) })
          : "";
        expect(view.show(e).title).toBe(beginning + (question ? " " + question : ""));
        if (locale === "de")
          expect(formatChronicleEvent(e, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(view.show(e));
      } else {
        const draws = p.resolvedEffects?.filter(r => r.kind === "draw_cards") ?? [];
        expect(draws).toMatchObject(count ? [{ amount: count, side: "runner", ...(source && { sourceDefinitionId: source }) }] : []);
      }
      if (!i) expect(p.drawTaxCreditsPaid).toBeUndefined();
      if (side !== "observer")
        expect(drawSounds(current, side, view)).toEqual(count ? [[count], [count]] : [[], []]);
      return count;
    });
    for (const mode of ["simple", "medium", "full"] as const) {
      const panel = view.render(events, mode);
      const resumed = details.slice(1).filter(n => n > 0).length;
      const text = source ? view.translate("effect.cardsDrawn", { source: testCardTitle(source, locale), subject, count: 1 }) : basic(1);
      expect(panel.split(text), panel).toHaveLength(1 + resumed + Number(!source && details[0] === 1));
      const pendingQuestion = crash
        ? view.translate("details.drawReplacementChoiceOpened", { source: testCardTitle(369, locale) })
        : undefined;
      if (pendingQuestion) expect(panel.split(pendingQuestion)).toHaveLength(2);
      const outcomes = pendingQuestion ? panel.replace(pendingQuestion, "") : panel;
      expect(outcomes).not.toContain(view.translate("card.unknown"));
    }
  });
});

it.each([0, 2])("distinguishes a finished event draw with only %i cards left from an open draw", left => {
  const { state, draw } = runnerDrawPosition("active", false, 291, left);
  const steps = payDrawTaxes(draw);
  expect(steps).toHaveLength(left + 1);
  expect(steps.at(-1)!.runner.stack).toHaveLength(0);
  checkPublicSequence(state, steps, (events, view, locale, side) => {
    const draws = events.flatMap(e => e.publicPayload.resolvedEffects?.filter(r => r.kind === "draw_cards") ?? []);
    expect(draws.map(r => [r.sourceDefinitionId, r.amount])).toEqual(left ? [[291, 1], [291, 1]] : [[291, 0]]);
    if (!left) {
      const subject = view.translate(side === "runner" ? "actor.you" : "actor.runner");
      const zero = view.translate("effect.cardsDrawn", { source: testCardTitle(291, locale), subject, count: 0 });
      expect(view.render(events, "full").split(zero)).toHaveLength(2);
      if (side !== "observer") expect(drawSounds(draw, side, view)).toEqual([[], []]);
    }
  });
});

it("uses the actual HQ arrival for a basic Corp draw", () => {
  const start = apply(MECHANIC_SMOKE_GAMES.counterRecurring("spotcheck-employee-empowerment"), "corp", a => a.type === "mandatory_draw");
  const drawn = apply(start, "corp", a => a.type === "draw_card");
  expect(drawn.corp.hq).toEqual([...start.corp.hq, start.corp.rd[0]]);
  checkPublicSequence(start, [drawn], ([event], view, locale, side) => {
    expect(event!.publicPayload).toMatchObject({ amount: 1, corpRdDrawnToHqCount: 1 });
    const subject = view.translate(side === "corp" ? "actor.you" : "actor.corp");
    expect(view.show(event!).title).toBe(view.translate("event.cardsDrawn", { subject, count: 1 }));
    if (locale === "de") expect(formatChronicleEvent(event!, side)).toEqual(view.show(event!));
    if (side !== "observer") expect(drawSounds(drawn, side, view)).toEqual([[1], [1]]);
  });
});

function limitRd(state: ReturnType<typeof runWithRig>, n: number) {
  for (const id of state.corp.rd.splice(n)) {
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
}

it.each([0, 1, 2, 3])("reports only actual mandatory cards with %i left in R&D", n => {
  const { start } = scoredAgendaStart();
  const offer = apply(start, "runner", a => a.type === "end_turn");
  const ready = applyChoice(offer, "corp", "draw");
  if (n === 2) addRezzedCorpRootForTest(ready, 29, "r1", "extra");
  limitRd(ready, n);
  const end = apply(ready, "corp", a => a.type === "mandatory_draw");
  const count = end.corp.hq.length - ready.corp.hq.length;
  expect(count).toBe(Math.min(n, 2));
  expect(end.winner).toBe(n < 3 ? "runner" : null);
  checkPublicSequence(ready, [end], ([event], view, locale, side) => {
    const { translate: t } = view;
    const subject = t(side === "corp" ? "actor.you" : "actor.corp");
    const possessive = t(side === "corp" ? "actor.possessiveYou" : "actor.possessiveCorp");
    const panel = view.render([event!], "full");
    expect(event!.publicPayload.corpRdDrawnToHqCount).toBe(count);
    if (side !== "observer") expect(drawSounds(end, side, view)).toEqual(count ? [[count], [count]] : [[], []]);
    if (n < 3) {
      expect(event!.publicPayload.resolvedEffects?.some(e => e.kind === "draw_cards")).not.toBe(true);
      for (const mode of ["simple", "medium", "full"] as const) {
        const shown = view.render([event!], mode);
        expect(shown).toContain(t("details.mandatoryDeckEmpty", { subject, count }));
        expect(shown).not.toContain(t("event.mandatoryDraw", { subject, possessive }));
        expect(shown).toContain(testCardTitle(411, locale));
        if (n === 2) expect(shown).toContain(testCardTitle(29, locale));
      }
    } else {
      expect(panel).toContain(t("event.mandatoryDraw", { subject, possessive }));
      expect(panel).toContain(t("effect.cardsDrawn", { subject, count: 1, source: testCardTitle(411, locale) }));
    }
    if (locale === "de")
      expect(formatChronicleEvent(event!, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(view.show(event!));
  });
});

it.each([false, true])("counts the extra draw only once after the base card is skipped, replacement %s", replace => {
  const { offered, id } = franchisePosition({ optionalExtra: true });
  const first = applyChoice(offered, "corp", offered.pendingChoice!.options.find(o => o.value === id)!.id);
  const ready = applyChoice(applyChoice(first, "corp", "skip"), "corp", "draw");
  if (replace) addRezzedCorpRootForTest(ready, 29, "r1", "extra");
  const draw = apply(ready, "corp", a => a.type === "mandatory_draw");
  const done = replace ? applyChoice(draw, "corp", draw.pendingChoice!.options[0]!.id) : draw;
  expect(draw.corp.hq.length - ready.corp.hq.length).toBe(replace ? 0 : 1);
  expect(done.corp.hq.length - ready.corp.hq.length).toBe(1);
  checkPublicSequence(ready, [draw, done], ([first, last], view, locale, side) => {
    const { translate: t } = view;
    const subject = t(side === "corp" ? "actor.you" : "actor.corp");
    const possessive = t(side === "corp" ? "actor.possessiveYou" : "actor.possessiveCorp");
    const open = view.render([first!], "full");
    expect(open).not.toContain(t("event.cardsDrawn", { subject, count: 1 }));
    expect(open).not.toContain(t("event.mandatoryDraw", { subject, possessive }));
    const extra = t("effect.cardsDrawn", { subject, count: 1, source: testCardTitle(411, locale) });
    expect(open.split(extra), open).toHaveLength(2);
    if (replace) {
      const question = t("details.corpDrawPending", { source: testCardTitle(29, locale), count: 2 });
      expect(open).toContain(question);
      const full = view.render([first!, last!], "full");
      expect(full).not.toContain(question);
      expect(full).toContain(extra);
      expect(view.render([first!, { ...last!, stateVersionBefore: 99 }], "full")).toContain(question);
      for (const invalid of [
        { strategicPlanningGroupNetDrawCount: 2 }, { bottomedCardCount: 0 },
        { strategicPlanningGroupBaseDrawCount: 2 }, { strategicPlanningGroupAdditionalDrawCount: 2 },
        { drawReplacementSourceDefinitionId: 411 }, { sourceDefinitionId: 411 },
        { destinationZone: "archives" }, { corpHqCountAfter: ready.corp.hq.length + 2 },
      ]) {
        const wrong = { ...last!, publicPayload: { ...last!.publicPayload, ...invalid } };
        expect(chronicleEventProjectionPlan([first!, wrong]).suppressedEventIds.has(first!.eventId)).toBe(false);
        expect(() => view.show(wrong)).toThrow("chronicle_mandatory_draw_result_unbound");
      }
      expect(publicChronicleCardDefinitionIds(first!).sort()).toEqual([29, 411]);
      for (const card of draw.pendingCorpDraw!.drawnCardIds)
        expect(JSON.stringify([first, last])).not.toContain(card);
    }
  });
});

it.each([1252, 697] as const)("keeps the replacement draw between its source %i and the next offer", id => {
  const start = id === 1252 ? corpBoard() : blueprint().state;
  addRezzedCorpRootForTest(start, 29, "r4", "filter");
  const ready = id === 1252 ? apply(start, "corp", a => a.type === "repair_card" && a.source === "atlas") : start;
  const pending = applyChoice(ready, "corp", "draw");
  const done = applyChoice(pending, "corp", pending.pendingChoice!.options[0]!.id);
  const net = done.corp.hq.length - pending.corp.hq.length;
  expect(net).toBe(id === 1252 ? 1 : 2);
  checkPublicSequence(ready, [pending, done], ([open, result], view, locale, side) => {
    const t = view.translate, source = testCardTitle(29, locale);
    const question = t("details.corpDrawPending", { source, count: net + 1 });
    const draw = t("details.strategicPlanning", {
      subject: t(side === "corp" ? "actor.you" : "actor.corp"), count: net + 1, base: net, net,
      extra: t("details.drawFromSource", { amount: 1, source }),
    });
    const following = id === 1252 ? " · " + t("details.completion_repair_opened", {
      source: testCardTitle(1254, locale),
    }) : "";
    expect(view.show(result!).title).toBe(draw + following);
    const origin = view.show(open!).title;
    expect(origin).toContain(question);
    if (id === 697) expect(origin).toBe(t("details.scoreBuildDrawChosen", {
      subject: t(side === "corp" ? "actor.you" : "actor.corp"), source: testCardTitle(id, locale),
    }) + " " + question);
    for (const mode of ["simple", "medium", "full"] as const) {
      const panel = view.render([open!, result!], mode);
      expect(panel).not.toContain(question);
      expect(panel).toContain(testCardTitle(id, locale));
      expect(panel.split(draw + following)).toHaveLength(2);
    }
  });
});

it("keeps the replacement draw and the next identical offer separate", () => {
  const start = supplies(628, 0);
  const overloaded = addRezzedCorpRootForTest(start, 675, "r2", "overloaded");
  start.cardInstances[overloaded]!.maintenance = true;
  addRezzedCorpRootForTest(start, 29, "r1", "filter");
  const first = apply(start, "corp", a => a.type === "play_operation");
  const second = applyChoice(first, "corp", first.pendingChoice!.options[0]!.id);
  const done = applyChoice(second, "corp", second.pendingChoice!.options[0]!.id);
  expect(done.corp.hq).toHaveLength(4);
  checkPublicSequence(start, [first, second, done], ([a, b, c], view, locale, side) => {
    if (side !== "observer") {
      expect(drawSounds(first, side, view)).toEqual([[], []]);
      for (const result of [second, done]) expect(drawSounds(result, side, view)).toEqual([[3], [3]]);
    }
    const question = view.translate("details.corpDrawPending", { source: testCardTitle(29, locale), count: 3 });
    const completed = view.show(c!).title;
    expect(view.show(b!).title).toBe(completed + " " + question);
    expect(view.render([a!, b!], "full").split(question)).toHaveLength(2);
    const panel = view.render([a!, b!, c!], "full");
    expect(panel).not.toContain(question);
    expect(panel.split(completed)).toHaveLength(3);
  });
});

it.each([
  [21, 5, false], [21, 2, false], [21, 0, false], [1154, 3, false], [1154, 1, false],
  [21, 5, true], [21, 4, true], [1154, 3, true], [1154, 2, true],
] as const)(
  "reports the actual draw before the HQ move for %i with %i left, replacement %s", (id, amount, replacement) => {
    const initial = apply(MECHANIC_SMOKE_GAMES.counterRecurring("spotcheck-employee-empowerment"), "corp", a => a.type === "mandatory_draw");
    if (replacement) addRezzedCorpRootForTest(initial, 29, "r1", "extra");
    limitRd(initial, amount);
    const operation = addCorpCardToHqForTest(initial, id, "move");
    const result = apply(initial, "corp", a => a.type === "play_operation" && a.source === operation);
    const base = id === 21 ? 5 : 3;
    const failedExtra = replacement && amount === base;
    const exhausted = amount < base || failedExtra;
    expect(result.corp.hq.length).toBe(initial.corp.hq.length - 1 + amount);
    expect(!!result.pendingChoice).toBe(!exhausted);
    expect(result.winner).toBe(exhausted ? "runner" : null);
    checkPublicSequence(initial, [result], ([event], view, locale, side) => {
      expect(event!.publicPayload.drawReplacementSourceDefinitionId).toBe(failedExtra ? 29 : undefined);
      expect(event!.publicPayload.corpDrawChoiceOpened).toBeUndefined();
      expect(event!.publicPayload.resolvedEffects).toMatchObject([{
        kind: "draw_cards", amount, side: "corp", sourceDefinitionId: id, reason: "card_resolver",
      }]);
      for (const mismatch of [{ sourceDefinitionId: 29 }, { corpDrawResultEffectId: 99 }])
        expect(() => view.show({ ...event!, publicPayload: { ...event!.publicPayload, ...mismatch } }))
          .toThrow("chronicle_corp_draw_effect_unbound");
      for (const card of initial.corp.rd) expect(JSON.stringify(event)).not.toContain(card);
      if (side !== "observer")
        expect(drawSounds(result, side, view)).toEqual(amount ? [[amount], [amount]] : [[], []]);
      const draw = view.translate("details.compactDraw", { amount });
      const source = testCardTitle(id, locale);
      const text = exhausted ? view.translate("details.corpDrawExhausted", { source, draw })
        : id === 21 ? view.translate("details.shuffleHqIntoRdOffered", { source, draw: draw + ". " })
        : view.translate("details.orderedHqOnRdOffered", { source, draw: draw + ". ", count: 2 });
      if (locale === "de")
        expect(formatChronicleEvent(event!, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(view.show(event!));
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = view.render([event!], mode);
        expect(panel).toContain(text);
        expect(panel.split(draw), panel).toHaveLength(2);
        expect(panel.split(testCardTitle(29, locale)), panel).toHaveLength(failedExtra ? 2 : 1);
      }
    });
  },
);

it.each([[21, false], [21, true], [1154, false], [1154, true]] as const)(
  "retires only the answered HQ move after drawing for %i, replacement %s", (id, replacement) => {
    const initial = apply(MECHANIC_SMOKE_GAMES.counterRecurring("spotcheck-employee-empowerment"), "corp", a => a.type === "mandatory_draw");
    if (replacement) addRezzedCorpRootForTest(initial, 29, "r1", "extra");
    const operation = addCorpCardToHqForTest(initial, id, "move");
    const first = apply(initial, "corp", a => a.type === "play_operation" && a.source === operation);
    const offer = replacement ? applyChoice(first, "corp", first.pendingChoice!.options[0]!.id) : first;
    const selected = offer.pendingChoice!.options.slice(0, id === 21 ? 1 : 2);
    const end = applyChoices(offer, "corp", selected.map(o => o.id));
    const states = [...new Set([first, offer, end])];
    checkPublicSequence(initial, states, (events, view, locale, side) => {
      const t = view.translate, source = testCardTitle(id, locale), net = id === 21 ? 5 : 3;
      const ask = events.at(-2)!, answer = events.at(-1)!;
      const draw = t("details.compactDraw", { amount: net });
      const result = replacement ? t("details.strategicPlanning", {
        subject: t(side === "corp" ? "actor.you" : "actor.corp"), count: net + 1, net,
        base: t("details.drawFromSource", { amount: net, source }),
        extra: t("details.drawFromSource", { amount: 1, source: testCardTitle(29, locale) }),
      }) : draw;
      const question = t(id === 21 ? "details.shuffleHqIntoRdOffered" : "details.orderedHqOnRdOffered",
        { source, count: 2, draw: replacement ? "" : draw + ". " });
      for (const card of selected) expect(JSON.stringify(events)).not.toContain(String(card.value));
      for (const mode of ["simple", "medium", "full"] as const) {
        expect(view.render(events.slice(0, -1), mode)).toContain(question);
        const panel = view.render(events, mode);
        expect(panel).not.toContain(question);
        expect(panel.split(result), panel).toHaveLength(2);
        expect(panel).toContain(view.show(answer).title);
      }
      const receipt = ask.publicPayload.resolvedEffects![0]!;
      const extra = { ...ask, publicPayload: { ...ask.publicPayload,
        resolvedEffects: [{ ...receipt, amount: 1, effectId: 41 }, receipt],
      } };
      const separate = view.render([extra, answer], "full");
      expect(separate).not.toContain(question);
      expect(separate).toContain(result);
      expect(separate).toContain(t("details.compactDraw", { amount: 1 }));
      const changed = (fields: PublicGameEvent["publicPayload"]) => ({ ...answer, publicPayload: { ...answer.publicPayload, ...fields } });
      for (const other of [
        { ...answer, stateVersionBefore: answer.stateVersionBefore + 1 },
        changed({ actor: "runner" }),
        changed({ sourceDefinitionId: 411 }),
        changed(id === 21 ? { movedCount: 2 } : { orderedHqOnRdCount: 1 }),
      ]) expect(view.render([ask, other], "full")).toContain(question);
    });
  },
);

it.each(["mandatory_draw", "draw_card", "activated_card_ability", 500, 507, 21, 1154] as const)(
  "keeps the replacement draw alongside independent outcomes for %s", kind => {
    const { start } = scoredAgendaStart();
    const ready = applyChoice(apply(start, "runner", a => a.type === "end_turn"), "corp", "draw");
    const initial = kind === "mandatory_draw" ? ready : apply(ready, "corp", a => a.type === "mandatory_draw");
    addRezzedCorpRootForTest(initial, 29, "r1", "extra");
    const operation = typeof kind === "number" && addCorpCardToHqForTest(initial, kind, "draw");
    const pending = apply(initial, "corp", a => operation
      ? a.type === "play_operation" && a.source === operation
      : a.type === kind && (kind !== "activated_card_ability" || sourceDefinition(initial, a) === 411));
    const drawn = pending.pendingCorpDraw!.drawnCardIds;
    const end = applyChoice(pending, "corp", pending.pendingChoice!.options[0]!.id);
    const net = end.corp.hq.length - pending.corp.hq.length;
    expect(net).toBe(kind === "draw_card" || kind === 507 ? 1 : kind === 21 ? 5 : kind === 1154 ? 3 : 2);
    expect(drawn).toHaveLength(net + 1);
    expect(end.corp.rd.at(-1)).toBe(drawn[0]);
    checkPublicSequence(initial, [pending, end], ([open, result], view, locale, side) => {
      const origin = kind === 21 || kind === 1154 ? kind : undefined;
      if (side !== "observer") {
        expect(drawSounds(pending, side, view)).toEqual([[], []]);
        const sounds = Math.min(drawn.length, 5);
        expect(drawSounds(end, side, view)).toEqual([[sounds], [sounds]]);
        if (kind === 507) expect(resourceEffectSounds(open!)).toEqual([{ sound: "credit", soundCount: 1 }]);
      }
      const t = view.translate, source = testCardTitle(29, locale);
      expect(open!.publicPayload.corpDrawChoiceOpened).toEqual({ sourceDefinitionId: 29, base: net, count: drawn.length,
        ...(origin && { drawSourceDefinitionId: origin }) });
      if (origin) {
        expect(view.show(open!).title.split(testCardTitle(origin, locale))).toHaveLength(2);
        expect(open!.publicPayload.resolvedEffects).toBeUndefined();
        expect(result!.publicPayload.resolvedEffects).toMatchObject([{
          kind: "draw_cards", amount: drawn.length, sourceDefinitionId: origin, effectId: result!.publicPayload.corpDrawResultEffectId,
        }]);
      }
      const question = t("details.corpDrawPending", { source, count: drawn.length });
      expect(publicChronicleCardDefinitionIds(open!)).toContain(29);
      if (locale === "de")
        expect(formatChronicleEvent(open!, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(view.show(open!));
      const gap = { ...result!, stateVersionBefore: result!.stateVersionBefore + 1 };
      expect(view.render([open!, gap], "full")).toContain(question);
      expect(result!.publicPayload.drawReplacementSourceDefinitionId).toBe(29);
      expect(publicChronicleCardDefinitionIds(result!)).toContain(29);
      const text = t("details.strategicPlanning", {
        subject: t(side === "corp" ? "actor.you" : "actor.corp"), count: drawn.length, net,
        base: origin ? t("details.drawFromSource", { source: testCardTitle(origin, locale), amount: net }) : net,
        extra: t("details.drawFromSource", { source, amount: 1 }),
      });
      const receipt = view.show(result!);
      expect(receipt.title).toContain(text);
      if (locale === "de")
        expect(formatChronicleEvent(result!, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(receipt);
      for (const mode of ["simple", "medium", "full"] as const) {
        const asking = view.render([open!], mode);
        expect(asking.split(question), asking).toHaveLength(2);
        const panel = view.render([open!, result!], mode);
        expect(panel.split(text), panel).toHaveLength(2);
        expect(panel).not.toContain(question);
        if (kind === "activated_card_ability" || typeof kind === "number") {
          const cause = testCardTitle(typeof kind === "number" ? kind : 411, locale);
          expect(asking).toContain(cause);
          expect(panel).toContain(cause);
          expect(asking).not.toContain(t("details.compactDraw", { amount: net }) + ".");
        }
        if (kind === 507) expect(view.renderMarkup([open!, result!], mode)).toContain('data-credit-amount="2"');
        if (kind === 21)
          expect(panel).toContain(t("details.shuffleHqIntoRdOffered", { source: testCardTitle(kind, locale), draw: "" }));
        if (kind === 1154) {
          expect(panel).toContain(t("details.orderedHqOnRdOffered", { source: testCardTitle(kind, locale), draw: "", count: 2 }));
          expect(() => view.show({ ...result!, publicPayload: {
            ...result!.publicPayload, orderedHqOnRdDrawnCount: 7,
          } })).toThrow("chronicle_draw_replacement_result_missing");
          expect(panel).not.toContain(t("details.compactDraw", { amount: drawn.length }) + ".");
        }
        if (kind === 500) expect(view.render([result!], mode)).toContain(testCardTitle(kind, locale));
      }
      for (const id of drawn) expect(JSON.stringify([open, result])).not.toContain(id);
    });
  },
);

function firstProgramPass(n: number, hosted?: "host" | "guest" | "concealed", reaction?: 698 | 734 | 1324) {
  const decks = MECHANIC_SMOKE_DECKS.globalModifiers;
  let start = toRunnerTurn(createGameAfterSetup({
    seed: "v1922-viral-15-program-trash",
    runnerDeck: { ...decks.runner, cards: [
      { id: 226, quantity: 3 }, { id: 245, quantity: 1 }, ...(reaction ? [{ id: reaction, quantity: 1 }] : []),
      ...decks.runner.cards.filter(c => ![226, 245, reaction].includes(c.id)),
    ] },
    corpDeck: { ...decks.corp, cards: [{ id: 488, quantity: 2 }, ...decks.corp.cards] },
  }));
  start.runner.credits = 40;
  start.runner.clicks = 10;
  start.corp.credits = 60;
  if (reaction) {
    const source = moveRunnerCardCopyToGrip(start, reaction);
    start = apply(start, "runner", a => a.type === "install_card" && a.source === source && !a.payload?.runnerProgramTrashBeforeInstall);
  }
  const host = hosted ? moveRunnerCardCopyToGrip(start, 245) : undefined;
  if (host)
    start = apply(start, "runner", a => a.type === "install_card" && a.source === host && !a.payload?.runnerProgramTrashBeforeInstall);
  for (let i = 0; i < n; i++) {
    const source = moveRunnerCardCopyToGrip(start, 226);
    start = apply(start, "runner", a => a.type === "install_card" && a.source === source &&
      a.payload?.hostOnCardId === host && !a.payload?.runnerProgramTrashBeforeInstall);
  }
  if (host && hosted === "concealed") start.cardInstances[host]!.faceup = false;
  const server = reaction === 698 ? "archives" : "rd";
  for (let i = 0; i < (reaction ? 1 : 2); i++) putCorpIceCopyOnServer(start, server, 488);
  const run = apply(start, "runner", a => a.type === "start_run" && a.payload?.serverId === server);
  const pass = (s: typeof run) => apply(apply(s, "corp", a => a.type === "rez_ice"), "runner", a => a.type === "continue_run");
  const proceed = (s: typeof run) => apply(s, "runner", a => a.type === "continue_run");
  return { start, first: proceed(pass(run)), pass, proceed, host };
}

it("keeps the empty post-pass program result when the Runner chooses normal access or a private look", () => {
  const { start, first, proceed } = firstProgramPass(0, undefined, 698);
  const normal = proceed(first);
  const look = apply(first, "runner", a => a.type === "activated_card_ability" && first.cardInstances[String(a.source)]?.definitionId === 698);
  const done = applyChoice(look, "runner", "done");
  checkPublicSequence(start, [first, normal, look, done], ([offer, decline, reading, read], view, locale) => {
    const source = testCardTitle(698, locale), server = view.translate("server.archives");
    const empty = view.translate("details.passProgramTrashEmpty", { source: testCardTitle(488, locale) });
    expect(view.show(offer!).title.split(server)).toHaveLength(2);
    expect(view.show(offer!, "archives").title).not.toContain(server);
    expect(view.show(offer!, "archives").title).toContain(source);
    for (const events of [[offer!], [offer!, decline!], [offer!, reading!], [offer!, reading!, read!]]) {
      const shown = view.render(events, "full");
      expect(shown.split(empty)).toHaveLength(2);
      if (events.length > 1)
        expect(shown).not.toContain(view.translate("details.groupedPrivateLookReplacementOffered", { source }));
    }
    expect(view.render([offer!, decline!], "full")).toContain(view.translate("details.privateLookReplacementDeclined", { source }));
    expect(view.render([offer!, reading!, read!], "full")).toContain(view.translate("details.privateLookReplacementCompleted", {
      source, zone: "HQ", count: first.corp.hq.length,
    }).replace(/\.$/u, ""));
  });
});

it.each([1324, 734] as const)("preserves the post-pass program result before the next offer from %i", reaction => {
  const reserve = reaction === 1324;
  const { start, first } = firstProgramPass(reserve ? 1 : 0, undefined, reaction);
  const open = reserve
    ? applyChoice(first, "runner", first.pendingChoice!.options.find(o => first.cardInstances[String(o.value)]!.definitionId === 226)!.id)
    : first;
  const accept = open.pendingChoice!.options.find(o => reserve ? o.id.startsWith("store:") : o.id === "take_tags")!;
  const yes = applyChoice(open, "runner", accept.id);
  const no = applyChoice(open, "runner", "decline");
  checkPublicSequence(start, [open, yes, no], ([offer, taken, declined], view, locale) => {
    const source = testCardTitle(488, locale), next = testCardTitle(reaction, locale);
    const question = view.translate(reserve ? "details.programReserve_opened" : "details.tagCredit_opened", {
      source: next, credits: 4, tags: 1,
    });
    const target = testCardTitle(226, locale);
    const occurrence = reserve ? view.translate("details.accessRigHeap", { cards: target })
      : view.translate("details.passProgramTrashEmpty", { source });
    const title = view.show(offer!).title;
    expect(title).toContain(occurrence);
    expect(title.indexOf(question)).toBeGreaterThan(title.indexOf(occurrence));
    for (const [status, answer] of [["declined", declined], [reserve ? "prepared" : "received", taken]] as const) {
      const expected = view.translate(`details.${reserve ? "programReserve" : "tagCredit"}_${status}`, {
        source: next, target, credits: 4, tags: 1,
      });
      const text = view.render([offer!, answer!], "full");
      expect(text).not.toContain(question);
      expect(text).toContain(source);
      expect(text).toContain(occurrence);
      expect(text).toContain(expected);
      // Separate rows show the newest event first, unlike steps inside one title.
      expect(text.indexOf(expected)).toBeLessThan(text.indexOf(occurrence));
    }
  });
});

it.each([false, true])("locates a post-pass program result before the next ICE or root (at root %s)", root => {
  const { start, first, pass, proceed } = firstProgramPass(2);
  const resolved = applyChoice(first, "runner", first.pendingChoice!.options[0]!.id);
  const open = root ? proceed(pass(proceed(resolved))) : first;
  const answer = applyChoice(open, "runner", open.pendingChoice!.options[0]!.id);
  checkPublicSequence(start, [open, answer], (events, view) => {
    const server = view.translate("server.rd");
    for (const event of events) {
      expect(view.show(event).title.split(server)).toHaveLength(2);
      expect(view.show(event, "hq").title.split(server)).toHaveLength(2);
      expect(view.show(event, "rd").title).not.toContain(server);
    }
  });
});

it.each(["host", "guest", "concealed"] as const)("tracks post-pass program result on a daemon (%s)", mode => {
  const { start, first, host } = firstProgramPass(2, mode);
  const target = first.pendingChoice!.options.find(o => (o.value === host) === (mode !== "guest"))!;
  const end = applyChoice(first, "runner", target.id);
  const count = mode === "guest" ? 1 : 3;
  expect(start.runner.rig.programs.length - end.runner.rig.programs.length).toBe(count);
  checkPublicSequence(start, [end], ([event], view, locale) => {
    const p = event!.publicPayload;
    expect(p.programTrashCount).toBe(count);
    const item = view.show(event!);
    expect(item.title.split(testCardTitle(226, locale))).toHaveLength(mode === "guest" ? 2 : 3);
    if (mode === "concealed") {
      expect(JSON.stringify(p)).not.toContain("245");
      expect(item.title).not.toContain(testCardTitle(245, locale));
      expect(item.title).toContain(view.translate("details.accessRigHidden"));
    } else {
      expect(item.title).toContain(view.translate("details.accessRigHosted", {
        card: testCardTitle(226, locale), host: testCardTitle(245, locale),
      }));
    }
  });
});

it.each([0, 2, 3])("keeps every post-pass program result with %i installed programs", n => {
  const { start, first, pass, proceed } = firstProgramPass(n);
  const trash = (s: typeof first) => applyChoice(s, "runner", s.pendingChoice!.options[0]!.id);
  const second = pass(n ? proceed(trash(first)) : first);
  const opened = proceed(second);
  const result = n ? trash(opened) : opened;
  const followup = { sourceDefinitionId: 488, candidateCount: n === 3 ? 1 : 0 };
  expect(result.eventLog.at(-1)!.publicPayload).toMatchObject({
    programTrashCount: n ? 1 : 0,
    passIceProgramTrash: [
      n ? { sourceDefinitionId: 488, lost: [{ cardDefinitionId: 226, destination: "heap" }] } : followup, followup,
    ],
  });
  expect(getPlayerView(result, "corp").pendingChoice).toBeUndefined();
  expect(!!getPlayerView(result, "runner").pendingChoice).toBe(n === 3);
  checkPublicSequence(start, [second, opened, result], ([marker, choice, event], view, locale, side) => {
    expect(marker!.publicPayload.passIceProgramTrash).toBeUndefined();
    expect(withChroniclePresentationForTest(marker!, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
    expect(JSON.stringify(event!.publicPayload)).not.toMatch(/program_\d|card_runner_|sourceCardInstanceId|optionIds|choiceId/);
    const source = testCardTitle(488, locale);
    const item = view.show(event!);
    expect(item.title).not.toMatch(/unbekannt|unknown|inconnu|undefined/);
    expect(item.cardDefinitionId).toBe(488);
    expect(item.visibility).toBe("public");
    expect(withChroniclePresentationForTest(event!, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
    if (n) {
      expect(view.show(choice!).title).toContain(view.translate("details.passProgramTrashChoice", { source, count: n - 1 }));
      expect(item.category).toBe("danger");
      const card = testCardTitle(226, locale);
      expect(item.title.split(card)).toHaveLength(2);
      expect(view.render([event!], "full")).toContain(card);
    } else {
      expect(view.show(event!, "rd").title).toContain("2 × " + source);
      expect(view.show(event!, "rd").title).not.toContain(view.translate("server.rd"));
    }
    const next = n === 3
      ? view.translate("details.passProgramTrashChoice", { source, count: 1 })
      : view.translate("details.passProgramTrashEmpty", { source: n ? source : "2 × " + source });
    expect(item.title.endsWith(next)).toBe(true);
    if (locale === "de")
      expect(formatChronicleEvent(event!, side, { cardPresentationsById: view.cardPresentationsById })).toEqual(item);
  });
});

it.each([0, 1, 3, 8])("reports an access paid in markers with %i runner credits", credits => {
  const { state, opened, declined, paid } = markerAccess(credits);
  checkPublicSequence(state, [opened, declined, paid], (events, view, locale, side) => {
    const source = testCardTitle(1245, locale);
    const loss = credits - paid.runner.credits;
    const steps = ["Offered", "Declined", "Paid"];
    for (const [index, event] of events.entries()) {
      expect(event.publicPayload).toMatchObject({ accessAdvancementCost: 2, ambushPaymentAmount: 0 });
      const actor = index === 0 ? "runner" : "corp";
      const subject = view.translate(side === actor ? "actor.you" : `actor.${actor}`);
      const expected = view.translate(`details.accessAdvancement${steps[index]}`, {
        subject, source, count: 2, loss,
      });
      const { cardPresentationsById, translate } = view;
      const inTurn = formatChronicleEvent(event, side, {
        cardPresentationsById, translate, turnSide: "runner", omitTurnActorPrefix: true,
      });
      expect(view.show(event).title).toBe(expected);
      expect(view.render([event], "full")).toContain(expected);
      const prefix = translate("details.compactForSide", { subject, result: "" });
      expect(inTurn.title).toBe(actor === "runner" ? expected.slice(prefix.length) : expected);
      expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cardPresentationsById, translate)).toEqual([]);
      if (locale === "de")
        expect(formatChronicleEvent(event, side, { cardPresentationsById }).title).toBe(expected);
    }
    const last = events[2]!;
    const cues = deriveOpponentActionCues({
      viewerSide: "runner", playerView: getPlayerView(paid, "runner"), events: [last],
      translate: view.translate, contextByEventId: { [last.eventId]: { cardPresentationsById: view.cardPresentationsById } },
    });
    expect(cues).toMatchObject([{ title: view.translate("details.accessAdvancementPaid", {
      subject: view.translate("actor.corp"), source, count: 2, loss,
    }) }]);
  });
});

it.each(["access_card", "steal_agenda"])("keeps %s before the broken ICE marker step", actionType => {
  const cards = listPublicCardViews();
  const stolen = actionType === "steal_agenda";
  const plain: PublicGameEvent = {
    type: actionType, eventId: 2, stateVersionBefore: 1, stateVersionAfter: 2,
    publicPayload: {
      actor: "runner", actionType, label: actionType, serverId: "rd", serverLabel: "R&D",
      accessIndex: 0, serverCardOrigin: "rd", currentAccessGroup: "server_cards",
      serverCardsAccessed: 1, serverCardsTotal: 1, installedUpgradesAccessed: 0, installedUpgradesTotal: 0,
      ...(stolen ? { cardDefinitionId: 415, agendaPoints: 1, totalAgendaPoints: 1 } : {}),
    },
  };
  for (const lang of ["de", "en", "fr"] as const) {
    for (const side of ["runner", "corp", "observer"] as const) {
      const view = presentation(cards, lang, side);
      for (const step of [
        { abilityId: "broken_ice_virus_counter_choice", brokenIceVirusCounterCandidateCount: 2, brokenIceVirusCounterChoiceOpened: true },
        { abilityId: "broken_ice_virus_counter", brokenIceVirusCounterAdded: 1, remainingCounters: 1, targetCardDefinitionId: 491 },
      ]) {
        const combined = { ...plain, publicPayload: { ...plain.publicPayload, ...step } };
        const before = view.show(plain);
        if (step.abilityId === "broken_ice_virus_counter") {
          expect(() => view.show(combined)).toThrow(/^chronicle_fort_virus_counter_receipt_missing$/);
          continue;
        }
        const after = view.show(combined);
        expect(after.title.startsWith(before.title + " ")).toBe(true);
        expect(after.title).toContain(step.targetCardDefinitionId ? testCardTitle(491, lang) : "2");
        expect(after.cardDefinitionId).toBe(before.cardDefinitionId);
        expect(after.category).toBe(before.category);
        const subject = view.translate(side === "runner" ? "actor.you" : "actor.runner");
        const prefix = view.translate("details.compactForSide", { subject, result: "" });
        const inTurn = formatChronicleEvent(combined, side, {
          cardPresentationsById: view.cardPresentationsById, translate: view.translate,
          turnSide: "runner", omitTurnActorPrefix: true,
        });
        expect(inTurn.title).not.toContain(prefix);
        if (stolen) {
          const access = { ...plain, eventId: 1, type: "access_card",
            publicPayload: { ...plain.publicPayload, actionType: "access_card" } };
          const prefix = view.render([access, plain], "full");
          const panel = view.render([access, combined], "full");
          const points = view.translate("details.agendaPoints", { amount: 1 });
          const marker = after.title.slice(before.title.length).trim();
          expect(prefix).toContain(points);
          expect(panel).toContain(points);
          expect(panel.indexOf(marker)).toBeGreaterThan(panel.indexOf(points));
        }
      }
    }
  }
});

it.each([[373, 1], [1054, 1], [1054, 0]])(
  "shows the payout before tag prevention with %i and %i credits", (card, credits) => {
    const { ended, offered } = twoEndTurnSources([card], credits);
    checkPublicSequence(ended, [offered], ([first], view, locale) => {
      const t = view.translate;
      const payout = t("details.endTurnPayout", { source: testCardTitle(374, locale), amount: 2, count: 2 });
      const cause = testCardTitle(545, locale);
      const source = testCardTitle(1054, locale);
      const prevention = card === 373 ? t("details.tagPreventionOpened", { source: cause, amount: 1 })
        : credits ? t("details.tagShieldOpened", { source, incoming: 1, price: 1 })
        : t("details.tagShieldResolved", { source, paid: 0, passed: 0, avoided: 1 });
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = view.render([first!], mode);
        expect(panel.split(prevention)).toHaveLength(credits ? 2 : 3);
        expect(panel.lastIndexOf(prevention)).toBeLessThan(panel.indexOf(payout));
      }
    });
  },
);

it("keeps the existing own credit cue beside independent end-turn tag results", () => {
  const { ended, after } = endWithReporters(1, true, []);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.runner.credits - ended.runner.credits).toBe(2);
  checkPublicSequence(ended, [after], ([event], view, _locale, side) => {
    if (side === "observer") return;
    const input = {
      viewerSide: side, playerView: getPlayerView(after, side), events: [event!],
      translate: view.translate,
      contextByEventId: { [event!.eventId]: { cardPresentationsById: view.cardPresentationsById } },
      includeOwnCreditChanges: true, includeAutomaticEffectCues: true,
    };
    const result = deriveEventPresentation(input, { actionCuesEnabled: true, matchEnded: false });
    expect(result.cues.flatMap(cue => cue.creditChanges ?? [])).toEqual(
      side === "runner" ? event!.publicPayload.creditChanges : [],
    );
    for (const cue of result.cues.filter(cueOwnsAction)) {
      expect(cue.iconBadge).toBeUndefined();
      expect(cue.actionUse).toBeUndefined();
      expect(cue.sound).not.toBe("gain_tag");
    }
    const tagResults = event!.publicPayload.resolvedEffects!.filter(effect => effect.kind === "add_tags");
    const sources = deriveOpponentActionCues(input).filter(cue => cue.sound === "gain_tag");
    expect(sources).toHaveLength(tagResults.length);
    expect(sources.every(cue => !cueOwnsAction(cue))).toBe(true);
    expect(result.cues.filter(cue => cue.sound === "gain_tag")).toHaveLength(0);
    const sounds = confirmedEventSounds(event!, result.actionSound(event!));
    expect(sounds.filter(cue => cue.sound === "gain_tag")).toHaveLength(tagResults.length);
    expect(sounds.filter(cue => cue.sound === "credit")).toHaveLength(1);
    expect(resourceEffectSounds(event!).filter(cue => cue.sound === "credit")).toEqual([{ sound: "credit", soundCount: 1 }]);
  });
});

it("adds both direct tags in a single action without a prevention question", () => {
  // Actual pure handoff: no pending question or independent result, even
  // when the local user explicitly includes their own actions.
  const pureBefore=runWithRig([]);
  const pureAfter=apply(pureBefore,"runner",a=>a.type==="end_turn");
  checkPublicSequence(pureBefore,[pureAfter],([event],view,_locale,side)=>{
    if(side==="observer") return;
    const input={viewerSide:side,playerView:getPlayerView(pureAfter,side),events:[event!],translate:view.translate,contextByEventId:{[event!.eventId]:{cardPresentationsById:view.cardPresentationsById}},includeOwnActions:true,includeAutomaticEffectCues:true};
    for(const actionCuesEnabled of [true,false]) {
      const result=deriveEventPresentation(input,{actionCuesEnabled,matchEnded:false});
      expect(result.cues).toHaveLength(0);expect(result.actionSound(event!)).toBeUndefined();
    }
  });
  const { ended, offered } = twoEndTurnSources([], 2);
  expect(offered.pendingChoice).toBeFalsy();
  checkPublicSequence(ended, [offered], ([event], view, locale, side) => {
    expect(event!.publicPayload).toMatchObject({
      tagsAdded: 2, runnerTagsAfter: 3,
      resolvedEffects: [
        { kind: "gain_credits", sourceDefinitionId: 374 },
        { kind: "add_tags", runnerTagsAfter: 2, amount: 1 },
        { kind: "add_tags", runnerTagsAfter: 3, amount: 1 },
      ],
    });
    expect(view.render([event!], "simple").split(testCardTitle(545, locale))).toHaveLength(3);
    if(side!=="observer") checkEndTurnTagCues(offered,event!,view,side);
  });
});

function checkEndTurnTagCues(state: ReturnType<typeof runWithRig>, event: PublicGameEvent, view: ReturnType<typeof presentation>, side: Side) {
  const playerView=getPlayerView(state,side), {translate,cardPresentationsById}=view;
  const contextByEventId={ [event.eventId]:{cardPresentationsById} };
  const items=formatChronicleEffectItems(event,side,cardPresentationsById,translate,{eventItemSuppressed:false});
  const receipts=(event.publicPayload.resolvedEffects??[]).filter(effect=>effect.visibility==="public"&&(effect.kind==="add_tags"||effect.kind==="tag_prevention"&&effect.tagPrevention?.kind!=="one_shot_granted"));
  const tagCount=receipts.filter(e=>e.kind==="add_tags").length;
  const input={viewerSide:side,playerView,events:[event],translate,contextByEventId,includeAutomaticEffectCues:true};
  for(const actionCuesEnabled of [true,false]) {
    const result=deriveEventPresentation(input,{actionCuesEnabled,matchEnded:false});
    const sounds = confirmedEventSounds(event, result.actionSound(event));
    expect(result.cues.some(cue => cue.sound === "gain_tag" || cue.sound === "shield")).toBe(false);
    expect(sounds.filter(cue => cue.sound === "gain_tag").map(cue => cue.soundCount))
      .toEqual(Array(tagCount).fill(1));
    if (receipts.some(effect => effect.tagPrevention?.kind === "automatic" ||
        effect.tagPrevention?.kind === "one_shot_consumed"))
      expect(sounds.filter(cue => cue.sound === "shield")).toHaveLength(tagCount ? 0 : 1);
    const handoff = sounds.findIndex(cue => cue.sound === "corp_turn" || cue.sound === "runner_turn");
    if (handoff >= 0)
      expect(sounds.slice(handoff).some(cue => cue.sound === "gain_tag" || cue.sound === "shield")).toBe(false);
    if(actionCuesEnabled) {
      const independent=result.cues.filter(c=>!cueOwnsAction(c));
      for(const effect of receipts) {
        const item=items.find(i=>i.id===`${event.eventId}:effect:${effect.effectId}`)!;
        expect(independent.filter(c=>c.cueId.endsWith(`:effect:${item.id}`))).toEqual([expect.objectContaining({title:item.title,actor:effect.kind==="add_tags"||effect.tagPrevention?.kind!=="corp_choice"?"runner":"corp"})]);
        const cue=independent.find(c=>c.cueId.endsWith(`:effect:${item.id}`))!;
        expect(cue.relatedCard).toBeUndefined();expect(cue.creditChanges).toBeUndefined();expect(cue.actionUse).toBeUndefined();
        if(effect.kind==="tag_prevention") {expect(cue.iconBadge).toBeUndefined();expect(cue.sound).not.toBe("gain_tag");}
      }
      if(event.publicPayload.actionType==="end_turn"&&!state.pendingChoice) expect(result.cues.filter(cueOwnsAction)).toHaveLength(0);
      expect(new Set(result.cues.map(c=>c.cueId)).size).toBe(result.cues.length);
    }
  }
  const stale=deriveEventPresentation({...input,lastPresentedEventId:event.eventId},{actionCuesEnabled:true,matchEnded:false});
  expect(stale.cues).toHaveLength(0);
  const duplicate=actionCueWindow([event,JSON.parse(JSON.stringify(event))],undefined);
  expect(duplicate.newEvents).toEqual([]);
  const arrived=actionCueWindow([event],null);
  expect(arrived.newEvents).toEqual([event]);
  expect(actionCueWindow([event,JSON.parse(JSON.stringify(event))],arrived.latest).newEvents).toEqual([]);
  const withoutAutomatic=deriveOpponentActionCues({...input,includeAutomaticEffectCues:false});
  for(const receipt of receipts.filter(e=>e.tagPrevention?.kind==="automatic"||e.tagPrevention?.kind==="one_shot_consumed"))
    expect(withoutAutomatic.some(c=>c.cueId.endsWith(`:effect:${event.eventId}:effect:${receipt.effectId}`))).toBe(false);
  if(event.publicPayload.resolvedEffects?.some(e=>e.kind==="gain_credits"&&e.reason==="field_reporter_end_turn_payout"))
    expect(resourceEffectSounds(event).filter(c=>c.sound==="credit")).toEqual([{sound:"credit",soundCount:1}]);
  if(side==="corp"&&receipts.length>1) {
    const malformed=structuredClone(event);
    const target=malformed.publicPayload.resolvedEffects!.find(e=>e.effectId===receipts[0]!.effectId)!;
    malformed.publicPayload.resolvedEffects!.push(structuredClone(target));
    expect(()=>deriveOpponentActionCues({...input,events:[malformed]})).toThrow();
    const missingTitle=structuredClone(event);
    const receipt=missingTitle.publicPayload.resolvedEffects!.find(e=>e.effectId===receipts[0]!.effectId)!;
    if(receipt.tagPrevention?.kind==="one_shot_consumed"||receipt.tagPrevention?.kind==="automatic"||receipt.tagPrevention?.kind==="corp_choice") receipt.tagPrevention.shieldDefinitionId=9999;
    else {receipt.sourceDefinitionId=9999;receipt.sourceTitle="unbound stale public title";}
    expect(()=>deriveOpponentActionCues({...input,events:[missingTitle]})).toThrow();
    const muted=deriveEventPresentation({...input,events:[missingTitle]},{actionCuesEnabled:false,matchEnded:false});
    expect(()=>muted.actionSound(missingTitle)).toThrow();
    const missingIdentity=structuredClone(event);
    for(const invalid of missingIdentity.publicPayload.resolvedEffects!.filter(e=>receipts.some(r=>r.effectId===e.effectId))) Object.assign(invalid,{effectId:null});
    const silent=deriveEventPresentation({...input,events:[missingIdentity]},{actionCuesEnabled:false,matchEnded:false});
    expect(()=>silent.actionSound(missingIdentity)).toThrow("chronicle_turn_end_tag_effect_id_invalid");
  }
}

it("keeps the first decision, received tag and next Runner offer in that order", () => {
  const { ended, offered } = twoEndTurnSources([373], 2);
  const pass = applyChoice(offered, "runner", "pass");
  const passAgain = applyChoice(pass, "runner", "pass");
  const use = applyChoice(offered, "runner", offered.pendingChoice!.options.find(o => o.id !== "pass")!.id);
  expect([pass, passAgain, use].map(s => s.runner.tags)).toEqual([2, 3, 2]);
  expect(pass.pendingChoice?.side).toBe("runner");
  expect(use.pendingChoice).toBeFalsy();
  checkPublicSequence(ended, [pass, passAgain, use], ([first, last, used], view, locale, side) => {
    if(side!=="observer") for(const [state,event] of [[pass,first!],[passAgain,last!],[use,used!]] as const) checkEndTurnTagCues(state,event,view,side);
    expect(first!.publicPayload).toMatchObject({
      eventModificationDecision: "pass",
      resolvedEffects: [
        { kind: "add_tags", amount: 1, runnerTagsAfter: 2 },
        { kind: "tag_prevention", sourceDefinitionId: 545, amount: 1, tagPrevention: { kind: "runner_choice" } },
      ],
    });
    const text = view.render([first!], "simple");
    const source = testCardTitle(545, locale);
    const question = view.translate("details.tagPreventionOpened", { source, amount: 1 });
    expect(text.split(question)).toHaveLength(2);
    // The panel renders newest first, the ordered public receipts above run forward.
    expect(text.indexOf(question)).toBeLessThan(text.lastIndexOf(source));
    expect(text).not.toContain(testCardTitle(373, locale));
    for (const e of [last!, used!]) {
      expect(view.render([e], "simple")).not.toContain(question);
      expect(e.publicPayload.resolvedEffects).toMatchObject([{ kind: "add_tags", sourceDefinitionId: 545, amount: 1 }]);
    }
  });
});

it.each([0, 1, 2])("preserves separate shield payments, offers and automatic avoidance with %i credits", credits => {
  const { ended, offered } = twoEndTurnSources([1054], credits);
  const first = credits ? applyChoice(offered, "corp", "buy_through_1") : offered;
  const last = credits === 2 ? applyChoice(first, "corp", "buy_through_1") : first;
  const declined = credits && applyChoice(offered, "corp", "buy_through_0");
  expect(first.pendingChoice?.side).toBe(credits === 2 ? "corp" : undefined);
  expect(last.runner.tags).toBe(1 + credits);
  expect(last.corp.credits).toBe(0);
  checkPublicSequence(ended, declined ? [first, declined, last] : [first], ([paid, pass, final], view, locale, side) => {
    if(side!=="observer") {
      checkEndTurnTagCues(first,paid!,view,side);
      if(declined&&pass) checkEndTurnTagCues(declined,pass,view,side);
      if(final) checkEndTurnTagCues(last,final,view,side);
    }
    const source = testCardTitle(1054, locale);
    const cause = testCardTitle(545, locale);
    const t = view.translate;
    const window = t("details.tagShieldOpened", { source, incoming: 1, price: 1 });
    const receipt = t("details.tagShieldResolved", { source, paid: 1, passed: 1, avoided: 0 });
    const avoided = t("details.tagShieldResolved", { source, paid: 0, passed: 0, avoided: 1 });
    const text = view.render([paid!], "simple");
    expect(paid!.publicPayload.tagsAdded).toBe(credits ? 1 : 0);
    if (credits) expect(paid!.publicPayload).toMatchObject({
      eventModificationCauseDefinitionId: 545, tagShieldDefinitionId: 1054, tagShieldCreditsPaid: 1,
    });
    const avoidance = { kind: "automatic", shieldDefinitionId: 1054 };
    expect(paid!.publicPayload.resolvedEffects?.at(-1)).toMatchObject({
      kind: "tag_prevention", visibility: "public", sourceDefinitionId: 545, amount: 1,
      tagPrevention: credits === 2 ? { kind: "corp_choice", shieldDefinitionId: 1054, price: 1 } : avoidance,
    });
    if (!credits) expect(paid!.publicPayload.resolvedEffects).toMatchObject([
      { kind: "gain_credits", sourceDefinitionId: 374 },
      { kind: "tag_prevention", tagPrevention: avoidance },
      { kind: "tag_prevention", tagPrevention: avoidance },
    ]);
    expect(text.split(receipt)).toHaveLength(credits ? 2 : 1);
    expect(text.split(window)).toHaveLength(credits === 2 ? 2 : 1);
    expect(text.split(avoided)).toHaveLength(3 - credits);
    expect(text).toContain(cause);
    if (credits) expect(text.indexOf(credits === 2 ? window : avoided)).toBeLessThan(text.indexOf(receipt));
    if (pass) {
      const next = view.render([pass], "simple");
      expect(next).toContain(avoided);
      expect(next).toContain(window);
      expect(next.indexOf(window)).toBeLessThan(next.indexOf(avoided));
      expect(next).toContain(cause);
    }
    if (final) expect(view.render([final], "simple")).not.toContain(window);
  });
});

it.each([1, 2])("preserves separate native one-shot grants and two Foundation tag sources (%i grants)", grants => {
  const { ended, offered, grantStart, grantStates, grantIds } = twoEndTurnSources([], 2, grants);
  expect(grantIds).toHaveLength(grants);
  expect(new Set(grantIds).size).toBe(grants);
  expect(ended.runnerTagAvoidance?.grants.map(g => g.sourceCardInstanceId)).toEqual(grantIds);
  expect(offered.runnerTagAvoidance?.grants).toEqual([]);
  expect(offered.runner.tags).toBe(2-grants);
  expect(offered.pendingChoice).toBeUndefined();
  checkPublicSequence(grantStart, grantStates, (events, view, locale, side) => {
    const receipts = events.map(e => e.publicPayload.resolvedEffects?.find(f=>f.tagPrevention?.kind==="one_shot_granted")!);
    expect(receipts.map(r=>r.tagPrevention)).toEqual(grantIds.map((_,i)=>expect.objectContaining({kind:"one_shot_granted", remaining:i+1})));
    expect(new Set(receipts.map(r=>r.tagPrevention && "grantId" in r.tagPrevention ? r.tagPrevention.grantId : undefined)).size).toBe(grants);
    for(const id of grantIds) expect(JSON.stringify(receipts)).not.toContain(id);
    events.forEach((event,i)=>{
      const result = formatChronicleEffectItems(event,side,view.cardPresentationsById,view.translate,{eventItemSuppressed:false});
      const title=view.translate("details.tagAvoidanceGranted",{source:testCardTitle(328,locale),remaining:i+1});
      expect(result.find(item=>item.id===`${event.eventId}:effect:${receipts[i]!.effectId}`)).toMatchObject({title,cardDefinitionId:328,visibility:"public",actor:"runner"});
      for(const mode of ["simple","full"] as const)expect(view.render([event],mode).split(title)).toHaveLength(2);
      if(side==="runner"&&locale==="de"){
        const damaged=structuredClone(event);
        const invalid=damaged.publicPayload.resolvedEffects!.find(f=>f.effectId===receipts[i]!.effectId)!;
        if(invalid.tagPrevention?.kind==="one_shot_granted") invalid.tagPrevention.remaining=-1;
        expect(()=>formatChronicleEffectItems(damaged,side,view.cardPresentationsById,view.translate,{eventItemSuppressed:false})).toThrow("chronicle_tag_avoidance_unbound");
      }

    });

  });
  const granted = ended.eventLog.filter(e=>e.publicPayload.resolvedEffects?.some(f=>f.tagPrevention?.kind==="one_shot_granted")).flatMap(e=>e.publicPayload.resolvedEffects?.filter(f=>f.tagPrevention?.kind==="one_shot_granted")??[]);
  checkPublicSequence(ended,[offered],([event],view,locale,side)=>{
    if(side!=="observer") checkEndTurnTagCues(offered,event!,view,side);
    const effects = event!.publicPayload.resolvedEffects!;
    expect(effects.map(e=>e.kind)).toEqual(["gain_credits", "tag_prevention", grants===1?"add_tags":"tag_prevention"]);
    const prevented=effects.filter(e=>e.tagPrevention?.kind==="one_shot_consumed");
    expect(prevented.map(e=>e.tagPrevention)).toEqual(granted.map((e,i)=>expect.objectContaining({kind:"one_shot_consumed",shieldDefinitionId:328,remaining:grants-i-1,grantId:(e.tagPrevention as {grantId:string}).grantId})));
    expect(prevented.every(e=>e.sourceDefinitionId===545&&e.side==="runner"&&e.amount===1)).toBe(true);
    for(const id of grantIds) expect(JSON.stringify(prevented)).not.toContain(id);
    const items = formatChronicleEffectItems(event!,side,view.cardPresentationsById,view.translate,{eventItemSuppressed:false});
    prevented.forEach((effect,i)=>{
      const title=`${testCardTitle(545,locale)} · ${view.translate("details.tagAvoidanceConsumed",{source:testCardTitle(328,locale),remaining:grants-i-1})}`;
      expect(items.find(item=>item.id===`${event!.eventId}:effect:${effect.effectId}`)).toMatchObject({title,visibility:"public",cardDefinitionId:328,actor:"runner"});
      const payout=view.translate("details.endTurnPayout",{source:testCardTitle(374,locale),amount:2,count:2});
      for(const mode of ["simple","full"] as const){
        const panel=view.render([event!],mode);
        expect(panel.split(title)).toHaveLength(2);
        expect(panel.indexOf(title)).toBeLessThan(panel.indexOf(payout));
      }
    });

  });
});

it("preserves a native one-shot grant until a Corp shielded tag is actually paid through",()=>{
  const { ended, offered, grantIds }=twoEndTurnSources([1054],2,1);
  expect(offered.pendingChoice?.side).toBe("corp");
  expect(offered.runnerTagAvoidance?.grants).toHaveLength(1);
  const passed=applyChoice(JSON.parse(JSON.stringify(offered)),"corp","buy_through_0");
  expect(passed.runnerTagAvoidance?.grants).toHaveLength(1);
  expect(passed.corp.credits).toBe(2);
  expect(passed.pendingChoice?.side).toBe("corp");
  const paidAfterPass=applyChoice(JSON.parse(JSON.stringify(passed)),"corp","buy_through_1");
  expect(paidAfterPass.runnerTagAvoidance?.grants).toEqual([]);
  expect(paidAfterPass.corp.credits).toBe(1);
  expect(paidAfterPass.runner.tags).toBe(0);
  expect(paidAfterPass.pendingChoice).toBeUndefined();
  const paidFirst=applyChoice(JSON.parse(JSON.stringify(offered)),"corp","buy_through_1");
  expect(paidFirst.runnerTagAvoidance?.grants).toEqual([]);
  expect(paidFirst.corp.credits).toBe(1);
  expect(paidFirst.pendingChoice?.side).toBe("corp");
  const paidBoth=applyChoice(JSON.parse(JSON.stringify(paidFirst)),"corp","buy_through_1");
  expect(paidBoth.runner.tags).toBe(1);
  expect(paidBoth.corp.credits).toBe(0);
  expect(paidBoth.pendingChoice).toBeUndefined();
  expect(paidBoth.activeSide).toBe("corp");
  const {ended:zeroEnded, offered:zero}=twoEndTurnSources([1054],0,1);
  expect(zero.runnerTagAvoidance?.grants).toHaveLength(1);
  expect(zero.runner.tags).toBe(0);
  expect(zero.pendingChoice).toBeUndefined();
  const consume=(e:PublicGameEvent)=>e.publicPayload.resolvedEffects?.filter(f=>f.tagPrevention?.kind==="one_shot_consumed")??[];
  checkPublicSequence(ended,[offered,passed,paidAfterPass,paidFirst,paidBoth],([open,skip,paid,first,last],view,locale,side)=>{
    if(side!=="observer") for(const [state,event] of [[offered,open!],[passed,skip!],[paidAfterPass,paid!],[paidFirst,first!],[paidBoth,last!]] as const) checkEndTurnTagCues(state,event,view,side);
    expect(consume(open!)).toHaveLength(0);
    expect(consume(skip!)).toHaveLength(0);
    for(const event of [open!,skip!]){
      const title=view.translate("details.tagAvoidanceConsumed",{source:testCardTitle(328,locale),remaining:0});
      for(const mode of ["simple","full"] as const)expect(view.render([event],mode)).not.toContain(title);
    }

    for(const e of [paid!,first!]){
      expect(e.publicPayload.tagShieldCreditsPaid).toBe(1);
      expect(consume(e)).toEqual([expect.objectContaining({sourceDefinitionId:545,amount:1,side:"runner",tagPrevention:expect.objectContaining({kind:"one_shot_consumed",shieldDefinitionId:328,remaining:0})})]);
      expect(JSON.stringify(consume(e))).not.toContain(grantIds[0]);
      const items=formatChronicleEffectItems(e,side,view.cardPresentationsById,view.translate,{eventItemSuppressed:false});
      const title=`${testCardTitle(545,locale)} · ${view.translate("details.tagAvoidanceConsumed",{source:testCardTitle(328,locale),remaining:0})}`;
      const payment=view.translate("details.tagShieldResolved",{source:testCardTitle(1054,locale),paid:1,passed:1,avoided:0});
      expect(items.find(item=>item.id===`${e.eventId}:effect:${consume(e)[0]!.effectId}`)).toMatchObject({title,actor:"runner",cardDefinitionId:328});
      for(const mode of ["simple","full"] as const){
        const panel=view.render([e],mode);
        expect(panel.split(title)).toHaveLength(2);
        expect(panel.split(payment)).toHaveLength(2);
      }

    }
    expect(consume(last!)).toHaveLength(0);
  });
  checkPublicSequence(zeroEnded,[zero],([e])=>expect(consume(e!)).toHaveLength(0));
  const offer=getLegalActions(offered,"corp").find(a=>a.type==="resolve_choice")!;
  for(const damage of [
    (s:typeof offered)=>{s.runnerTagAvoidance!.grants[0]!.sourceCardInstanceId="missing";},
    (s:typeof offered)=>{s.runnerTagAvoidance!.grants[0]!.grantedAtStateVersion=s.stateVersion+1;},
    (s:typeof offered)=>{s.runnerTagAvoidance!.grants[0]!.controller="corp";},
    (s:typeof offered)=>{s.runnerTagAvoidance!.lastGrantOrdinal+=1;},
    (s:typeof offered)=>{s.imminentEvent!.payload.source="unbound-tag-cause";},
    (s:typeof offered)=>{delete s.runnerTagAvoidance; Reflect.set(s,"runnerTagAvoidanceCredits",1);},
  ]){
    for(const option of ["buy_through_0","buy_through_1"]){
      const damaged=structuredClone(offered);damage(damaged);
      const before=hashState(damaged);
      const result=applyAction(damaged,{matchId:damaged.matchId,side:"corp",actionId:offer.actionId,clientKnownStateVersion:damaged.stateVersion,selectedChoices:{choiceId:damaged.pendingChoice!.choiceId,selectedOptionIds:[option]}});
      expect(result.ok).toBe(false);
      if(!result.ok)expect(result.error.message).toMatch(/runner_tag_avoidance_|tag_continuation_cause_unbound/);
      expect(hashState(damaged)).toBe(before);
      expect(damaged.corp.credits).toBe(2);
    }
  }
});

it("distinguishes a Runner choice on the paid tag from the next installation", () => {
  const { ended, offered } = twoEndTurnSources([1054, 373], 1);
  const paid = applyChoice(offered, "corp", "buy_through_1");
  const pass = applyChoice(paid, "runner", "pass");
  const used = applyChoice(paid, "runner", paid.pendingChoice!.options.find(o => o.id !== "pass")!.id);
  expect([paid, pass, used].map(s => s.runner.tags)).toEqual([1, 2, 1]);
  checkPublicSequence(ended, [paid, pass, used], ([question, declined, protectedEvent], view, locale) => {
    const source = testCardTitle(1054, locale);
    const t = view.translate;
    const window = t("details.tagPreventionOpened", { source: testCardTitle(545, locale), amount: 1 });
    const text = view.render([question!], "simple");
    expect(text.split(window)).toHaveLength(2);
    expect(text).toContain(t("details.tagShieldResolved", { source, paid: 1, passed: 1, avoided: 0 }));
    expect(text).not.toContain(testCardTitle(373, locale));
    for (const e of [declined!, protectedEvent!]) {
      expect(e.publicPayload.tagShieldDefinitionId).toBeUndefined();
      expect(publicChronicleCardDefinitionIds(e)).toContain(1054);
      for (const mode of ["simple", "medium", "full"] as const) {
        const result = view.render([e], mode);
        expect(result).not.toContain(window);
        expect(result).toContain(t("details.tagShieldResolved", { source, paid: 0, passed: 0, avoided: 1 }));
        const links = [...view.renderMarkup([e], mode).matchAll(/<button class="chronicleCardName[^>]*>([^<]+)<\/button>/g)];
        expect(links.map(match => match[1])).toContain(source);
      }
    }
  });
});

it.each([1, 2].flatMap(copies => [false, true].map(tag => ({ copies, tag }))))(
  "keeps the run roll, the exact bypass and the end-turn payout on their own events (copies $copies, tag $tag)", ({ copies, tag }) => {
  const { start, run, passed, ended, after } = endWithReporters(copies, tag);
  const roll = Math.floor(run.randomDrawRecords.at(-1)!.value * 6) + 1;
  expect(run.run?.runStartRandomStrength).toBe(roll);
  expect(after.runner.credits - ended.runner.credits).toBe(2 * copies);
  expect(after.runner.coreDamage - ended.runner.coreDamage).toBe(copies - 1);
  expect(after.runner.tags - ended.runner.tags).toBe(tag ? 1 : 0);
  const replay = replayEvents(start, after.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  const cards = listPublicCardViews();
  for (const side of ["corp", "runner", "observer"] as const) {
    const last = (state: typeof run) => side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(state.eventLog.at(-1)!))
      : getPlayerView(state, side).publicEvents.at(-1)!;
    const events = [last(run), last(passed), last(after)];
    expect(events[1]!.publicPayload).toMatchObject({ passedIcePosition: 2, runStartBypassPassedIceDefinitionId: 589 });
    expect(events[2]!.publicPayload).toMatchObject({
      corpRezzedIceThisTurnCount: 2, gainedCredits: 2 * copies,
      resolvedEffects: [
        { sourceDefinitionId: 374, amount: 2 * copies, rezzedIcePayout: { iceCount: 2, sourceCount: copies } },
        ...(copies === 2 ? [{ sourceDefinitionId: 383, kind: "damage", amount: 1 }] : []),
        ...(tag ? [{ sourceDefinitionId: 545, kind: "add_tags", amount: 1, runnerTagsAfter: 2 }] : []),
      ],
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const t = ui.translate;
      const name = (id: number) => ui.cardPresentationsById[id]!.title;
      const items = events.flatMap(event => withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, t, { runGroupServerId: "rd" }));
      expect(items.map(i => i.cardDefinitionId)).toEqual([214, 306, 374, ...(copies === 2 ? [383] : []), ...(tag ? [545] : [])]);
      if (tag) {
        expect(items.at(-1)?.impact).toEqual({ kind: "tag_gain", amount: 1 });
        expect(items.at(-1)?.chips).toContain(t("effect.tagsCurrentChip", { amount: 2 }));
      }
      expect(items[0]?.title).toContain(name(214));
      expect(items[0]?.title).toContain(String(roll));
      expect(items[1]?.title).toContain(t("details.numberedNamedIce", { number: 2, ice: name(589) }));
      for (const runGroupServerId of [null, "hq"]) {
        const [separate] = withChroniclePresentationForTest(events[1]!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, t, { runGroupServerId });
        expect(separate?.title).toContain(t("details.namedIcePosition", {
          card: name(589), server: t("server.rd"), position: 2,
        }));
      }
      for (const item of items.slice(0, 2)) {
        expect(item.groupLabel).toBe(t("group.run", { server: t("server.rd") }));
        expect(item.chips).not.toContain(t("server.rd"));
      }
      const payout = t("details.endTurnPayout", {
        source: name(374) + (copies === 2 ? " (×2)" : ""), count: 2, amount: 2 * copies,
      });
      expect(items[2]?.title).toBe(payout);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render(events, mode);
        for (const id of [214, 306, 589, 374]) expect(panel).toContain(name(id));
        if (copies === 2) expect(panel).toContain(name(383));
        if (tag) expect(panel).toContain(name(545));
        expect(panel.split(payout), panel).toHaveLength(2);
      }
    }
  }
});

it.each([
  { count: 0, shield: false }, { count: 1, shield: false },
  { count: 2, shield: false }, { count: 2, shield: true },
])("distinguishes the archived source from $count other Corp cards on access (shield $shield)", ({ count, shield }) => {
  const deck = DEMO_DECKS.demo_corp_001;
  const runner = DEMO_DECKS.demo_runner_001;
  const setup = createGameAfterSetup({
    seed: "classic-08-self-destruct",
    corpDeck: { ...deck, cards: [...deck.cards, ...[26, 606, 561].map(id => ({ id, quantity: 1 }))] },
    runnerDeck: { ...runner, cards: [...runner.cards, { id: 273, quantity: 1 }] },
  });
  const start = toRunnerTurnFromCorpMain(apply(setup, "corp", a => a.type === "mandatory_draw"));
  if (shield) installRunnerProgramForTest(start, 273);
  const self = putCorpRootInRemote(start, 26);
  Object.assign(start.cardInstances[self]!, { faceup: true, rezzed: true });
  const others = [606, 561].slice(0, count).map(id => putCorpRootInRemote(start, id));
  const run = apply(start, "runner", a => a.type === "start_run" && a.payload?.serverId === "r1");
  const access = apply(passRootRezWindowBeforeAccessIfOpen(run), "runner", a => a.type === "access_card");
  const after = applyChoice(access, "corp", "use");
  expect(after.corp.archives).toEqual(expect.arrayContaining([self, ...others]));
  expect(start.runner.grip.length - after.runner.grip.length).toBe(shield ? 0 : count);
  const replay = replayEvents(start, after.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  const cards = listPublicCardViews();
  for (const side of ["corp", "runner", "observer"] as const) {
    const event = side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(after.eventLog.at(-1)!))
      : getPlayerView(after, side).publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({ selfDestructTrashedCount: count, damageAmount: count });
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const source = ui.cardPresentationsById[26]!.title;
      const archived = ui.translate("details.accessCorpCardsArchived", { source, count });
      const prompt = ui.translate("details.damagePreventionOpened", {
        source, amount: count, damage: ui.translate("damageType.net"), sources: ui.cardPresentationsById[273]!.title,
      });
      const title = shield ? `${archived} · ${prompt}` : archived;
      const main = ui.show(event);
      expect(main).toMatchObject({ visibility: "public", cardDefinitionId: 26, title });
      const items = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, ui.translate);
      expect(items).toHaveLength(count && !shield ? 1 : 0);
      if (count && !shield) expect(items[0]).toMatchObject({
        impact: { kind: "access_damage" }, cardDefinitionId: 26,
        description: ui.translate("details.damageCardsTrashed", { count }),
      });
      if (locale === "de")
        expect(formatChronicleEvent(event, side, { cardPresentationsById: ui.cardPresentationsById })).toEqual(main);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        expect(panel.split(title), panel).toHaveLength(2);
        for (const id of [606, 561]) expect(panel).not.toContain(ui.cardPresentationsById[id]!.title);
        if (count) expect(panel.split(ui.translate("damageType.net")), panel).toHaveLength(2);
      }
    }
  }
});

it.each(["de", "en", "fr"] as const)("keeps the same visible choice results in %s", locale => {
  const hidden = [];
  for (const row of corpus.cases) {
    if (row.kind !== "event" || row.payload.actionType !== "resolve_choice") continue;
    const { event } = example(row.id);
    const [item] = render(row.id, locale);
    expect(item!.hasProjectedOutcome, row.name).toBeTypeOf("boolean");
    if (shouldSuppressChronicleEventItem(event, undefined, item!.hasProjectedOutcome)) hidden.push(row.id);
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome)), row.name).toBe(
      shouldSuppressChronicleEventItem(event, undefined, item!.hasProjectedOutcome),
    );
  }
  // Hidden bid, protected effect without a separate result, repeated private look, empty acknowledgement.
  expect(hidden).toEqual([55, 137, 159, 182]);
});

it.each(corpus.cases.filter(row => row.kind === "event" && row.payload.actionType === "resolve_choice").map(row => row.id))("uses the same German choice receipt directly and in the panel for %i", id => {
  const { event, row } = example(id);
  const cardPresentationsById = { ...chronicleCorpusTitles("de"), ...catalogs[row.catalog] };
  for (const side of ["corp", "runner", "observer"] as const) {
    const direct = formatChronicleEvent(event, side, { cardPresentationsById });
    const panel = formatChronicleEvent(event, side, { cardPresentationsById, translate: translator("de") });
    expect(direct).toEqual(panel);
    if (id === 192) expect(direct.title).toContain(testCardTitle(491, "de"));
  }
});

it("uses the same German effects for direct callers and the panel", () => {
  const ids: number[] = [];
  for (const row of corpus.cases) {
    if (row.kind !== "effects") continue;
    const { event } = example(row.id);
    ids.push(row.id);
    const cards = { ...chronicleCorpusTitles("de"), ...catalogs[row.catalog] };
    expect(formatChronicleEffectItems(event, row.side as Side, cards, undefined, { eventItemSuppressed: true }), row.name).toEqual(render(row.id, "de"));
  }
  expect(ids).toEqual(expect.arrayContaining([
    48, 61, 138, 139, 164, 171, 191, 208, 231, 330, 390, 391, 404, 408, 409, 416, 421,
  ]));
});

it("keeps Spot Check damage open until Fragment Catcher has been resolved", () => {
  const initial = createGameAfterSetup({
    seed: "spot-guard-1",
    corpDeck: { ...DEMO_DECKS.demo_corp_001, cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1223, quantity: 1 }] },
    runnerDeck: { ...DEMO_DECKS.demo_runner_001, cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 733, quantity: 1 }] },
  });
  const corp = apply(initial, "corp", a => a.type === "mandatory_draw");
  corp.corp.credits = 20;
  putCorpIceOnServer(corp, "rd", 1223);
  const start = toRunnerTurnFromCorpMain(corp);
  start.runner.credits = 20;
  const guard = moveRunnerCardCopyToGrip(start, 733);
  const installed = apply(start, "runner", a => a.type === "install_card" && a.source === guard);
  const run = apply(installed, "runner", a => a.type === "start_run" && a.payload?.serverId === "rd");
  const rez = apply(run, "corp", a => a.type === "rez_ice");
  const opened = apply(rez, "runner", a => a.type === "continue_run");
  expect(opened.imminentEvent?.payload).toMatchObject({ amount: 2, damageType: "net" });
  expect(opened.runner.grip).toEqual(rez.runner.grip);
  const replay = replayEvents(start, opened.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(opened));
  const cards = listPublicCardViews();
  for (const side of ["runner", "corp", "observer"] as const) {
    const event = side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(opened.eventLog.at(-1)!))
      : getPlayerView(opened, side).publicEvents.at(-1)!;
    expect(event.publicPayload.resolvedEffects?.[0]).toMatchObject({
      subroutineType: "random_damage", sourceDefinitionId: 1223, amount: 2,
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const prompt = ui.translate("details.damagePreventionOpened", {
        source: ui.cardPresentationsById[1223]!.title, amount: 2,
        damage: ui.translate("damageType.net"), sources: ui.cardPresentationsById[733]!.title,
      });
      expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, ui.translate)).toEqual([]);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        expect(panel.split(prompt), panel).toHaveLength(2);
      }
    }
  }
});

it.each([4, 1])("shows the native TKO run end and the skipped action with %i available actions", clicks => {
  const start = toRunnerTurn(v193CardReleaseGame("v193-tko-next-action"));
  start.runner.clicks = clicks;
  start.corp.credits = 20;
  putCorpIceOnServer(start, "rd", 483);
  const run = apply(start, "runner", a => a.type === "start_run" && a.payload?.serverId === "rd");
  const rez = apply(run, "corp", a => a.type === "rez_ice");
  const after = apply(rez, "runner", a => a.type === "continue_run");
  expect(after.run).toBeUndefined();
  expect(after.runner.clicks).toBe(clicks === 4 ? 2 : 0);
  expect(after.runnerTurnFlags?.forgoNextActionsPending ?? 0).toBe(clicks === 4 ? 0 : 1);
  const replay = replayEvents(start, after.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  const cards = listPublicCardViews();
  for (const side of ["runner", "corp", "observer"] as const) {
    const read = (state: typeof start) => side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(state.eventLog.at(-1)!))
      : getPlayerView(state, side).publicEvents.at(-1)!;
    const event = read(after);
    expect(read(replay.state)).toEqual(event);
    const [effect] = event.publicPayload.resolvedEffects!;
    expect(effect).toMatchObject({
      kind: "resolve_subroutine", sourceDefinitionId: 483, subroutineIndex: 0,
      subroutineType: "end_the_run_and_runner_forgoes_next_action",
    });
    expect(effect!.runnerForgoneActionOrdinal).toBe(clicks === 4 ? 2 : undefined);
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const source = ui.cardPresentationsById[483]!.title;
      const end = ui.translate("effect.numberedEndRunSubroutine", { source, number: 1 });
      const skipped = clicks === 4
        ? ui.translate("details.runnerForgone", { source, number: 2 })
        : ui.translate("details.runnerForgonePending", { source });
      // Controlled prefix from Maze of Thorns, before the native subroutine.
      const preceded = structuredClone(event);
      preceded.publicPayload.resolvedEffects = [
        { effectId: 0, kind: "run_unbroken_subroutine_damage", visibility: "public", side: "runner",
          sourceDefinitionId: 1130, cardDefinitionId: 483, subroutineIndex: 0, amount: 1,
          cardsTrashed: 1, reason: "damage_applied" },
        { ...effect!, effectId: 1 },
      ];
      const sequence = withChroniclePresentationForTest(preceded, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, ui.translate);
      expect(sequence.map(item => item.cardDefinitionId)).toEqual([1130, 483, 483]);
      expect(sequence.slice(1).map(item => item.title)).toEqual([end, skipped]);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        for (const fact of [end, skipped]) expect(panel.split(fact), panel).toHaveLength(2);
        // The panel displays newest first.
        expect(panel.indexOf(skipped)).toBeLessThan(panel.indexOf(end));
      }
    }
  }
});

describe.each(Object.keys(locales) as Locale[])(
  "chronicle detail corpus in %s",
  (locale) => {
    it.each(corpus.cases)("$id: $name ($kind)", ({ id }) => {
      const items = render(id, locale);
      for (const item of items) {
        if (locale !== "de")
          expect(
            [item.title, item.description, item.groupLabel, ...item.chips].join(
              " ",
            ),
          ).not.toMatch(
            /\b(?:Zug|übrig|gewürfelt|beiseitegelegt|bezahlt|verhindert|aufgelöst|getrasht|Stärke|Schaden|Auswahl|Aktionen)\b/,
          );
        expect(item.title).not.toMatch(/Chronicle\.|\[missing|undefined|NaN/);
        if (item.visibility === "redacted") {
          expect(item.cardDefinitionId).toBeUndefined();
          expect(item.cardTitle).toBeUndefined();
          expect(item.cardText).toBeUndefined();
          expect(item.cardDetailLines).toEqual([]);
        }
      }
    });

    it("keeps unshared forfeits and pay-or-end results private, including price and priority", () => {
      const { event } = example(171);
      const [effect] = event.publicPayload.resolvedEffects!;
      for (const viewer of ["corp", "observer"] as const) {
        for (const translate of locale === "de" ? [undefined, translator(locale)] : [translator(locale)]) {
          const results = [{}, { paidCredits: 2 }, { paidCredits: 0 }].map(patch => {
            event.publicPayload.resolvedEffects = [{
              ...effect!, visibility: "private_to_side", side: "runner", sourceTitle: "Hidden ICE",
              ...("paidCredits" in patch && { subroutineType: "end_the_run_unless_runner_pays", amount: 2, ...patch }),
            }];
            const items = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, {}, translate);
            expect(items).toHaveLength(1);
            expect(items[0]?.visibility).toBe("redacted");
            expect(JSON.stringify(items)).not.toContain("Hidden ICE");
            return items;
          });
          expect(results[1]).toEqual(results[0]);
          expect(results[2]).toEqual(results[0]);
        }
      }
    });

    it("limits the encounter tax, strength and installed program trash to this run (controlled effects)", () => {
      const scope = { de: "diesem Run", en: "this run", fr: "ce piratage" }[locale];
      const target = { de: "installiertes Programm", en: "installed program", fr: "programme installé" }[locale];
      const [tax, strength, trash] = render(171, locale, {
        resolvedEffects: [
          { sourceDefinitionId: 434, subroutineType: "set_run_encounter_tax", amount: 2 },
          { sourceDefinitionId: 437, subroutineType: "set_run_future_strength_bonus", amount: 2 },
          { sourceDefinitionId: 488, subroutineType: "set_run_pass_rezzed_ice_program_trash" },
        ].map((effect, effectId) => ({
          effectId, kind: "resolve_subroutine", visibility: "public", side: "runner", subroutineIndex: 0, ...effect,
        })),
      });
      for (const item of [tax, strength, trash]) expect(item?.title).toContain(scope);
      expect(tax?.title).toContain("2");
      expect(strength?.title).toContain("+2");
      expect(trash?.title).toContain(target);
    });

    it("keeps the number of cards actually trashed by each subroutine", () => {
      const t = translator(locale);
      for (const [id, counts] of [[164, [2, 2]], [166, [3]], [168, [1]]] as const) {
        const items = render(id, locale);
        counts.forEach((count, i) => {
          expect(items[i]?.description).toContain(t("details.damageCardsTrashed", { count }));
        });
      }
      const [miss] = render(165, locale);
      expect(miss?.description).toBeUndefined();
      const [privateHit] = render(166, locale, {
        resolvedEffects: [{ ...example(166).event.publicPayload.resolvedEffects![0],
          visibility: "private_to_side", side: example(166).row.side === "runner" ? "corp" : "runner",
          sourceTitle: "Hidden ICE" }],
      });
      expect(privateHit?.visibility).toBe("redacted");
      expect(privateHit?.description).toBeUndefined();
      expect(JSON.stringify(privateHit)).not.toContain("Hidden ICE");
    });

    it("counts two paying sources separately from the number of ICE rezzed at turn end", () => {
      const payout = example(92).event.publicPayload.resolvedEffects![0]!;
      const two = render(92, locale, { resolvedEffects: [
        { ...payout, rezzedIcePayout: { iceCount: 1, sourceCount: 2 } },
      ] });
      expect(two).toHaveLength(1);
      expect(two[0]?.title).toContain(testCardTitle(374, locale) + " (×2)");
      expect(two[0]?.chips).toContain(translator(locale)("effect.creditsAddedChip", { amount: 2 }));
      expect(render(92, locale, { resolvedEffects: [] })).toEqual([]);
      expect(() => render(92, locale, { resolvedEffects: [{ ...payout, rezzedIcePayout: undefined }] }))
        .toThrow("chronicle_rezzed_ice_payout_unbound");
    });

    it("keeps the trace outcome and the Highlighter access positions", () => {
      const t = translator(locale);
      const [hit] = render(358, locale);
      expect(hit?.cardTitle).toBe(testCardTitle(440, locale));
      expect(hit?.title).toContain(t("details.traceHardwareNone"));
      expect(hit?.title).toContain(t("details.runCreditRepaymentDamage", { amount: 2 }));
      for (const [id, number] of [[417, 1], [418, 2]] as const) {
        const [access] = render(id, locale);
        expect(access?.title).toContain(t("access.cardPosition", { number, total: 3 }));
        expect(access?.description).toContain(
          t("details.highlighterAccess", { counters: 3, number, total: 3 }),
        );
      }
    });

    it("retains the actual choice, rolls and remaining dice", () => {
      const item = render(144, locale)[0]!;
      expect(item.title).toContain("1");
      expect(item.title).toContain("2");
      expect(item.description).toContain("4,5");
      const partial = render(144, locale, {
        randomDiceLoopComplete: false,
        randomDiceLoopRemainingDice: 1,
      })[0]!;
      expect(partial.description).toContain("1");
      expect(partial.description).not.toBe(item.description);
    });

    it("distinguishes failed Blink, all-subroutine breaks and their run outcome", () => {
      const item = render(218, locale)[0]!;
      expect(item.title).toContain("Dropp");
      expect(item.title).toContain("Banpei");
      expect(item.title).toContain(
        ["Run beendet", "ended the run", "piratage terminé"][
          Object.keys(locales).indexOf(locale)
        ],
      );
      const failure = render(217, locale)[0]!;
      expect(failure.title).toContain(testCardTitle(219, locale));
      expect(failure.title).toContain(
        ["nicht gebrochen", "failed to break", "échec de"][
          Object.keys(locales).indexOf(locale)
        ],
      );
      expect(failure.description).toContain("2");
    });

    it("reports Gypsy's revealed cards and the agenda destination", () => {
      const item = render(155, locale)[0]!;
      expect(item.title).toContain("Simple Agenda");
      expect(item.title).toContain(locale === "fr" ? "QG" : "HQ");
      expect(item.description).toContain("Simple Economy Operation");
      expect(item.description).toContain("Simple Barrier ICE");
      expect(item.description).toContain("2");
    });

    it("does not attribute one prevention to two hits or to the damaging ICE", () => {
      const t = translator(locale);
      const [hit] = example(168).event.publicPayload.resolvedEffects!;
      const other = { ...hit!, effectId: 1, subroutineIndex: 1 };
      const plain = (number: number) => t("details.subroutineDamage", {
        source: "Bug Zapper", amount: 1, damage: t("damageType.net"), number,
      });
      const both = render(168, locale, { resolvedEffects: [hit, other] });
      expect(both.map(item => item.title)).toEqual([plain(1), plain(2)]);
      for (const patch of [
        { sourceDefinitionId: 70, title: "Bug Zapper" },
        { originalAmount: 1 },
        { eventModificationCauseDefinitionId: 490 },
        { resolvedEffects: [{ ...hit, preventable: false }] },
      ]) expect(render(168, locale, patch)[0]?.title).toBe(plain(1));
      const [first, second] = render(168, locale, {
        resolvedEffects: [hit, { ...other, preventable: false }],
      });
      expect(first?.title).toBe(render(168, locale)[0]?.title);
      expect(second?.title).toBe(plain(2));
      const bound = render(168, locale, {
        eventModificationCauseDefinitionId: 70,
        resolvedEffects: [hit, { ...other, sourceDefinitionId: 490, sourceTitle: "Wall of Ice" }],
      });
      expect(bound[0]?.title).toBe(first?.title);
      expect(bound[1]?.title).not.toContain("Shield");
    });

    it("assigns original, prevented and final damage to the correct roles", () => {
      const t = translator(locale);
      const [item] = render(168, locale);
      // The fixture is Bug Zapper's first routine: Shield prevents two of
      // three net damage, so the Runner actually suffers one.
      expect(item).toMatchObject({
        visibility: "public",
        category: "danger",
        cardDefinitionId: 70,
        cardTitle: "Bug Zapper",
        title: t("details.subroutinePrevented", {
          source: "Bug Zapper",
          number: 1,
          original: 3,
          prevention: "Shield",
          prevented: 2,
          amount: 1,
          damage: t("damageType.net"),
        }),
      });
    });

    it("distinguishes a redirect, an open choice and a declined redirect", () => {
      const redirected = render(61, locale)[0]!;
      expect(redirected.title).toContain(`${translator(locale)("server.remote")} 1`);
      expect(redirected.title).toContain("2");
      expect(render(63, locale)[0]!.title).not.toBe(redirected.title);
      expect(render(67, locale)[0]!.title).not.toBe(redirected.title);
    });

    it.each([1, 3])(
      "reports %i performed draws when five were planned",
      (amount) => {
        const row = corpus.cases.find((entry) => entry.id === 257)!;
        const item = render(257, locale, {
          drawnCount: amount,
          resolvedEffects: row.payload.resolvedEffects!.map((effect) => ({
            ...effect,
            amount,
          })),
        })[0]!;
        expect(item.title).toContain(String(amount));
        expect(item.title).not.toContain("5");
      },
    );

    it("names cards from the public outcome even without a catalog entry", () => {
      for (const [id, title] of [
        [98, "Bioweapons Engineering"],
        [112, "Worm"],
        [113, "Worm"],
        [151, "Weather-to-Finance Pipe"],
        [252, "Jack 'n' Joe"],
        [340, "Jackhammer"],
      ] as const) {
        const [item] = render(id, locale);
        expect(item!.title, `Case ${id}`).toContain(title);
        expect(item!.title, `Case ${id}`).not.toContain(
          locales[locale].Chronicle.card.unknown,
        );
      }
    });

    it("shows the prevention source and its trash once", () => {
      const source = testCardTitle(373, locale);
      const cause = testCardTitle(525, locale);
      const [item] = render(261, locale);
      expect(item).toMatchObject({
        cardDefinitionId: 373,
        cardTitle: source,
      });
      expect(item!.title.split(cause)).toHaveLength(2);
      expect(item!.title.split(source)).toHaveLength(3);
      const trash = translator(locale)("details.sourceTrashed", { source });
      expect(item!.title.split(trash)).toHaveLength(2);
    });

    it("shows the stack shuffle once", () => {
      const [item] = render(345, locale);
      expect(item!.description).toBe(
        locales[locale].Chronicle.details.stackShuffled,
      );
    });

    it("keeps damage visible without disclosing an unconfirmed access source", () => {
      const { event } = example(416);
      const formats = [render(416, locale)];
      if (locale === "de") formats.push(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", undefined, undefined));
      for (const items of formats) {
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({ visibility: "redacted", category: "danger" });
        expect(items[0]?.title).toContain("1");
        expect(items[0]?.cardDefinitionId).toBeUndefined();
        expect(JSON.stringify(items)).not.toContain("Bel-Digmo");
      }
    });

    it("keeps a private consequence private even if its source was revealed", () => {
      const { event } = example(416, {
        actionType: "access_card", title: "Bel-Digmo Antibody", cardDefinitionId: 112,
        ambushDefinitionId: 112, publicRevealKind: "reveal", damageResolved: true,
      });
      const effect = event.publicPayload.resolvedEffects![0]!;
      for (const viewer of ["corp", "observer"] as const) {
        for (const translate of locale === "de" ? [undefined, translator(locale)] : [translator(locale)]) {
          const results = [1, 7].map(amount => {
            event.publicPayload.resolvedEffects = [{
              ...effect, visibility: "private_to_side", amount, cardsTrashed: amount,
              damageType: amount === 1 ? "net" : "core",
            }];
            return withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, {}, translate);
          });
          expect(results[0]).toEqual(results[1]);
          expect(results[0]).toMatchObject([{ visibility: "redacted", chips: [] }]);
          expect(JSON.stringify(results[0])).not.toContain("Bel-Digmo");
        }
      }
    });

    it("shows the localized Pattel Antibody source with and without installed breakers", () => {
      const cards = listPublicCardViews();
      const source = testCardTitle(126, locale);
      for (const side of ["corp", "runner"] as const) {
        const ui = presentation(cards, locale, side);
        for (const id of [421, 422]) {
          const { event } = example(id);
          const items = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, ui.translate);
          expect(items).toMatchObject([{ title: expect.stringContaining(source) }]);
        }
      }
    });

    it("binds the counter amount to the affected breakers and the public source", () => {
      const { event } = example(421);
      const effect = { ...event.publicPayload.resolvedEffects![0]!, addedCounterAmount: 6,
        sourceDefinitionId: 535, sourceTitle: "Experimental AI" };
      const [item] = render(421, locale, { resolvedEffects: [effect] });
      expect(item!.title).toContain(testCardTitle(535, locale));
      expect(item!.title).toContain("2");
      expect(item!.title).toContain("3");
      expect(item!.title).not.toContain("Pattel");
      expect(() => render(421, locale, { targetCount: 3 }))
        .toThrow("chronicle_breaker_counter_targets_incomplete");
      expect(render(422, locale)[0]!.title).toMatch(/Keine Icebrecher|No icebreakers|Aucun brise-glace/);
    });

    it("requires a real roll and distinguishes a fixed central from a free remote", () => {
      const { event } = example(406);
      const effect = event.publicPayload.resolvedEffects![0]!;
      const fixed = { ...effect, restrictedActionFamily: "start_run", dieRoll: 3 };
      expect(() => render(406, locale, { resolvedEffects: [{ ...effect, dieRoll: 0 }] }))
        .toThrow("chronicle_start_turn_roll_invalid");
      expect(() => render(406, locale, { resolvedEffects: [fixed] }))
        .toThrow("chronicle_forced_run_target_missing");
      const rd = translator(locale)("server.rd");
      expect(render(406, locale, { resolvedEffects: [{ ...fixed, serverId: "rd" }] })[0]!.title).toContain(rd);
      expect(render(406, locale)[0]!.title).not.toContain(rd);
    });

    it("does not turn hidden card identities into public prose", () => {
      for (const id of [399, 400]) {
        const text = JSON.stringify(render(id, locale));
        expect(text).not.toMatch(
          /Secret Region|Runner Secret|Jackhammer|Simple Agenda|secret_region|runner_secret/,
        );
      }
      expect(JSON.stringify(render(404, locale))).not.toContain(
        "runner_grip_secret",
      );
    });

    it("preserves economy, MU, trace locks and installed-target details", () => {
      const cases: Array<[number, string[]]> = [
        [133, ["Simple Decoder", "4/4", "1"]],
        [197, ["Coyote", locales[locale].Chronicle.server.hq, "2"]],
        [215, ["0", "3", "6"]],
        [360, ["2", "1", testCardTitle(537, locale)]],
        [381, ["Garbage", "Highlighter", "2", "1"]],
        [421, ["2", "1", "Pattel"]],
      ];
      for (const [id, facts] of cases)
        for (const fact of facts)
          expect(
            JSON.stringify(render(id, locale)),
            `${id}: ${fact}`,
          ).toContain(fact);
    });
  },
);
