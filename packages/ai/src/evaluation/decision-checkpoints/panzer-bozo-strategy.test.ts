import { addInstalledRunnerProgramForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { afterEach, expect, it } from "vitest";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";

import type { GameState } from "@netgrid/shared";
import {
  applyRandomizedTurnPlanSelection,
  quoteRandomizedTurnPlanSelection,
  getLegalActions,
  hashState,
  validateGameState,
  replayEvents,
} from "@netgrid/engine";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { nativeStep } from "./terminal-score-horizon.native.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpIceRezSupportTargetHasNoCurrentEffect } from "../../corp/defense/corp-defense-rez-support-facts";
import {
  compareCorpAgendaInstallWindow,
  ignoredRemoteDecoys,
} from "../../corp/score/score-agenda-window-comparison";
import { corpFastAdvanceRace } from "../../corp/defense/visible-free-break";
afterEach(() => resetResidentPlanPortfolioMemory());
function position(index: number) {
  const { input, runtime } = readCompactReplay(
    new URL(`./fixtures/panzer-bozo/d${index}.json`, import.meta.url),
  );
  expect(input.matchId).toBe("match_48b0ae4ee5dd8ab4");
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return input;
}
const score = "corp.score_agenda",
  earn = "corp.economy",
  hand = "corp.hand_and_agenda_management";
it.each([5, 9, 39, 60, 61, 67, 75, 84, 91])(
  "plays the current offer and portfolio at decision %i",
  (i) => {
    const input = position(i);
    const choice = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === choice.actionId,
    )!;
    if (i < 60) {
      expect(action).toMatchObject({
        type: "install_card",
        payload: { serverId: i === 39 ? "new_remote" : "r1" },
      });
      expect(
        input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === action.source,
        )?.definitionId,
      ).toBe(418);
    } else if (i <= 61) {
      expect(action.type).toBe("activated_card_ability");
      expect(action.payload?.gainCreditsAmount).toBe(3);
    } else expect(action.type).toBe("draw_card");
    const owner = i < 60 ? score : i <= 61 ? earn : hand;
    expectCurrentPlanBinding(input, choice, { root: owner, executor: owner });
  },
);

// Native continuations use an authored order, never the human's hidden cards.
function model(index: number, modify?: (state: GameState) => void) {
  const capture = position(index);
  resetResidentPlanPortfolioMemory();
  return corpVisibleBoardCompanion(capture, modify ? { modify } : {});
}
function execute(
  input: ReturnType<typeof position>,
  state: GameState,
  owner?: string,
) {
  const choice = chooseAiAction(input);
  const a = owner
    ? expectCurrentPlanBinding(input, choice, { root: owner, executor: owner })
        .action
    : input.legalActions.find((a) => a.actionId === choice.actionId)!;
  return { a, after: nativeStep(state, a, choice.selectedChoices) };
}
function read(state: GameState, input: ReturnType<typeof position>) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: input.difficulty,
    ownDeckSnapshot: input.ownDeckSnapshot!,
  });
}
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
}
it("pays the lease and scores in the second turn if the Runner passes", () => {
  const { state: before, input } = model(5);
  const first = execute(input, before, score);
  expect(first.a.type).toBe("install_card");
  let state = first.after,
    passes = 0;
  for (let n = 0; n < 12 && !state.corp.scoreArea.length; n++) {
    if (state.activeSide === "runner") {
      expect(++passes).toBe(1);
      state = nativeStep(
        state,
        getLegalActions(state, "runner").find((a) => a.type === "end_turn")!,
      );
    } else state = execute(read(state, input), state).after;
  }
  expect(state.corp.scoreArea).toContain(first.a.source);
  expect(state.corp.credits).toBe(0);
  expect(passes).toBe(1);
  replay(before, state);
});
it.each([67, 75, 84, 91])(
  "searches once, then earns three credits on a blank draw at %i",
  (i) => {
    const { state, input } = model(i, (s) => {
      const k = s.corp.rd.findIndex(
        (id) => s.cardInstances[id]!.definitionId === 73,
      );
      if (k < 0) throw Error("missing alternative ICE");
      s.corp.rd.unshift(...s.corp.rd.splice(k, 1));
    });
    const first = execute(input, state, hand);
    expect(first.a.type).toBe("draw_card");
    const second = execute(read(first.after, input), first.after, earn);
    expect(second.a.type).toBe("activated_card_ability");
    expect(second.after.corp.clicks).toBe(0);
    expect(second.after.corp.credits).toBe(state.corp.credits + 3);
    const end = execute(read(second.after, input), second.after);
    expect(end.after.timingPoint).toBe("corp_discard.select_cards");
    const discard = execute(read(end.after, input), end.after, hand);
    expect(discard.after.activeSide).toBe("runner");
    expect(discard.after.corp.hq).toHaveLength(5);
    expect(discard.after.corp.credits).toBe(state.corp.credits + 3);
    replay(state, discard.after);
  },
);
it.each([true, false])(
  "retains a useful contract when the minimum roll no longer suffices (%s)",
  (free) => {
    const { input, state } = model(61, (s) => {
      if (!free) {
        const id = s.runner.rig.programs.find(
          (i) => s.cardInstances[i]!.definitionId === 224,
        )!;
        s.runner.rig.programs = s.runner.rig.programs.filter((i) => i !== id);
        s.runner.heap.push(id);
        const card = s.cardInstances[id]!;
        card.zone = { side: "runner", zone: "heap" };
        card.rezzed = false;
        delete card.hostedOn;
      }
    });
    const ice = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
    const contract = input.legalActions.find(
      (a) =>
        a.type === "play_operation" &&
        a.payload?.targetCardId === ice.instanceId,
    )!;
    expect(contract).toBeDefined();
    expect(
      corpIceRezSupportTargetHasNoCurrentEffect(input, ice, "rd", contract),
    ).toBe(free);
    expect(corpFastAdvanceRace(input)).toBe(free);
    const { a, after } = execute(
      input,
      state,
      free ? earn : "corp.defend_servers",
    );
    expect(a.type).toBe(free ? "activated_card_ability" : "play_operation");
    expect(after.cardInstances[ice.instanceId]!.rezzed).toBe(!free);
    replay(state, after);
  },
);

function marineArcologyOffer(input: ReturnType<typeof position>) {
  const offers = input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      a.payload?.serverId === "r1" &&
      input.playerView.own.gripOrHq.some(
        (card) => card.instanceId === a.source && card.definitionId === 418,
      ),
  );
  expect(offers).toHaveLength(1);
  return offers[0]!;
}

// Controlled public history. A facedown upgrade was left alone for two turns.
// Four Runner actions would expose a combined terminal access and must veto it.
it.each(["ignored", "checked", "lethal"] as const)(
  "offers a priced bluff only in the bounded race (%s)",
  (mode) => {
    const c = position(60);
    resetResidentPlanPortfolioMemory();
    const prior = c.eventTail!.find(
      (e) =>
        e.type === "install_card" &&
        e.publicPayload.installPlacement === "root",
    )!;
    prior.publicPayload.serverId = "r2";
    for (const e of c.eventTail!)
      if (e.type === "start_run" || e.type === "access_card")
        e.publicPayload.serverId = "rd";
    for (const e of c.playerView.publicEvents)
      if (e.type === "start_run" || e.type === "access_card")
        e.publicPayload.serverId = "rd";
    if (mode === "checked")
      c.eventTail!.find(
        (e) =>
          e.type === "start_run" &&
          e.stateVersionAfter > prior.stateVersionAfter,
      )!.publicPayload.serverId = "r2";
    const { input, state } = corpVisibleBoardCompanion(c, {
      modify(s) {
        if (mode !== "lethal") s.runnerActionsPerTurnOverride = 3;
        s.corp.credits = 8;
        for (let n = 0; n < 2; n++) {
          const iceId = s.corp.hq.pop()!;
          s.cardInstances[iceId]!.zone = { side: "corp", zone: "rd" };
          s.corp.rd.push(iceId);
        }
        const id = s.corp.rd.find(
          (i) => s.cardInstances[i]!.definitionId === 579,
        )!;
        s.corp.rd = s.corp.rd.filter((i) => i !== id);
        s.cardInstances[id]!.zone = {
          side: "corp",
          zone: "serverRoot",
          serverId: "r2",
        };
        s.corp.servers.push({
          id: "r2",
          kind: "remote",
          label: "r2",
          ice: [],
          root: [id],
        });
      },
    });
    expect(corpFastAdvanceRace(input)).toBe(true);
    const choice = chooseAiAction(input, {
      quoteRandomizedTurnPlanSelection: (req) =>
        quoteRandomizedTurnPlanSelection(state, req),
    });
    const cmd = choice.engineCommand;
    const alt = marineArcologyOffer(input);
    const risk = compareCorpAgendaInstallWindow(
      input,
      alt,
      0,
      "funded_development",
    );
    expect(ignoredRemoteDecoys(input)).toBe(mode !== "checked");
    expect(risk).toMatchObject({
      knowledge: "known",
      after: { terminalAccessPossible: mode === "lethal" },
    });
    if (mode !== "ignored") {
      expect(
        input.legalActions.find((a) => a.actionId === choice.actionId)?.source,
      ).not.toBe(alt.source);
      expect(cmd?.kind).not.toBe("engine_randomized_turn_plan_selection");
      return;
    }
    if (cmd?.kind !== "engine_randomized_turn_plan_selection")
      throw Error("missing alternative");
    for (const candidate of cmd.quote.candidates) {
      const head =
        choice.decisionDebug!.planFirstDecision!.turnPlanning!.heads.find(
          (h) => h.actionId === candidate.actionId,
        );
      expect(head).toMatchObject({ moduleId: score, witnessValid: true });
      expect(
        input.legalActions.find((a) => a.actionId === candidate.actionId)
          ?.source,
      ).toBe(alt.source);
    }
    expect(cmd.quote.candidates.map((c) => c.familyKey).sort()).toEqual([
      "bluff:new_remote",
      "bluff:r1",
    ]);
    const result = applyRandomizedTurnPlanSelection(state, cmd);
    if (!result.ok) throw Error(result.error.message);
    replay(state, result.state);
  },
);

it.each([1, 2, 3])(
  "prices the repeatable scored income on an automatic list with %i clicks",
  (clicks) => {
    const { state, input } = model(67, (s) => {
      s.corp.clicks = clicks;
    });
    input.ownDeckSnapshot = {
      ...input.ownDeckSnapshot!,
      sourceDeckId: "private-copy",
    };
    expect(corpFastAdvanceRace(input)).toBe(false);
    const { a, after } = execute(input, state, earn);
    expect(a.type).toBe(
      clicks === 1 ? "gain_credit" : "activated_card_ability",
    );
    expect(after.corp.credits).toBe(
      state.corp.credits + (clicks === 1 ? 1 : 3),
    );
    expect(after.corp.clicks).toBe(clicks === 3 ? 1 : 0);
    replay(state, after);
  },
);

it("does not claim protected early scoring through a matching free breaker", () => {
  const { input } = model(5, (s) => {
    s.runner.memoryLimit += 6;
    for (let k = 0; k < 5; k++)
      addInstalledRunnerProgramForTest(s, 224, "clown-" + k);
    addInstalledRunnerProgramForTest(s, 145, "breaker");
  });
  const agenda = marineArcologyOffer(input);
  const choice = chooseAiAction(input);
  expect(choice.actionId).not.toBe(agenda.actionId);
});

// Controlled run on the identical, affordable central. Only the public
// sentry breaker varies. The Corp receives both the rez and decline offers.
it.each([true, false])(
  "compares the paid rez on approach with a visible answer (%s)",
  (free) => {
    const { state, input } = model(61, (s) => {
      s.corp.credits = 20;
      s.corp.clicks = 0;
      const blank = s.corp.hq.pop()!;
      s.cardInstances[blank]!.zone = { side: "corp", zone: "rd" };
      s.corp.rd.push(blank);
      if (!free) {
        const id = s.runner.rig.programs.find(
          (i) => s.cardInstances[i]!.definitionId === 145,
        )!;
        s.runner.rig.programs = s.runner.rig.programs.filter((i) => i !== id);
        s.runner.heap.push(id);
        const breaker = s.cardInstances[id]!;
        breaker.zone = { side: "runner", zone: "heap" };
        breaker.rezzed = false;
        delete breaker.hostedOn;
      }
    });
    const runner = nativeStep(
      state,
      input.legalActions.find((a) => a.type === "end_turn")!,
    );
    const run = getLegalActions(runner, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!;
    const approach = nativeStep(runner, run);
    const current = read(approach, input);
    expect(current.legalActions.map((a) => a.type)).toEqual(
      expect.arrayContaining(["decline_rez", "rez_ice"]),
    );
    const { a, after } = execute(current, approach, "corp.defend_servers");
    expect(a.type).toBe(free ? "decline_rez" : "rez_ice");
    expect(after.corp.credits).toBe(free ? 20 : 3);
    replay(state, after);
  },
);
