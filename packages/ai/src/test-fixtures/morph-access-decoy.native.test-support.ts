import assert from "node:assert/strict";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  quoteCorpPunishRoute,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { expect } from "vitest";
import { CARD_DEFINITIONS_BY_ID } from "../../../engine/src/card-definitions";
import { runnerInstalledProgramMemoryCost } from "../../../engine/src/game/install/runner-program-install-memory";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";

const matches = new Set<string>();
// Current authored positions, not historical replay prefixes. The inventories
// and neutral draws below declare the hidden-zone assumptions of each test.
const runnerDeck: DeckDefinition = {
  id: "current-run-window-runner",
  name: "Current preparation and exposure",
  side: "runner",
  identity: 587,
  cards: [
    { id: 150, quantity: 1 },
    { id: 162, quantity: 1 },
    { id: 306, quantity: 1 },
    { id: 366, quantity: 24 },
  ],
};
const corpDeck: DeckDefinition = {
  id: "current-run-window-corp",
  name: "Current run targets",
  side: "corp",
  identity: 3,
  cards: [
    { id: 568, quantity: 1 },
    { id: 578, quantity: 1 },
    { id: 521, quantity: 1 },
    { id: 514, quantity: 1 },
    { id: 411, quantity: 1 },
    { id: 405, quantity: 2 },
    { id: 417, quantity: 2 },
    { id: 473, quantity: 1 },
    { id: 449, quantity: 1 },
    { id: 448, quantity: 1 },
    { id: 435, quantity: 1 },
    { id: 588, quantity: 18 },
  ],
};
export function releaseRunWindowFixtures() {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
}
function nativeScenario(name: string, configure: (state: GameState) => void) {
  let state = createGameAfterSetup({
    matchId: name,
    seed: "current-native-run-windows",
    runnerDeck,
    corpDeck,
  });
  releaseAiMatchRuntime(state.matchId);
  matches.add(state.matchId);
  const draw = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  );
  assert.ok(draw);
  apply(draw);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withCorpHqSize(0);
  configure(state);
  state.runner.memoryUsed = state.runner.rig.programs.reduce(
    (sum, id) =>
      sum +
      runnerInstalledProgramMemoryCost(
        state.cardInstances[id]!,
        CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!,
      ),
    0,
  );
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const initial = state;
  function apply(
    action: LegalAction,
    choices?: PlayerAction["selectedChoices"],
  ) {
    expect(action.expiresAtStateVersion).toBe(state.stateVersion);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(choices ? { selectedChoices: choices } : {}),
    });
    if (!result.ok)
      throw Error(
        JSON.stringify({
          timing: state.timingPoint,
          type: action.type,
          error: result.error,
        }),
      );
    expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
    state = result.state;
  }
  function perform(
    type: LegalAction["type"],
    side: Side,
    filter: (a: LegalAction) => boolean = () => true,
  ) {
    const actions = getLegalActions(state, side);
    const action = actions.find((a) => a.type === type && filter(a));
    assert.ok(
      action,
      `Missing ${side} ${type} at ${state.timingPoint}: ${actions.map((a) => a.type).join(",")}`,
    );
    apply(action);
    return action;
  }
  function input(
    side: Side = state.pendingChoice?.side ?? state.activeSide,
    dto = false,
  ) {
    const hash = hashGameState(state),
      deck = side === "runner" ? runnerDeck : corpDeck;
    const fresh = buildAiDecisionInput(state, side, {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: deck.id,
        side,
        cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
      },
    });
    expect(hashGameState(state)).toBe(hash);
    return dto ? { ...fresh, ...buildAiDecisionInputDto(fresh) } : fresh;
  }
  function decide(
    side: Side = state.pendingChoice?.side ?? state.activeSide,
    dto = false,
    entryFilter?: (action: LegalAction) => boolean,
  ) {
    const currentInput = input(side, dto);
    if (entryFilter) {
      currentInput.legalActions = currentInput.legalActions.filter(entryFilter);
      currentInput.playerView.legalActions = currentInput.legalActions;
      currentInput.planningStateIdentity =
        buildPlanningStateIdentity(currentInput);
    }
    const before = structuredClone(currentInput);
    const decision = chooseAiAction(currentInput, {
      quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
    });
    expect(currentInput).toEqual(before);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = getLegalActions(state, side).find(
      (a) => a.actionId === decision.actionId,
    );
    assert.ok(action, "The decision must select a current Engine LegalAction");
    return {
      input: currentInput,
      decision,
      action,
      portfolio: residentPlanPortfolioSnapshot(currentInput),
    };
  }
  function applyDecision(chosen: ReturnType<typeof decide>) {
    apply(chosen.action, chosen.decision.selectedChoices);
  }
  function replay() {
    const result = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(result.ok).toBe(true);
    expect(hashGameState(result.state)).toBe(hashGameState(state));
  }
  return {
    get state() {
      return state;
    },
    input,
    decide,
    apply,
    perform,
    applyDecision,
    replay,
  };
}
function giveGrip(state: GameState, size: number) {
  for (let n = 0; n < size; n++) {
    const index = state.runner.stack.findIndex(
      (id) => state.cardInstances[id]!.definitionId === 366,
    );
    assert.ok(index >= 0);
    const id = state.runner.stack.splice(index, 1)[0]!;
    state.runner.grip.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
    });
  }
}
function winningTarget(state: GameState) {
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r1", 411, 0, {
    faceup: true,
  });
  for (const definition of [405, 417]) {
    const id = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === definition,
    );
    assert.ok(id);
    state.corp.rd = state.corp.rd.filter((candidate) => candidate !== id);
    state.runner.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
}
export function morphLedgerPosition(options: {
  before: "wall" | "code_gate";
  after: "wall" | "code_gate";
  credits: number;
  badPublicity?: number;
  alternative?: boolean;
  terminalCorpThreat?: boolean;
  stealTax?: boolean;
}) {
  const target = options.after === "code_gate" ? 473 : 449;
  const f = nativeScenario(
    `current-morph-${options.before}-${options.after}-${options.credits}-${options.badPublicity ?? 0}`,
    (state) => {
      RealEngineFixtureBuilder.forState(state)
        .withRunnerCredits(options.credits)
        .withCorpCredits(5)
        .withRunnerProgramInstalled(150)
        .withRezzedCorpIceOnServer("hq", 448)
        .withRezzedCorpIceOnServer("rd", 435)
        .withRezzedCorpIceOnServer("r1", target);
      const morph = state.runner.rig.programs.find(
        (id) => state.cardInstances[id]!.definitionId === 150,
      )!;
      state.cardInstances[morph]!.selectedSubtype = options.before;
      state.corp.badPublicity = options.badPublicity ?? 0;
      giveGrip(state, options.alternative ? 3 : 4);
      if (options.alternative)
        RealEngineFixtureBuilder.forState(state).withRunnerCardInGrip(306);
      const neutralDraws = state.runner.stack
        .filter((id) => state.cardInstances[id]!.definitionId === 366)
        .slice(0, 2);
      assert.equal(neutralDraws.length, 2);
      state.runner.stack = [
        ...neutralDraws,
        ...state.runner.stack.filter((id) => !neutralDraws.includes(id)),
      ];
      winningTarget(state);
      if (options.stealTax)
        RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
          "r1",
          578,
          0,
          { rezzed: true },
        );
      if (options.terminalCorpThreat) {
        const agenda = state.corp.servers
          .find((s) => s.id === "r1")!
          .root.find((id) => state.cardInstances[id]!.definitionId === 411)!;
        state.cardInstances[agenda]!.advancementCounters = 2;
        for (const definition of [405, 417]) {
          const id = state.corp.rd.find(
            (id) => state.cardInstances[id]!.definitionId === definition,
          );
          assert.ok(id);
          state.corp.rd = state.corp.rd.filter((candidate) => candidate !== id);
          state.corp.scoreArea.push(id);
          Object.assign(state.cardInstances[id]!, {
            zone: { side: "corp", zone: "scoreArea" },
            faceup: true,
            rezzed: true,
          });
        }
      }
    },
  );
  f.perform("end_turn", "corp");
  f.perform("draw_card", "runner");
  f.perform("draw_card", "runner");
  const morph = f.state.runner.rig.programs.find(
    (id) => f.state.cardInstances[id]!.definitionId === 150,
  )!;
  expect(f.state.runner.clicks).toBe(2);
  expect(f.state.runner.credits).toBe(options.credits);
  return {
    ...f,
    get state() {
      return f.state;
    },
    morph,
    nextSubtype: options.after,
  };
}
export function accessRezPosition(
  options: {
    tags?: number;
    corpCredits?: number;
    otherServer?: boolean;
    alreadyRezzed?: boolean;
  } = {},
) {
  const f = nativeScenario(
    `current-access-${options.tags ?? 1}-${options.corpCredits ?? 4}-${!!options.otherServer}-${!!options.alreadyRezzed}`,
    (state) => {
      const b = RealEngineFixtureBuilder.forState(state)
        .withRunnerCredits(0)
        .withRunnerTags(options.tags ?? 1)
        .withCorpCredits(options.corpCredits ?? 4)
        .withCorpCardInHq(514)
        .withCorpRemoteRoot(options.otherServer ? "r2" : "r1", 568, 0, {
          rezzed: options.alreadyRezzed ?? false,
        });
      if (options.otherServer) b.withCorpRemoteRoot("r1", 521);
      giveGrip(state, 4);
    },
  );
  f.perform("end_turn", "corp");
  for (let n = 0; n < 3; n++) f.perform("gain_credit", "runner");
  // Controlled native Runner entry: this regression evaluates Corp's current
  // trigger and subsequent punishment, not Runner's choice to enter the fort.
  f.perform("start_run", "runner", (a) => a.payload?.serverId === "r1");
  if (f.state.timingPoint === "run.jack_out_window")
    f.perform("continue_run", "runner");
  expect(f.state.runner.clicks).toBe(0);
  const source = f.state.corp.servers
    .flatMap((s) => s.root)
    .find((id) => f.state.cardInstances[id]!.definitionId === 568)!;
  return {
    ...f,
    get state() {
      return f.state;
    },
    source,
  };
}
export function decoyPosition(rezzed = false) {
  const f = nativeScenario(`current-decoy-${rezzed}`, (state) => {
    RealEngineFixtureBuilder.forState(state)
      .withRunnerCredits(8)
      .withCorpCredits(5)
      .withRunnerProgramInstalled(150)
      .withRunnerCardInGrip(162)
      .withRezzedCorpIceOnServer("hq", 448)
      .withRezzedCorpIceOnServer("rd", 435)
      .withCorpIceOnServer("r1", 449);
    const morph = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]!.definitionId === 150,
    )!;
    state.cardInstances[morph]!.selectedSubtype = "wall";
    const ice = state.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
    Object.assign(state.cardInstances[ice]!, { rezzed, faceup: rezzed });
    giveGrip(state, 5);
    winningTarget(state);
    const agenda = state.corp.servers
      .find((s) => s.id === "r1")!
      .root.find((id) => state.cardInstances[id]!.definitionId === 411)!;
    Object.assign(state.cardInstances[agenda]!, {
      faceup: false,
      rezzed: false,
      advancementCounters: 2,
    });
  });
  f.perform("end_turn", "corp");
  const event = f.state.runner.grip.find(
    (id) => f.state.cardInstances[id]!.definitionId === 162,
  )!;
  const ice = f.state.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
  return {
    ...f,
    get state() {
      return f.state;
    },
    event,
    ice,
  };
}
