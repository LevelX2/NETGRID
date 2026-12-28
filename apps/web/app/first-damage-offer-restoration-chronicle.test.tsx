import { expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { CHRONICLE_START_SLOTS, projectChronicleSequences, type GameState } from "@netgrid/shared";
import { listPublicCardViews } from "@netgrid/cards/server";
import { ONR_V1_1_2K_RUNNER_DECK, apply, applyChoice, moveRunnerCardCopyToGrip, scoreCorpAgendaForTest, toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { corpDeck, install } from "../../../tests/maintenance-window/anika-pell/fixture";
import { setGripCount } from "../../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { presentation } from "../test-utils/chronicle-run-start";
import { testCardTitle } from "../../../tests/fixtures/card-title";

function fixture(early = false) {
  let state = createGameAfterSetup({
    seed: "first-damage-income-restoration",
    corpDeck: early ? { ...corpDeck, cards: [...corpDeck.cards, { id: 638, quantity: 1 }, { id: 705, quantity: 1 }] } : corpDeck,
    runnerDeck: { ...ONR_V1_1_2K_RUNNER_DECK, cards: [
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(c => ![310, 732].includes(c.id)),
      { id: 310, quantity: 1 }, { id: 732, quantity: 1 },
    ] },
  });
  state = apply(state, "corp", a => a.type === "mandatory_draw");
  state.corp.credits = 60;
  state.corp.clicks = 12;
  state.runner.credits = 30;
  state = install(state, early ? 705 : 449, "hq", false).state;
  if (early) scoreCorpAgendaForTest(state, 638);
  else {
    state = install(state, 1233).state;
    state = install(state, 1233).state;
  }
  const firm = install(state, 541, "new_remote");
  state = toRunnerTurnFromCorpMain(firm.state);
  const pharmacy = moveRunnerCardCopyToGrip(state, 732);
  state = apply(state, "runner", a => a.type === "install_card" && a.source === pharmacy);
  const event = moveRunnerCardCopyToGrip(state, 310);
  setGripCount(state, 5);
  return { initial: state, event, pharmacy, firm: firm.source };
}

it.each(["draw", "decline"] as const)("preserves one publicly opened offer across two income choices before %s", answer => {
  const { initial, event, pharmacy, firm } = fixture();
  let state = apply(initial, "runner", a => a.type === "play_event" && a.source === event && a.payload?.serverId === "hq");
  const states: GameState[] = [state];
  for (let budget = 0; budget < 8 && state.run; budget++) {
    const actions = getLegalActions(state, state.activeSide);
    const action = actions.find(a => a.type === "jack_out") ?? actions.find(a => ["decline_rez", "continue_run"].includes(a.type));
    if (!action) throw Error("restoration_fixture_run_continuation_missing");
    state = apply(state, state.activeSide, a => a.actionId === action.actionId);
    states.push(state);
  }
  expect(state.run).toBeUndefined();
  expect(state.runner.coreDamage).toBe(1);
  expect(state.pendingChoice?.side).toBe("corp");
  const opening = state, payload = state.eventLog.at(-1)!.publicPayload;
  const damage = payload.chronicleParts!.find(p => p.receipt.kind === "completionDraw")!;
  const income = payload.chronicleParts!.find(p => p.receipt.kind === "creditGainOpened")!;
  expect(damage).toMatchObject({ originStateVersion: state.stateVersion, startId: CHRONICLE_START_SLOTS.firstDamage, step: 0, receipt: { kind: "completionDraw", profile: "damage", phase: "opened" } });
  expect(income).toMatchObject({ originStateVersion: damage.originStateVersion, startId: CHRONICLE_START_SLOTS.choice });
  expect(income.startId).not.toBe(damage.startId);
  const before = state.corp.credits;
  state = applyChoice(state, "corp", "redirect_1");
  states.push(state);
  expect(state.pendingChoice?.side).toBe("corp");
  state = applyChoice(JSON.parse(JSON.stringify(state)), "corp", "redirect_0");
  states.push(state);
  const restored = state;
  expect(state.pendingChoice).toMatchObject({ sourceCardInstanceId: pharmacy, source: "damage.first_suffered_draw", stateVersion: state.stateVersion });
  expect(state.pendingChoice!.stateVersion).toBeGreaterThan(damage.originStateVersion);
  expect(state.pendingFirstDamageRewards!.remaining[0]!.chronicle).toMatchObject({ originStateVersion: damage.originStateVersion, startId: damage.startId, step: 0, lastReportedStateVersion: opening.stateVersion });
  expect(state.corp.credits).toBe(before + 3);
  expect(state.cardInstances[firm]!.counters?.recurring_credit).toBe(2);
  for (const later of states.slice(states.indexOf(opening) + 1))
    expect(later.eventLog.at(-1)!.publicPayload.firstDamageDrawOpenedSourceDefinitionId).toBeUndefined();
  state = applyChoice(JSON.parse(JSON.stringify(state)), "runner", answer);
  states.push(state);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingFirstDamageRewards).toBeUndefined();
  expect(state.runner.grip).toHaveLength(opening.runner.grip.length + (answer === "draw" ? 1 : 0));
  const result = state.eventLog.at(-1)!.publicPayload;
  expect(result).toMatchObject({ firstDamageDrawStatus: answer === "draw" ? "completed" : "declined", firstDamageDrawnCount: answer === "draw" ? 1 : 0 });
  expect(result.chronicleParts!.find(p => p.receipt.kind === "completionDraw")).toMatchObject({ originStateVersion: damage.originStateVersion, startId: damage.startId, step: 1 });
  const cards = listPublicCardViews();
  for (const step of states) {
    const replay = replayEvents(initial, step.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(step));
    for (const side of ["corp", "runner", "observer"] as const) {
      const events = side === "observer"
        ? step.eventLog.slice(initial.eventLog.length).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(step, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
      const projected = projectChronicleSequences(events);
      expect(projected.diagnostics).toEqual([]);
      expect(projected.sequences.filter(s => s.steps[0]?.part.receipt.kind === "completionDraw")).toHaveLength(step.stateVersion >= opening.stateVersion ? 1 : 0);
      for (const part of events.flatMap(e => e.publicPayload.chronicleParts ?? [])) expect(Object.keys(part).sort()).toEqual(["originStateVersion", "owner", "receipt", "sourceDefinitionId", "startId", "status", "step"]);
      if (step === restored || step === state) for (const locale of ["de", "en", "fr"] as const) {
        const view = presentation(cards, locale, side), t = view.translate, source = testCardTitle(732, locale);
        for (const mode of ["simple", "medium", "full"] as const) {
          const visible = view.render(events, mode);
          expect(visible.split(t("details.firstDamageDraw_opened", { source, amount: 1 }))).toHaveLength(step === restored ? 2 : 1);
          if (step === state) expect(visible.split(t("details.firstDamageDraw_" + (answer === "draw" ? "completed" : "declined"), { source, amount: answer === "draw" ? 1 : 0 }))).toHaveLength(2);
        }
      }
    }
  }
});


it("publishes the first damage offer only after maintenance income restores it", () => {
  const { initial, event, pharmacy, firm } = fixture(true);
  let state = apply(initial, "runner", a => a.type === "play_event" && a.source === event && a.payload?.serverId === "hq");
  const states: GameState[] = [state];
  for (let budget = 0; budget < 14 && !state.pendingCorpCreditGainReplacement; budget++) {
    if (state.pendingChoice?.source === "printed_subroutine.mode")
      state = applyChoice(state, "corp", "maintenance");
    else {
      const actions = getLegalActions(state, state.activeSide);
      const next = actions.find(a => a.type === "rez_ice" && state.cardInstances[a.source]!.definitionId === 705)
        ?? actions.find(a => a.type === "continue_run" || a.type === "decline_rez");
      if (!next) throw Error("early_damage_fixture_continuation_missing");
      state = apply(state, state.activeSide, a => a.actionId === next.actionId);
    }
    states.push(state);
  }
  expect(state.run).toBeUndefined();
  expect(state.runner.coreDamage).toBe(1);
  expect(state.pendingChoice?.side).toBe("corp");
  expect(state.pendingMaintenanceEntryCreditRewards?.suspendedChoice).toMatchObject({ source: "damage.first_suffered_draw", sourceCardInstanceId: pharmacy });
  expect(state.pendingFirstDamageRewards!.remaining[0]!.chronicle).toBeUndefined();
  for (const before of states) {
    expect(before.eventLog.at(-1)!.publicPayload.firstDamageDrawOpenedSourceDefinitionId).toBeUndefined();
    expect(before.eventLog.at(-1)!.publicPayload.chronicleParts?.some(p => p.receipt.kind === "completionDraw")).not.toBe(true);
  }
  state = applyChoice(JSON.parse(JSON.stringify(state)), "corp", "redirect_1");
  states.push(state);
  const offered = state;
  expect(state.pendingChoice).toMatchObject({ side: "runner", source: "damage.first_suffered_draw", sourceCardInstanceId: pharmacy });
  expect(state.pendingMaintenanceEntryCreditRewards).toBeUndefined();
  const part = state.eventLog.at(-1)!.publicPayload.chronicleParts!.find(p => p.receipt.kind === "completionDraw")!;
  expect(part).toMatchObject({ originStateVersion: state.stateVersion, startId: CHRONICLE_START_SLOTS.firstDamage, step: 0, receipt: { kind: "completionDraw", profile: "damage", phase: "opened" } });
  expect(state.pendingFirstDamageRewards!.remaining[0]!.chronicle?.originStateVersion).toBe(state.stateVersion);
  expect(state.cardInstances[firm]!.counters?.recurring_credit).toBe(2);
  state = applyChoice(JSON.parse(JSON.stringify(state)), "runner", "draw");
  states.push(state);
  expect(state.pendingFirstDamageRewards).toBeUndefined();
  expect(state.eventLog.at(-1)!.publicPayload.chronicleParts!.find(p => p.receipt.kind === "completionDraw")).toMatchObject({ originStateVersion: offered.stateVersion, step: 1, status: "completed" });
  const cards = listPublicCardViews();
  for (const step of states) {
    const replay = replayEvents(initial, step.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(step));
    for (const side of ["corp", "runner", "observer"] as const) {
      const events = side === "observer"
        ? step.eventLog.slice(initial.eventLog.length).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(step, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
      expect(projectChronicleSequences(events).diagnostics).toEqual([]);
      const expected = step === offered ? "opened" : step === state ? "completed" : undefined;
      for (const locale of ["de", "en", "fr"] as const) {
        const view = presentation(cards, locale, side), t = view.translate, source = testCardTitle(732, locale);
        for (const mode of ["simple", "medium", "full"] as const) {
          const text = view.render(events, mode);
          expect(text.split(t("details.firstDamageDraw_opened", { source, amount: 1 }))).toHaveLength(expected === "opened" ? 2 : 1);
          expect(text.split(t("details.firstDamageDraw_completed", { source, amount: 1 }))).toHaveLength(expected === "completed" ? 2 : 1);
        }
      }
    }
  }
});
