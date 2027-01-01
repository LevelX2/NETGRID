import { removeFromAllZones } from "../../game/state/zone-mutation";
import { toPublicEvent, toPublicEventForSide } from "../../game/view/public-event-view";
import { expectReplayStable } from "../../test-fixtures/proteus-replay-assertion";
import { RandomPurposeCode } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  answerBoardMember,
  boardMemberStart,
} from "../../test-fixtures/turn-start-continuations";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  applyChoices,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
  enterEncounterFromMovementWindow,
} from "../../test-fixtures/index-test-helpers";
import {
  CURRENT_RULES_BASELINE,
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type ServerId,
  type Side,
} from "@netgrid/shared";

const AI_BOARD_MEMBER = 59;
const STRATEGIC_PLANNING_GROUP = 29;
const PDCA = 64;
const PROJECT_VENICE = 65;
const CORPORATE_HEADHUNTERS = 61;
const CHIHUAHUA = 72;
const CORPORATE_GUARD_TEMPS = 104;
const CREDIT_CONSOLIDATION = 105;
const CYBERTECH_THINK_TANK = 113;
const BARGAIN_WITH_VIACOX = 189;
const LUCIDRINE_DRIP_FEED = 202;
const INSTALLABLE_CORP_ASSET = 521;
const RUNNER_EVENT = 289;
const RUNNER_INSTALLABLE_HARDWARE = 356;
const CORP_OPERATION = 502;
const WALL_OF_STATIC = 491;

function baseState(seed: string): GameState {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed,
      baseline: CURRENT_RULES_BASELINE,
      agendaPointsToWin: 7,
      runnerDeck: {
        ...ONR_V1_1_2K_RUNNER_DECK,
        id: `${seed}_runner`,
        cards: [...ONR_V1_1_2K_RUNNER_DECK.cards],
      },
      corpDeck: {
        ...ONR_V1_1_2K_CORP_DECK,
        id: `${seed}_corp`,
        cards: [...ONR_V1_1_2K_CORP_DECK.cards],
      },
    }),
  );
  state.runner.credits = 30;
  state.runner.clicks = 4;
  state.corp.credits = 30;
  state.corp.clicks = 3;
  return state;
}

function applyLegal(
  state: GameState,
  side: Side,
  action: LegalAction,
): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `${side}-${state.stateVersion}-${action.actionId}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function applyOptionalDiscard(state: GameState, side: Side): GameState {
  if (state.pendingChoice?.source !== "discard_phase") return state;
  if (state.pendingChoice.side !== side) return state;
  const selectedOptionIds = state.pendingChoice.options
    .slice(0, state.pendingChoice.maxSelections)
    .map((option) => String(option.id));
  const actionToResolve = getLegalActions(state, side).find(
    (action) => action.type === "resolve_choice",
  );
  if (!actionToResolve) throw new Error("Discard-Choice ist nicht legal.");
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: actionToResolve.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `${side}-${state.stateVersion}-discard-all`,
    selectedChoices: {
      choiceId: state.pendingChoice.choiceId,
      selectedOptionIds,
    },
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function nextCorpActionPhase(state: GameState): GameState {
  let next = apply(state, "runner", (action) => action.type === "end_turn");
  next = applyOptionalDiscard(next, "runner");
  next = apply(next, "corp", (action) => action.type === "mandatory_draw");
  return next;
}

function nextRunnerActionPhase(state: GameState): GameState {
  let next = apply(state, "runner", (action) => action.type === "end_turn");
  next = applyOptionalDiscard(next, "runner");
  next = apply(next, "corp", (action) => action.type === "mandatory_draw");
  next = apply(next, "corp", (action) => action.type === "end_turn");
  next = applyOptionalDiscard(next, "corp");
  return next;
}

function addRemote(
  state: GameState,
  id: Exclude<ServerId, "new_remote">,
): void {
  if (state.corp.servers.some((server) => server.id === id)) return;
  state.corp.servers.push({
    id,
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [],
  });
}

function addCorpHq(
  state: GameState,
  definitionId: number,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  state.corp.hq.unshift(cardId);
  state.cardInstances[cardId] = cardInstance(cardId, definitionId, "corp", {
    side: "corp",
    zone: "hq",
  });
  return cardId;
}

function addRunnerGrip(
  state: GameState,
  definitionId: number,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  state.runner.grip.unshift(cardId);
  state.cardInstances[cardId] = cardInstance(cardId, definitionId, "runner", {
    side: "runner",
    zone: "grip",
  });
  return cardId;
}

function installRunnerCard(
  state: GameState,
  definitionId: number,
  id: string,
  zone: "resources" | "hardware" | "programs",
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  state.runner.rig[zone].push(cardId);
  state.cardInstances[cardId] = cardInstance(cardId, definitionId, "runner", {
    side: "runner",
    zone: "rig",
  });
  state.cardInstances[cardId]!.faceup = true;
  state.cardInstances[cardId]!.rezzed = true;
  return cardId;
}

function scoreCorpAgenda(
  state: GameState,
  definitionId: number,
  id: string,
  counters = 0,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  state.corp.scoreArea.push(cardId);
  state.cardInstances[cardId] = {
    ...cardInstance(cardId, definitionId, "corp", {
      side: "corp",
      zone: "scoreArea",
    }),
    faceup: true,
    rezzed: true,
    advancementCounters: counters,
  };
  return cardId;
}

function installCorpAgendaInRemote(
  state: GameState,
  definitionId: number,
  id: string,
  counters: number,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  addRemote(state, "r1");
  const server = state.corp.servers.find((candidate) => candidate.id === "r1")!;
  server.root.push(cardId);
  state.cardInstances[cardId] = {
    ...cardInstance(cardId, definitionId, "corp", {
      side: "corp",
      zone: "serverRoot",
      serverId: "r1",
    }),
    advancementCounters: counters,
  };
  return cardId;
}

function installRezzedCorpRoot(
  state: GameState,
  definitionId: number,
  id: string,
  serverId: Exclude<ServerId, "new_remote">,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  addRemote(state, serverId);
  const server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  )!;
  server.root.push(cardId);
  state.cardInstances[cardId] = {
    ...cardInstance(cardId, definitionId, "corp", {
      side: "corp",
      zone: "serverRoot",
      serverId,
    }),
    faceup: true,
    rezzed: true,
  };
  return cardId;
}

function cardInstance(
  cardId: CardInstanceId,
  definitionId: number,
  owner: Side,
  zone: GameState["cardInstances"][CardInstanceId]["zone"],
): GameState["cardInstances"][CardInstanceId] {
  return {
    instanceId: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner,
    controller: owner,
    zone,
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
}

function removeEverywhere(state: GameState, cardId: CardInstanceId): void {
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
  state.corp.archives = state.corp.archives.filter((id) => id !== cardId);
  state.corp.scoreArea = state.corp.scoreArea.filter((id) => id !== cardId);
  state.runner.grip = state.runner.grip.filter((id) => id !== cardId);
  state.runner.stack = state.runner.stack.filter((id) => id !== cardId);
  state.runner.heap = state.runner.heap.filter((id) => id !== cardId);
  state.runner.rig.resources = state.runner.rig.resources.filter(
    (id) => id !== cardId,
  );
  state.runner.rig.hardware = state.runner.rig.hardware.filter(
    (id) => id !== cardId,
  );
  for (const server of state.corp.servers) {
    server.root = server.root.filter((id) => id !== cardId);
    server.ice = server.ice.filter((id) => id !== cardId);
  }
  delete state.cardInstances[cardId];
}

function clearRunnerGrip(state: GameState): void {
  for (const cardId of state.runner.grip) delete state.cardInstances[cardId];
  state.runner.grip = [];
}

function expectSingleInstallClick(before: GameState, after: GameState): void {
  for (const side of ["runner", "corp"] as const) {
    const events = getPlayerView(after, side).publicEvents.slice(
      getPlayerView(before, side).publicEvents.length,
    );
    expect(events.at(-1)?.publicPayload.actionCostClicks).toBe(1);
    for (const { publicPayload } of events.slice(0, -1))
      expect(publicPayload).not.toHaveProperty("actionCostClicks");
    expect(JSON.stringify(events)).not.toContain("installActionGrant");
  }
}

function startEncounterWithRezzedIce(
  state: GameState,
  definitionId: number,
  suffix: string,
): GameState {
  state.corp.credits = 30;
  state.runner.credits = 20;
  addRezzedCorpIceForTest(
    state,
    definitionId as CardDefinitionId,
    "rd",
    suffix,
  );
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "rd",
  );
  return enterEncounterFromMovementWindow(state);
}

function aiBoardStateForRoll(roll: number): GameState {
  for (let index = 0; index < 300; index += 1) {
    const state = baseState(`pro017-ai-${roll}-${index}`);
    scoreCorpAgenda(state, AI_BOARD_MEMBER, `ai_${index}`);
    addCorpHq(state, INSTALLABLE_CORP_ASSET, `corp_asset_${index}`);
    const next = applyOptionalDiscard(apply(state, "runner", a => a.type === "end_turn"), "runner");
    if (next.actionEconomy?.pendingOffer?.dieRoll === roll) return next;
  }
  throw new Error(`No AI Board Member seed for roll ${roll}`);
}

function viacoxStateForRoll(
  roll: number,
  gripDefinitionId = RUNNER_INSTALLABLE_HARDWARE,
  remoteIds: readonly Exclude<ServerId, "new_remote">[] = ["r1"],
): GameState {
  for (let index = 0; index < 500; index += 1) {
    const state = baseState(`pro017-viacox-${roll}-${index}`);
    clearRunnerGrip(state);
    installRunnerCard(
      state,
      BARGAIN_WITH_VIACOX,
      `viacox_${index}`,
      "resources",
    );
    addRunnerGrip(state, gripDefinitionId, `runner_grip_${index}`);
    for (const remoteId of remoteIds) {
      addRemote(state, remoteId);
      addRezzedCorpIceForTest(
        state,
        WALL_OF_STATIC,
        remoteId,
        `viacox_${index}_${remoteId}`,
      );
    }
    const next = nextRunnerActionPhase(state);
    const randomRecord = next.randomDrawRecords.find(
      (record) =>
        record.purpose[0] === RandomPurposeCode.TurnStartActionDie &&
        record.purpose[1] === 0 &&
        record.purpose[2] === BARGAIN_WITH_VIACOX,
    );
    const rolled = randomRecord
      ? Math.floor(randomRecord.value * 6) + 1
      : undefined;
    if (rolled === roll) return next;
  }
  throw new Error(`No Bargain with Viacox seed for roll ${roll}`);
}

function fixedViacoxStart(definitionId: number, credits: number, twins = false) {
  const initial = baseState("pro017-viacox-6-1");
  clearRunnerGrip(initial);
  installRunnerCard(initial, BARGAIN_WITH_VIACOX, "viacox_1", "resources");
  const copy = addRunnerGrip(initial, definitionId, "runner_grip_1");
  if (twins) {
    addRunnerGrip(initial, definitionId, "runner_grip_twin");
    addRunnerGrip(initial, 325, "runner_grip_unselected");
  }
  addRemote(initial, "r1");
  addRezzedCorpIceForTest(initial, WALL_OF_STATIC, "r1", "viacox_1_r1");
  initial.runner.credits = credits;
  const before = structuredClone(initial);
  const started = nextRunnerActionPhase(initial);
  const grant = started.actionEconomy?.grants?.find(g => g.sourceDefinitionId === BARGAIN_WITH_VIACOX);
  expect(grant?.dieRoll).toBe(6);
  expect(grant?.targetCardInstanceId).toBeDefined();
  const target = grant!.targetCardInstanceId!;
  const pick = started.randomDrawRecords.slice().reverse().find(record => record.purpose[0] === 54)!;
  expect(target).toBe(before.runner.grip[Math.floor(pick.value * before.runner.grip.length)]);
  if (!twins) expect(target).toBe(copy);
  const opening = started.eventLog.slice().reverse().find(event => event.publicPayload.resolvedEffects?.some(effect => effect.sourceDefinitionId === BARGAIN_WITH_VIACOX && effect.kind === "gain_actions" && effect.dieRoll === 6))!;
  return { before, started, target, opening };
}

function forcedReveal(event: ReturnType<typeof toPublicEvent>) {
  return event.publicPayload.resolvedEffects?.find(effect => effect.sourceDefinitionId === BARGAIN_WITH_VIACOX && effect.kind === "gain_actions" && effect.dieRoll === 6);
}

function expectViacoxDisclosure(state: GameState, target: CardInstanceId, eventId: number) {
  const definitionId = state.cardInstances[target]!.definitionId;
  const opening = state.eventLog.find(event => event.eventId === eventId)!;
  const effect = forcedReveal(toPublicEvent(opening))!;
  expect(effect).toBeDefined();
  expect(effect).not.toHaveProperty("knownForcedGripCardDefinitionId");
  expect(opening.publicPayload).not.toHaveProperty("forcedGripReveals");
  for (const side of ["corp", "runner"] as const) {
    const received = getPlayerView(state, side).publicEvents.find(event => event.eventId === eventId)!;
    const selected = forcedReveal(received)!;
    expect(selected).toMatchObject({effectId:effect.effectId, knownForcedGripCardDefinitionId:definitionId});
    expect(JSON.stringify(received)).not.toContain(target);
    expect(forcedReveal(toPublicEventForSide(opening,side))?.knownForcedGripCardDefinitionId).toBe(definitionId);
    const table = getPlayerView(state, side, {publicTable:true}).publicEvents.find(event => event.eventId === eventId)!;
    expect(forcedReveal(table)).not.toHaveProperty("knownForcedGripCardDefinitionId");
  }
}

describe("Proteus PRO017 action economy and debt suite", () => {
  it("keeps AI Board Member offers and views independent of the hidden next draw", () => {
    const { start } = boardMemberStart();
    const twin = structuredClone(start);
    const rd = twin.corp.rd;
    const different = rd.findIndex(
      (id) =>
        twin.cardInstances[id]!.definitionId !==
        twin.cardInstances[rd[0]!]!.definitionId,
    );
    expect(different).toBeGreaterThan(0);
    [rd[0], rd[different]] = [rd[different]!, rd[0]!];
    for (const [left, right] of [
      [start, twin],
      [answerBoardMember(start, true), answerBoardMember(twin, true)],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        expect(getPlayerView(left, side)).toEqual(getPlayerView(right, side));
        expect(getLegalActions(left, side)).toEqual(
          getLegalActions(right, side),
        );
      }
    }
  });

  it("AI Board Member blocks mandatory draw until its start-of-turn decision", () => {
    const { before, start } = boardMemberStart(1);
    expect(start.corp.hq).toEqual(before.corp.hq);
    expect(start.corp.rd).toEqual(before.corp.rd);
    const offers = getLegalActions(start, "corp");
    expect(offers.some((a) => a.type === "mandatory_draw")).toBe(false);
    expect(offers.map((a) => a.payload?.actionEconomyAbility).sort()).toEqual([
      "accept_extra_action_offer",
      "decline_extra_action_offer",
    ]);
  });
  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ] as const)(
    "offers each AI Board Member once, with separate grants (%s, %s)",
    (first, second) => {
      const { before, sources, start } = boardMemberStart();
      const offer1 = start.actionEconomy!.pendingOffer!;
      expect(offer1.sourceCardInstanceId).toBe(sources[0]);
      const missing = structuredClone(start);
      delete missing.actionEconomy!.pendingOffer!.remainingSourceIds;
      expect(hashState(missing)).not.toBe(hashState(start));
      expect(start.randomCounter).toBe(before.randomCounter + 1);
      expect(start.corp.hq).toEqual(before.corp.hq);
      expect(start.corp.rd).toEqual(before.corp.rd);
      const next = answerBoardMember(start, first);
      expect(next.corp.hq).toEqual(start.corp.hq);
      expect(next.corp.rd).toEqual(start.corp.rd);
      const nextDrawId = start.corp.rd[0]!;
      for (const step of [start, next]) {
        expect(
          getPlayerView(step, "corp").own.gripOrHq.map((c) => c.instanceId),
        ).not.toContain(nextDrawId);
        expect(JSON.stringify(getPlayerView(step, "runner"))).not.toContain(
          JSON.stringify(nextDrawId),
        );
      }
      expect(next.timingPoint).toBe("corp_draw.mandatory_draw");
      const offer2 = next.actionEconomy?.pendingOffer;
      expect(offer2?.sourceCardInstanceId).toBe(sources[1]);
      expect(next.randomCounter).toBe(start.randomCounter + 1);
      expect(next.eventLog.at(-1)?.publicPayload).toMatchObject({
        sourceDefinitionId: AI_BOARD_MEMBER,
        extraActionAccepted: first,
        restrictedActionFamily: offer1.restriction,
        resolvedEffects: [
          expect.objectContaining({
            kind: "offer_restricted_action",
            sourceDefinitionId: AI_BOARD_MEMBER,
            dieRoll: offer2!.dieRoll,
            restrictedActionFamily: offer2!.restriction,
          }),
        ],
      });
      expect(getLegalActions(next, "corp").map((a) => a.source)).toEqual([
        sources[1],
        sources[1],
      ]);
      expect(next.corp.clicks).toBe(start.corp.clicks + Number(first));
      const end = answerBoardMember(next, second);
      expect(end.actionEconomy?.pendingOffer).toBeUndefined();
      expect(end.corp.clicks).toBe(
        start.corp.clicks + Number(first) + Number(second),
      );
      expect(end.corp.hq).toEqual(start.corp.hq);
      expect(end.corp.rd).toEqual(start.corp.rd);
      expect(end.timingPoint).toBe("corp_draw.mandatory_draw");
      const drawn = apply(end, "corp", (a) => a.type === "mandatory_draw");
      expect(drawn.corp.hq).toEqual([...start.corp.hq, start.corp.rd[0]]);
      expect(drawn.corp.rd).toEqual(start.corp.rd.slice(1));
      expect(drawn.corp.clicks).toBe(end.corp.clicks);
      expect(drawn.timingPoint).toBe("corp_action.main");
      expect(drawn.randomDrawRecords).toEqual(end.randomDrawRecords);
      expect(
        getPlayerView(drawn, "corp").own.gripOrHq.map((c) => c.instanceId),
      ).toContain(nextDrawId);
      expect(JSON.stringify(getPlayerView(drawn, "runner"))).not.toContain(
        JSON.stringify(nextDrawId),
      );
      const rolls = end.randomDrawRecords.slice(
        before.randomDrawRecords.length,
      );
      expect(rolls.map((r) => r.purpose[4])).toEqual(sources);
      const grants = end.actionEconomy?.grants ?? [];
      expect(grants).toHaveLength(Number(first) + Number(second));
      for (const [index, offer] of [offer1, offer2!].entries()) {
        const die = Math.floor(rolls[index]!.value * 6) + 1;
        expect(offer.dieRoll).toBe(die);
        expect(offer.restriction).toBe(
          die === 1 ? "corp_install" : die <= 3 ? "gain_credit" : "draw_card",
        );
        const grant = grants.find(
          (g) => g.sourceCardInstanceId === sources[index],
        );
        if ([first, second][index])
          expect(grant).toMatchObject({
            restriction: offer.restriction,
            dieRoll: die,
            remaining: 1,
          });
        else expect(grant).toBeUndefined();
      }
      expect(end.randomCounter).toBe(next.randomCounter);
      expect(validateGameState(drawn)).toEqual({ ok: true, errors: [] });
      for (const from of [before, start, next, end]) {
        const replay = replayEvents(
          JSON.parse(JSON.stringify(from)),
          JSON.parse(
            JSON.stringify(drawn.eventLog.slice(from.eventLog.length)),
          ),
        );
        expect(replay.ok).toBe(true);
        expect(hashState(replay.state)).toBe(hashState(drawn));
        expect(replay.state.randomDrawRecords).toEqual(drawn.randomDrawRecords);
        for (const side of ["corp", "runner"] as const) {
          const live = getPlayerView(drawn, side);
          const repeated = getPlayerView(replay.state, side);
          expect(
            repeated.publicEvents.filter(
              (e) => e.stateVersionAfter > from.stateVersion,
            ),
          ).toEqual(
            live.publicEvents.filter(
              (e) => e.stateVersionAfter > from.stateVersion,
            ),
          );
          expect({ ...repeated, publicEvents: [] }).toEqual({
            ...live,
            publicEvents: [],
          });
        }
      }
    },
  );

  it("uses the second AI Board Member credit independently of the first draw and restores the pending decision", () => {
    const { start, sources } = boardMemberStart(2, "board-sequence-5");
    const first = answerBoardMember(start, true);
    const restored = JSON.parse(JSON.stringify(start)) as GameState;
    const alternative = answerBoardMember(restored, false);
    expect(alternative.randomDrawRecords).toEqual(first.randomDrawRecords);
    expect(alternative.actionEconomy?.pendingOffer).toEqual(
      first.actionEconomy?.pendingOffer,
    );
    expect(alternative.actionEconomy?.grants ?? []).toHaveLength(0);
    const acceptedBoth = answerBoardMember(first, true);
    const both = apply(
      acceptedBoth,
      "corp",
      (a) => a.type === "mandatory_draw",
    );
    const credited = apply(both, "corp", (a) => a.type === "gain_credit");
    expect(credited.corp.credits).toBe(both.corp.credits + 1);
    expect(credited.actionEconomy?.grants).toMatchObject([
      { sourceCardInstanceId: sources[0], restriction: "draw_card" },
    ]);
    const used = apply(credited, "corp", (a) => a.type === "draw_card");
    expect(used.corp.hq).toHaveLength(credited.corp.hq.length + 1);
    expect(used.corp.clicks).toBe(start.corp.clicks);
    expect(used.actionEconomy?.grants ?? []).toHaveLength(0);
    expect(used.randomDrawRecords).toEqual(first.randomDrawRecords);
  });

  it("rejects an old AI Board Member answer and consumes identical restrictions one at a time", () => {
    const { start, sources } = boardMemberStart(2, "board-sequence-2");
    const old = getLegalActions(start, "corp")[0]!;
    const second = answerBoardMember(start, true);
    expect(() => applyLegal(second, "corp", old)).toThrow();
    const accepted = apply(
      answerBoardMember(second, true),
      "corp",
      (a) => a.type === "mandatory_draw",
    );
    const spent = apply(accepted, "corp", (a) => a.type === "gain_credit");
    expect(spent.actionEconomy?.grants).toMatchObject([
      { sourceCardInstanceId: sources[1], restriction: "gain_credit" },
    ]);
    const final = apply(spent, "corp", (a) => a.type === "gain_credit");
    expect(final.actionEconomy?.grants ?? []).toHaveLength(0);
    expect(final.corp.clicks).toBe(start.corp.clicks);
  });

  it("does not roll a second time for a single AI Board Member", () => {
    const { before, start } = boardMemberStart(1);
    for (const answer of [true, false]) {
      const end = answerBoardMember(start, answer);
      expect(end.randomCounter).toBe(before.randomCounter + 1);
      expect(end.actionEconomy?.pendingOffer).toBeUndefined();
      expect(end.corp.hq).toEqual(start.corp.hq);
      const drawn = apply(end, "corp", (a) => a.type === "mandatory_draw");
      expect(drawn.corp.hq).toHaveLength(start.corp.hq.length + 1);
      expect(drawn.corp.clicks).toBe(start.corp.clicks + Number(answer));
    }
  });

  it("AI Board Member offers optional restricted action families and filters the bound extra click", () => {
    const cases = [
      {
        roll: 1,
        expected: ["install_card"],
        restriction: "install_only",
      },
      { roll: 2, expected: ["gain_credit"], restriction: "unrestricted" },
      { roll: 3, expected: ["gain_credit"], restriction: "unrestricted" },
      { roll: 4, expected: ["draw_card"], restriction: "unrestricted" },
      { roll: 5, expected: ["draw_card"], restriction: "unrestricted" },
      { roll: 6, expected: ["draw_card"], restriction: "unrestricted" },
    ];
    for (const testCase of cases) {
      let state = aiBoardStateForRoll(testCase.roll);
      const offerActions = getLegalActions(state, "corp");
      expect(
        offerActions
          .map((action) => action.payload?.actionEconomyAbility)
          .sort(),
      ).toEqual(["accept_extra_action_offer", "decline_extra_action_offer"]);
      expect(
        offerActions.find(
          (action) =>
            action.payload?.actionEconomyAbility ===
            "accept_extra_action_offer",
        )?.payload,
      ).toMatchObject({
        scoreConversionCapability: "gain_action_capacity",
        gainActionsAmount: 1,
        actionCapacityTiming: "immediate",
        actionCapacityReliability: "guaranteed",
        actionCapacityRestriction: testCase.restriction,
        actionCapacityAllowedActionType: testCase.expected[0],
      });

      const declined = apply(
        state,
        "corp",
        (action) =>
          action.payload?.actionEconomyAbility === "decline_extra_action_offer",
      );
      expect(declined.actionEconomy?.grants ?? []).toHaveLength(0);

      state = aiBoardStateForRoll(testCase.roll);
      const beforeAcceptClicks = state.corp.clicks;
      state = apply(
        state,
        "corp",
        (action) =>
          action.payload?.actionEconomyAbility === "accept_extra_action_offer",
      );
      expect(state.corp.clicks).toBe(beforeAcceptClicks + 1);
      state = apply(state, "corp", (a) => a.type === "mandatory_draw");
      state.corp.clicks = 1;
      const filteredTypes = new Set(
        getLegalActions(state, "corp").map((action) => action.type),
      );
      expect(
        [...filteredTypes].filter((type) => type !== "end_turn").sort(),
      ).toEqual(testCase.expected);
    }
  });

  it("keeps AI Board Member's restricted basic draw as one-card SPG input", () => {
    let state = aiBoardStateForRoll(4);
    state = apply(
      state,
      "corp",
      (action) =>
        action.payload?.actionEconomyAbility === "accept_extra_action_offer",
    );
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    addRezzedCorpRootForTest(
      state,
      STRATEGIC_PLANNING_GROUP,
      "r1",
      "ai_board_spg",
    );
    state.corp.clicks = 1;
    state = apply(state, "corp", (action) => action.type === "draw_card");

    expect(state.pendingCorpDraw).toMatchObject({
      baseDrawCount: 1,
      replacementDrawCount: 1,
    });
    expect(state.pendingChoice?.options).toHaveLength(2);
    state = applyChoice(
      state,
      "corp",
      String(state.pendingChoice?.options[0]?.id),
    );
    expect(state.pendingChoice).toBeUndefined();
  });

  it("AI Board Member zero copies leaves the ordinary automatic mandatory draw unchanged", () => {
    const { before, start } = boardMemberStart(0);
    expect(start.actionEconomy?.pendingOffer).toBeUndefined();
    expect(start.randomCounter).toBe(before.randomCounter);
    expect(getLegalActions(start, "corp").map((a) => a.type)).toEqual([
      "mandatory_draw",
    ]);
    const done = apply(start, "corp", (a) => a.type === "mandatory_draw");
    expect(done.corp.hq).toHaveLength(start.corp.hq.length + 1);
    expect(done.corp.clicks).toBe(3);
    expectReplayStable(before, done);
  });

  it("AI Board Member rejects forged premature draw, wrong side, and stale first decision without mutation", () => {
    const { start } = boardMemberStart(2);
    const ordinary = boardMemberStart(0).start;
    const mandatory = getLegalActions(ordinary, "corp").find(
      (a) => a.type === "mandatory_draw",
    )!;
    const offer = getLegalActions(start, "corp").find(
      (a) => a.payload?.actionEconomyAbility === "accept_extra_action_offer",
    )!;
    const next = answerBoardMember(start, true);
    for (const [state, side, actionId, version] of [
      [start, "corp", mandatory.actionId, start.stateVersion],
      [start, "runner", offer.actionId, start.stateVersion],
      [next, "corp", offer.actionId, start.stateVersion],
      [next, "corp", offer.actionId, next.stateVersion],
    ] as const) {
      const snapshot = structuredClone(state);
      const rejected = applyAction(state, {
        matchId: state.matchId,
        side,
        actionId,
        clientKnownStateVersion: version,
        idempotencyKey: `invalid-board-${side}-${version}-${actionId}`,
      });
      expect(rejected.ok).toBe(false);
      expect(rejected.state).toEqual(snapshot);
      expect(state).toEqual(snapshot);
    }
    const restored = answerBoardMember(JSON.parse(JSON.stringify(next)), false);
    const direct = answerBoardMember(next, false);
    expect(hashState(restored)).toBe(hashState(direct));
    expect(restored.randomDrawRecords).toEqual(direct.randomDrawRecords);
  });

  it("AI Board Member resolves its offer before an exhausted R&D causes a mandatory-draw defeat", () => {
    const { before, start } = boardMemberStart(1, "board-empty", (state) => {
      for (const id of state.corp.rd.slice()) {
        removeFromAllZones(state, id);
        state.corp.archives.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      }
    });
    expect(start.winner).toBeNull();
    expect(start.corp.rd).toEqual([]);
    const accepted = answerBoardMember(start, true);
    expect(accepted.winner).toBeNull();
    expect(accepted.actionEconomy?.grants).toHaveLength(1);
    const done = apply(accepted, "corp", (a) => a.type === "mandatory_draw");
    expect(done.winner).toBe("runner");
    expect(getLegalActions(done, "corp")).toEqual([]);
    expect(done.randomDrawRecords).toEqual(accepted.randomDrawRecords);
    expectReplayStable(before, done);
  });

  it("AI Board Member decisions precede the private Strategic Planning Group mandatory draw replacement", () => {
    const { before, start } = boardMemberStart(2, "board-spg", (state) => {
      addRezzedCorpRootForTest(
        state,
        STRATEGIC_PLANNING_GROUP,
        "r1",
        "board-start-spg",
      );
    });
    const first = answerBoardMember(start, true);
    const second = answerBoardMember(first, true);
    expect(second.corp.hq).toEqual(start.corp.hq);
    expect(second.corp.rd).toEqual(start.corp.rd);
    expect(second.actionEconomy?.grants).toHaveLength(2);
    const open = apply(second, "corp", (a) => a.type === "mandatory_draw");
    expect(open.pendingCorpDraw).toMatchObject({
      baseDrawCount: 1,
      replacementDrawCount: 1,
    });
    expect(open.pendingChoice?.options).toHaveLength(2);
    expect(getPlayerView(open, "runner").pendingChoice).toBeUndefined();
    expect(getLegalActions(open, "runner")).toEqual([]);
    const done = applyChoice(open, "corp", open.pendingChoice!.options[0]!.id);
    expect(done.timingPoint).toBe("corp_action.main");
    expect(done.corp.hq).toHaveLength(start.corp.hq.length + 1);
    expect(done.corp.clicks).toBe(start.corp.clicks + 2);
    expect(done.actionEconomy?.grants).toEqual(second.actionEconomy?.grants);
    expect(done.randomDrawRecords).toEqual(second.randomDrawRecords);
    expectReplayStable(before, done);
  });

  it.each([true, false])(
    "AI Board Member completes the skipped Employee-Owned Franchise draw after the last answer (%s)",
    (accept) => {
      const { before, start } = boardMemberStart(
        1,
        "board-franchise",
        (state) => {
          const id = scoreCorpAgenda(state, 1104, "board-franchise-score");
          state.cardInstances[id]!.counters = { franchise: 6 };
        },
      );
      expect(start.pendingChoice?.presentationKey).toBe(
        "franchise_mandatory_draw",
      );
      expect(start.actionEconomy?.pendingOffer).toBeUndefined();
      const skipped = applyChoice(start, "corp", "skip");
      expect(skipped.actionEconomy?.pendingOffer?.sourceDefinitionId).toBe(59);
      expect(skipped.timingPoint).toBe("corp_draw.mandatory_draw");
      expect(skipped.corp.hq).toEqual(start.corp.hq);
      expect(skipped.corp.rd).toEqual(start.corp.rd);
      expect(
        getLegalActions(skipped, "corp").every(
          (a) => a.type === "trigger_ability",
        ),
      ).toBe(true);
      const done = answerBoardMember(skipped, accept);
      expect(done.timingPoint).toBe("corp_action.main");
      expect(done.corp.hq).toEqual(start.corp.hq);
      expect(done.corp.rd).toEqual(start.corp.rd);
      expect(done.corp.clicks).toBe(start.corp.clicks + Number(accept));
      expect(done.actionEconomy?.grants ?? []).toHaveLength(Number(accept));
      expect(done.randomDrawRecords).toEqual(skipped.randomDrawRecords);
      expectReplayStable(before, done);
    },
  );

  it("AI Board Member starts only after a native suspended Satellite Monitors tag window", () => {
    let opened:
      | { before: GameState; start: GameState; tag: GameState }
      | undefined;
    for (let i = 0; i < 8 && !opened; i++) {
      const { before, start } = boardMemberStart(
        1,
        `board-satellite-${i}`,
        (state) => {
          addRezzedCorpRootForTest(state, 25, "r1", "board-satellite");
          installRunnerCard(state, 373, "board-fall-guy", "resources");
          state.runnerTurnFlags = {
            ...state.runnerTurnFlags!,
            runAttemptsThisTurn: 6,
          };
        },
      );
      const tag = applyChoice(start, "corp", "use");
      if (tag.pendingAddTagContinuation?.kind === "corp_start_turn")
        opened = { before, start, tag };
    }
    expect(opened).toBeDefined();
    const { before, start, tag } = opened!;
    expect(tag.actionEconomy?.pendingOffer).toBeUndefined();
    expect(tag.corp.hq).toEqual(start.corp.hq);
    expect(getLegalActions(tag, "corp")).toEqual([]);
    const resumed = applyChoice(
      JSON.parse(JSON.stringify(tag)),
      "runner",
      "pass",
    );
    expect(resumed.pendingAddTagContinuation).toBeUndefined();
    expect(resumed.randomCounter).toBe(tag.randomCounter + 1);
    expect(
      resumed.randomDrawRecords.slice(0, tag.randomDrawRecords.length),
    ).toEqual(tag.randomDrawRecords);
    expect(resumed.actionEconomy?.pendingOffer?.sourceDefinitionId).toBe(59);
    expect(resumed.corp.hq).toEqual(start.corp.hq);
    const answered = answerBoardMember(resumed, true);
    const done = apply(answered, "corp", (a) => a.type === "mandatory_draw");
    expect(done.corp.hq).toHaveLength(start.corp.hq.length + 1);
    expect(done.randomDrawRecords).toEqual(resumed.randomDrawRecords);
    expect(done.actionEconomy?.grants).toHaveLength(1);
    expectReplayStable(before, done);
  });

  it("Please Don't Choke Anyone opens a Corp choice instead of auto-replacing damage", () => {
    let state = nextCorpActionPhase(baseState("pro017-pdca"));
    const pdcaId = scoreCorpAgenda(state, PDCA, "pdca");
    scoreCorpAgenda(state, CORPORATE_HEADHUNTERS, "headhunter");
    state.runner.tags = 1;
    clearRunnerGrip(state);
    addRunnerGrip(state, RUNNER_EVENT, "runner_event_pdca");

    state = apply(
      state,
      "corp",
      (action) =>
        action.payload?.cardImplementationPrimitiveKind ===
        "tagged_runner_meat_damage_reduce_hand_size_on_success",
    );
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: expect.stringContaining(`damage_replacement:${pdcaId}`),
    });
    expect(state.cardInstances[pdcaId]?.counters?.pdca).toBeUndefined();
    expect(state.runner.grip).toHaveLength(1);
  });

  it("Please Don't Choke Anyone can choose zero replacement, including flatline", () => {
    let state = nextCorpActionPhase(baseState("pro017-pdca-pass"));
    const pdcaId = scoreCorpAgenda(state, PDCA, "pdca_pass");
    scoreCorpAgenda(state, CORPORATE_HEADHUNTERS, "headhunter_pass");
    state.runner.tags = 1;
    clearRunnerGrip(state);

    state = apply(
      state,
      "corp",
      (action) =>
        action.payload?.cardImplementationPrimitiveKind ===
        "tagged_runner_meat_damage_reduce_hand_size_on_success",
    );
    state = applyChoice(state, "corp", `replace_${pdcaId}_0`);
    expect(state.cardInstances[pdcaId]!.counters?.pdca ?? 0).toBe(0);
    expect(state.runner.grip).toHaveLength(0);
    expect(state.winner).toBe("corp");
    expect(state.gameEndReason).toBe("flatline");
  });

  it("spends a PDCA counter earned on the last click and uses the gained action", () => {
    let state = nextCorpActionPhase(baseState("pro017-pdca-replace"));
    const pdcaId = scoreCorpAgenda(state, PDCA, "pdca_replace");
    scoreCorpAgenda(state, CORPORATE_HEADHUNTERS, "headhunter_replace");
    state.runner.tags = 1;
    clearRunnerGrip(state);
    addRunnerGrip(state, RUNNER_EVENT, "runner_event_pdca_replace");
    while (state.corp.clicks > 1) {
      state = apply(state, "corp", (action) => action.type === "gain_credit");
    }

    state = apply(
      state,
      "corp",
      (action) =>
        action.payload?.cardImplementationPrimitiveKind ===
        "tagged_runner_meat_damage_reduce_hand_size_on_success",
    );
    const replaceOption = state.pendingChoice?.options.at(-1)?.id;
    expect(replaceOption).toBeDefined();
    state = applyChoice(state, "corp", String(replaceOption));
    expect(state.cardInstances[pdcaId]?.counters?.pdca).toBe(1);
    expect(state.runner.grip).toHaveLength(1);

    expect(state.corp.clicks).toBe(0);
    const pdcaAction = getLegalActions(state, "corp").find(
      (action) =>
        action.payload?.actionEconomyAbility === "pdca_counter_gain_action",
    );
    expect(pdcaAction).toMatchObject({ source: pdcaId, costs: [] });
    state = applyLegal(state, "corp", pdcaAction!);
    expect(state.corp.clicks).toBe(1);
    expect(state.cardInstances[pdcaId]?.counters?.pdca ?? 0).toBe(0);

    const credits = state.corp.credits;
    state = apply(state, "corp", (action) => action.type === "gain_credit");
    expect(state.corp.clicks).toBe(0);
    expect(state.corp.credits).toBe(credits + 1);
    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          action.payload?.actionEconomyAbility === "pdca_counter_gain_action",
      ),
    ).toBe(false);
  });

  it("Please Don't Choke Anyone replaces an explicit partial damage quantity", () => {
    let state = nextCorpActionPhase(baseState("pro017-pdca-partial"));
    const pdcaId = scoreCorpAgenda(state, PDCA, "pdca_partial");
    const cybertechId = installRezzedCorpRoot(
      state,
      CYBERTECH_THINK_TANK,
      "cybertech_pdca_partial",
      "r1",
    );
    state.cardInstances[cybertechId]!.advancementCounters = 1;
    scoreCorpAgenda(state, CORPORATE_HEADHUNTERS, "headhunter_partial");
    state.runner.tags = 1;
    clearRunnerGrip(state);
    addRunnerGrip(state, RUNNER_EVENT, "runner_event_pdca_partial_a");
    addRunnerGrip(
      state,
      RUNNER_INSTALLABLE_HARDWARE,
      "runner_event_pdca_partial_b",
    );
    addRunnerGrip(state, RUNNER_EVENT, "runner_event_pdca_partial_c");

    state = apply(
      state,
      "corp",
      (action) =>
        action.payload?.cardImplementationPrimitiveKind ===
        "tagged_runner_meat_damage_reduce_hand_size_on_success",
    );
    state = applyChoice(
      state,
      "corp",
      `cybertech_meat_damage_boost_${cybertechId}`,
    );
    const partialOption = `replace_${pdcaId}_1`;
    expect(
      state.pendingChoice?.options.some(
        (option) => option.id === partialOption,
      ),
    ).toBe(true);
    state = applyChoice(state, "corp", partialOption);

    expect(state.cardInstances[pdcaId]?.counters?.pdca).toBe(1);
    expect(state.runner.grip).toHaveLength(2);
    expect(state.runner.heap).toHaveLength(1);
    expect(state.winner).toBeNull();
    expect(state.cardInstances[cybertechId]?.advancementCounters).toBe(0);
  });

  it("Please Don't Choke Anyone rejects stale or invalid choices", () => {
    let state = nextCorpActionPhase(baseState("pro017-pdca-invalid"));
    const pdcaId = scoreCorpAgenda(state, PDCA, "pdca_invalid");
    scoreCorpAgenda(state, CORPORATE_HEADHUNTERS, "headhunter_invalid");
    state.runner.tags = 1;
    clearRunnerGrip(state);
    addRunnerGrip(state, RUNNER_EVENT, "runner_event_pdca_invalid");

    state = apply(
      state,
      "corp",
      (action) =>
        action.payload?.cardImplementationPrimitiveKind ===
        "tagged_runner_meat_damage_reduce_hand_size_on_success",
    );
    const choiceAction = getLegalActions(state, "corp").find(
      (action) => action.type === "resolve_choice",
    )!;
    const before = hashState(state);
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: choiceAction.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "stale-pdca-choice",
      selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [`replace_${pdcaId}_0`] },
    });
    expect(stale.ok).toBe(false);
    const invalid = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: choiceAction.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "invalid-pdca-choice",
      selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: ["replace_missing_pdca"] },
    });
    expect(invalid.ok).toBe(false);
    expect(hashState(state)).toBe(before);
  });

  it("Please Don't Choke Anyone restores Runner encounter context after replacement choices", () => {
    let replaceState = baseState("pro017-2-pdca-encounter-replace");
    const replacePdcaId = scoreCorpAgenda(
      replaceState,
      PDCA,
      "pdca_encounter_replace",
    );
    clearRunnerGrip(replaceState);
    addRunnerGrip(
      replaceState,
      RUNNER_EVENT,
      "runner_event_encounter_replace_a",
    );
    addRunnerGrip(
      replaceState,
      RUNNER_INSTALLABLE_HARDWARE,
      "runner_event_encounter_replace_b",
    );
    replaceState = startEncounterWithRezzedIce(
      replaceState,
      CHIHUAHUA,
      "pdca_trace_replace",
    );
    replaceState = apply(
      replaceState,
      "runner",
      (action) => action.type === "continue_run",
    );
    replaceState = applyChoice(replaceState, "corp", "bid_1");
    replaceState = applyChoice(replaceState, "runner", "bid_0");
    expect(replaceState.pendingChoice).toMatchObject({
      side: "corp",
      source: expect.stringContaining(`damage_replacement:${replacePdcaId}`),
    });
    expect(replaceState.phase).toBe("run");
    expect(replaceState.timingPoint).toBe("run.encounter_ice");

    const replaceBefore = structuredClone(replaceState) as GameState;
    const replaceOption = replaceState.pendingChoice?.options.at(-1)?.id;
    replaceState = applyChoice(replaceState, "corp", String(replaceOption));
    expect(replaceState.cardInstances[replacePdcaId]?.counters?.pdca).toBe(1);
    expect(replaceState.runner.grip).toHaveLength(2);
    expect(replaceState.phase).toBe("run");
    expect(replaceState.timingPoint).toBe("run.encounter_ice");
    expect(replaceState.activeSide).toBe("runner");
    expect(replaceState.run?.encounteredIceId).toBe(replaceBefore.run?.encounteredIceId);
    expect(replaceState.run?.encounteredIceId).toBeDefined();
    expectReplayStable(replaceBefore, replaceState);

    let passState = baseState("pro017-2-pdca-encounter-pass");
    const passPdcaId = scoreCorpAgenda(passState, PDCA, "pdca_encounter_pass");
    clearRunnerGrip(passState);
    addRunnerGrip(passState, RUNNER_EVENT, "runner_event_encounter_pass_a");
    addRunnerGrip(
      passState,
      RUNNER_INSTALLABLE_HARDWARE,
      "runner_event_encounter_pass_b",
    );
    passState = startEncounterWithRezzedIce(
      passState,
      CHIHUAHUA,
      "pdca_trace_pass",
    );
    passState = apply(
      passState,
      "runner",
      (action) => action.type === "continue_run",
    );
    passState = applyChoice(passState, "corp", "bid_1");
    passState = applyChoice(passState, "runner", "bid_0");
    passState = applyChoice(passState, "corp", `replace_${passPdcaId}_0`);
    expect(passState.runner.grip).toHaveLength(1);
    expect(passState.cardInstances[passPdcaId]!.counters?.pdca ?? 0).toBe(0);
    expect(passState.phase).toBe("run");
    expect(passState.timingPoint).toBe("run.encounter_ice");
    expect(passState.activeSide).toBe("runner");
  });

  it("Please Don't Choke Anyone preserves flatline game-over at zero replacement", () => {
    let state = baseState("pro017-2-pdca-encounter-flatline");
    const pdcaId = scoreCorpAgenda(state, PDCA, "pdca_encounter_flatline");
    clearRunnerGrip(state);
    state = startEncounterWithRezzedIce(
      state,
      CHIHUAHUA,
      "pdca_trace_flatline",
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");
    state = applyChoice(state, "corp", "bid_1");
    state = applyChoice(state, "runner", "bid_0");
    state = applyChoice(state, "corp", `replace_${pdcaId}_0`);
    expect(state.cardInstances[pdcaId]!.counters?.pdca ?? 0).toBe(0);
    expect(state.phase).toBe("game_over");
    expect(state.timingPoint).toBe("game.checkpoint");
    expect(state.activeSide).toBe("corp");
    expect(state.winner).toBe("corp");
    expect(state.gameEndReason).toBe("flatline");
  });

  it("Please Don't Choke Anyone opens after existing event modification windows", () => {
    let state = nextCorpActionPhase(
      baseState("pro017-2-pdca-after-modification"),
    );
    const pdcaId = scoreCorpAgenda(state, PDCA, "pdca_after_modification");
    const cybertechId = installRezzedCorpRoot(
      state,
      CYBERTECH_THINK_TANK,
      "cybertech_pdca",
      "r1",
    );
    state.cardInstances[cybertechId]!.advancementCounters = 1;
    scoreCorpAgenda(
      state,
      CORPORATE_HEADHUNTERS,
      "headhunter_after_modification",
    );
    clearRunnerGrip(state);
    addRunnerGrip(state, RUNNER_EVENT, "runner_event_modified_a");
    addRunnerGrip(
      state,
      RUNNER_INSTALLABLE_HARDWARE,
      "runner_event_modified_b",
    );
    addRunnerGrip(state, RUNNER_EVENT, "runner_event_modified_c");
    state.runner.tags = 1;

    state = apply(
      state,
      "corp",
      (action) =>
        action.payload?.cardImplementationPrimitiveKind ===
        "tagged_runner_meat_damage_reduce_hand_size_on_success",
    );
    expect(state.pendingChoice?.source).toContain(
      "v120.event_modification.increase",
    );
    state = applyChoice(
      state,
      "corp",
      `cybertech_meat_damage_boost_${cybertechId}`,
    );
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: expect.stringContaining(`damage_replacement:${pdcaId}`),
    });
    state = applyChoice(
      state,
      "corp",
      String(state.pendingChoice?.options.at(-1)?.id),
    );
    expect(state.cardInstances[pdcaId]?.counters?.pdca).toBe(2);
    expect(state.cardInstances[cybertechId]?.advancementCounters).toBe(0);
    expect(state.runner.grip).toHaveLength(3);
    expect(state.phase).toBe("corp_action_phase");
    expect(state.activeSide).toBe("corp");
  });

  it("Please Don't Choke Anyone ignores unpreventable core damage", () => {
    let state = baseState("pro017-2-pdca-core-excluded");
    const pdcaId = scoreCorpAgenda(state, PDCA, "pdca_core_excluded");
    const dripId = installRunnerCard(
      state,
      LUCIDRINE_DRIP_FEED,
      "drip_core_excluded",
      "hardware",
    );
    clearRunnerGrip(state);
    addRunnerGrip(state, RUNNER_EVENT, "drip_core_excluded_card");

    state = nextRunnerActionPhase(state);
    state = nextRunnerActionPhase(state);
    state = nextRunnerActionPhase(state);
    expect(state.pendingChoice?.source ?? "").not.toContain("proteus.pdca");
    expect(state.cardInstances[dripId]?.counters?.drip ?? 0).toBe(0);
    expect(state.runner.coreDamage).toBe(1);
    expect(state.cardInstances[pdcaId]!.counters?.pdca ?? 0).toBe(0);
  });

  it("Project Venice records overadvance at score and grants immediate plus recurring Corp actions", () => {
    let state = nextCorpActionPhase(baseState("pro017-venice"));
    const veniceId = installCorpAgendaInRemote(
      state,
      PROJECT_VENICE,
      "venice",
      7,
    );
    const clicksBeforeScore = state.corp.clicks;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "score_agenda" && action.payload?.cardId === veniceId,
    );
    expect(state.cardInstances[veniceId]?.counters?.mark).toBe(1);
    expect(state.corp.clicks).toBe(clicksBeforeScore + 1);
    const veniceView = getPlayerView(state, "corp").own.scoreArea.find(
      (visibleCard) => visibleCard.instanceId === veniceId,
    );
    expect(veniceView?.counterDisplays).toContainEqual({
      id: "project_venice_actions_per_turn",
      amount: 1,
      displayKind: "generic_counter",
      label: "Aktion/Zug",
      ariaLabel: "1 Project Venice zusätzliche Aktion pro Corp-Zug",
      counterType: "mark",
      usageHint: "status_marker",
    });

    state = nextCorpActionPhase(toRunnerTurnFromCorpAction(state));
    expect(state.corp.clicks).toBe(4);
  });

  it("Corporate Guard(R) Temps pays X, grants future actions, and forfeits multi-credit gains proportionally", () => {
    let state = nextCorpActionPhase(baseState("pro017-temps"));
    const tempsId = addCorpHq(state, CORPORATE_GUARD_TEMPS, "temps");
    state.corp.credits = 20;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        action.payload?.cardId === tempsId &&
        action.payload?.xValue === 2,
    );
    expect(state.corp.credits).toBe(16);
    expect(state.actionEconomy?.corpCreditForfeitDebt?.remaining).toBe(2);

    const creditId = addCorpHq(
      state,
      CREDIT_CONSOLIDATION,
      "credit_consolidation",
    );
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" && action.payload?.cardId === creditId,
    );
    expect(state.corp.credits).toBe(19);
    expect(state.actionEconomy?.corpCreditForfeitDebt).toBeUndefined();

    state = nextCorpActionPhase(toRunnerTurnFromCorpAction(state));
    expect(state.corp.clicks).toBe(4);
  });

  it("Bargain with Viacox starts next turn, forces all six deterministic outcomes, and replays stably", () => {
    const expectedByRoll: Record<number, LegalAction["type"][]> = {
      1: ["draw_card"],
      2: ["gain_credit"],
      3: ["start_run"],
      4: ["start_run"],
      5: ["start_run"],
      6: ["install_card"],
    };
    for (let roll = 1; roll <= 6; roll += 1) {
      const state = viacoxStateForRoll(roll);
      const actions = getLegalActions(state, "runner");
      expect(new Set(actions.map((action) => action.type))).toEqual(
        new Set(expectedByRoll[roll]),
      );
      expect(
        state.randomDrawRecords.some(
          (record) =>
            record.purpose[0] === RandomPurposeCode.TurnStartActionDie &&
            record.purpose[1] === 0 &&
            record.purpose[2] === BARGAIN_WITH_VIACOX,
        ),
      ).toBe(true);

      const before = structuredClone(state) as GameState;
      const after = applyLegal(state, "runner", actions[0]!);
      expect(after.runner.clicks).toBe(before.runner.clicks - 1);
      if (roll === 6) expect(after.actionEconomy?.grants ?? []).toHaveLength(0);
      else expect(after.eventLog.every(event => event.privatePayload?.corp?.forcedGripReveals === undefined)).toBe(true);
      expectReplayStable(before, after);
    }
  });

  it("Bargain with Viacox roll 5 lets the Runner choose among all subsidiary data forts", () => {
    const state = viacoxStateForRoll(5, RUNNER_INSTALLABLE_HARDWARE, [
      "r1",
      "r2",
    ]);

    const actions = getLegalActions(state, "runner").filter(
      (action) => action.type === "start_run",
    );
    expect(actions.map((action) => action.payload?.serverId).sort()).toEqual([
      "r1",
      "r2",
    ]);

    for (const action of actions) {
      const before = structuredClone(state) as GameState;
      const after = applyLegal(before, "runner", action);
      expect(after.run?.attackedServerId).toBe(action.payload?.serverId);
      expect(after.runner.clicks).toBe(before.runner.clicks - 1);
      expectReplayStable(before, after);
    }
  });

  it("Bargain with Viacox roll 5 remains impossible without a subsidiary data fort", () => {
    const state = viacoxStateForRoll(5, RUNNER_INSTALLABLE_HARDWARE, []);

    expect(state.actionEconomy?.grants).toBeUndefined();
    expect(state.runner.clicks).toBe(4);
    expect(
      getLegalActions(state, "runner").some(
        (action) => action.type === "start_run",
      ),
    ).toBe(true);
  });

  it.each([
    [3, "rd"],
    [4, "hq"],
  ])(
    "Bargain with Viacox roll %i keeps its fixed central target",
    (roll, serverId) => {
      const state = viacoxStateForRoll(roll, RUNNER_INSTALLABLE_HARDWARE, [
        "r1",
        "r2",
      ]);

      const actions = getLegalActions(state, "runner").filter(
        (action) => action.type === "start_run",
      );
      expect(actions.map((action) => action.payload?.serverId)).toEqual([
        serverId,
      ]);
    },
  );

  it("Bargain with Viacox grants the forced fifth action on the first Runner turn after a real installation", () => {
    let state = baseState("pro017-viacox-real-install");
    clearRunnerGrip(state);
    const viacoxId = addRunnerGrip(
      state,
      BARGAIN_WITH_VIACOX,
      "viacox_real_install",
    );
    addRunnerGrip(state, RUNNER_INSTALLABLE_HARDWARE, "viacox_real_grip");
    addRemote(state, "r1");
    const before = structuredClone(state) as GameState;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === viacoxId,
    );
    state = nextRunnerActionPhase(state);

    const grant = state.actionEconomy?.grants?.[0];
    expect(state.runner.clicks).toBe(5);
    expect(grant).toMatchObject({
      side: "runner",
      sourceCardInstanceId: viacoxId,
      sourceDefinitionId: BARGAIN_WITH_VIACOX,
      forced: true,
    });
    expect(grant?.dieRoll).toBeGreaterThanOrEqual(1);
    expect(grant?.dieRoll).toBeLessThanOrEqual(6);
    expect(
      state.randomDrawRecords.some(
        (record) =>
          record.purpose[0] === RandomPurposeCode.TurnStartActionDie &&
          record.purpose[1] === 0 &&
          record.purpose[2] === BARGAIN_WITH_VIACOX,
      ),
    ).toBe(true);
    expect(state.eventLog.at(-1)?.publicPayload.resolvedEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "gain_actions",
          sourceDefinitionId: BARGAIN_WITH_VIACOX,
          dieRoll: grant?.dieRoll,
          restrictedActionFamily: grant?.restriction,
        }),
      ]),
    );
    expectReplayStable(before, state);
  });

  it.each([0, 1])(
    "Bargain with Viacox roll 1 leaves four ordinary clicks with %i cards in the stack",
    (stackSize) => {
      const before = viacoxStateForRoll(1);
      for (const id of before.runner.stack.slice(stackSize))
        removeEverywhere(before, id);
      expect(before.runner.stack).toHaveLength(stackSize);
      expect(before.runner.clicks).toBe(5);
      const actions = getLegalActions(before, "runner");
      expect(actions).toHaveLength(1);
      if (stackSize === 0)
        expect(actions[0]!.payload?.actionEconomyAbility).toBe(
          "forced_action_not_possible",
        );
      else expect(actions[0]!.type).toBe("draw_card");

      const after = applyLegal(before, "runner", actions[0]!);
      expect(after.runner.clicks).toBe(4);
      expect(after.runner.grip).toHaveLength(
        before.runner.grip.length + stackSize,
      );
      expect(after.runner.stack).toHaveLength(0);
      expect(after.runner.credits).toBe(before.runner.credits);
      expect(after.actionEconomy?.grants ?? []).toHaveLength(0);
      expect(after.runnerTurnFlags?.runnerActionOrdinal).toBe(1);
      expect(after.randomDrawRecords).toEqual(before.randomDrawRecords);
      expect(after.randomCounter).toBe(before.randomCounter);
      expect(
        getLegalActions(after, "runner").some((a) => a.type === "gain_credit"),
      ).toBe(true);
      for (const side of ["runner", "corp"] as const) {
        const payload = getPlayerView(after, side).publicEvents.at(-1)?.publicPayload;
        const losses = Array.isArray(payload?.resolvedEffects)
          ? payload.resolvedEffects.filter((effect) => effect.kind === "lose_actions")
          : [];
        expect(losses).toHaveLength(stackSize === 0 ? 1 : 0);
        if (!stackSize)
          expect(losses[0]).toMatchObject({
            amount: 1,
            side: "runner",
            sourceDefinitionId: BARGAIN_WITH_VIACOX,
            reason: "forced_action_not_possible",
          });
      }
      expectReplayStable(before, after);
    },
  );

  it.each([{id:356, credits:0, playable:false}, {id:325,credits:30,playable:false}, {id:356,credits:30,playable:true}, {id:191,credits:30,playable:true}])("Viacox reveals the actual roll-six target before the forced outcome ($id; $credits credits)", ({id,credits,playable})=>{
    const {before,started,target,opening}=fixedViacoxStart(id,credits);
    expect(started.cardInstances[target]!.definitionId).toBe(id);
    expectViacoxDisclosure(started,target,opening.eventId);
    const action = getLegalActions(started,"runner").find(candidate => playable ? candidate.type === "install_card" && candidate.payload?.cardId === target : candidate.payload?.actionEconomyAbility === "forced_action_not_possible");
    expect(action).toBeDefined();
    const after=applyLegal(started,"runner",action!);
    expect(after.runner.clicks).toBe(started.runner.clicks-1);
    if (!playable) {expect(after.runner.grip).toContain(target);expect(after.runner.credits).toBe(started.runner.credits);}
    else if (id===191) {
      expect(after.runner.rig.resources).toContain(target);
      expect(after.cardInstances[target]!.faceup).toBe(false);
      expect(after.cardInstances[target]!.rezzed).toBe(false);
      expect(getPlayerView(after,"corp").opponent.rig?.some(card=>card.definitionId===id)).toBe(false);
    } else expect(after.runner.rig.hardware).toContain(target);
    expectViacoxDisclosure(after,target,opening.eventId);
    expectReplayStable(before,after);
    const replay=replayEvents(before,after.eventLog.slice(before.eventLog.length));
    if (!replay.ok) throw Error("Viacox replay failed");
    expect(replay.state.randomDrawRecords).toEqual(after.randomDrawRecords);
    const frame={...after,eventLog:after.eventLog.slice(before.eventLog.length-1)};
    expect(replay.state.eventLog).toEqual(frame.eventLog);
    for (const side of ["corp","runner"] as const) expect(getPlayerView(replay.state,side)).toEqual(getPlayerView(frame,side));
    expect(after.eventLog.slice(before.eventLog.length).map(toPublicEvent)).toEqual(replay.state.eventLog.slice(1).map(toPublicEvent));
  });

  it.each([356,191])("Viacox binds the selected physical twin without naming the other grip cards (%i)", (definitionId) => {
    const {before,started,target,opening}=fixedViacoxStart(definitionId,definitionId===191?30:0,true);
    expect(started.cardInstances[target]!.definitionId).toBe(definitionId);
    const twins = before.runner.grip.filter(id=>before.cardInstances[id]!.definitionId===definitionId);
    expect(twins).toHaveLength(2);
    expectViacoxDisclosure(started,target,opening.eventId);
    const corpEvent = toPublicEventForSide(opening,"corp");
    for (const id of before.runner.grip) expect(JSON.stringify(corpEvent)).not.toContain(id);
    expect(JSON.stringify(corpEvent)).not.toContain('"knownForcedGripCardDefinitionId":325');
    expect(forcedReveal(corpEvent)?.knownForcedGripCardDefinitionId).toBe(definitionId);
    if (definitionId===191) {
      const installed=apply(started,"runner", action=>action.type==="install_card" && action.payload?.cardId===target);
      expect(installed.runner.rig.resources).toContain(target);
      expect(installed.cardInstances[target]!.faceup).toBe(false);
      expect(installed.runner.grip).toContain(twins.find(id=>id!==target));
      expect(getPlayerView(installed,"corp").opponent.rig?.some(card=>card.definitionId===definitionId)).toBe(false);
      expectViacoxDisclosure(installed,target,opening.eventId);
      expectReplayStable(before,installed);
    } else expectReplayStable(before,started);
  });

  it("Bargain with Viacox resolves an impossible roll-6 target without leaking hidden grip identity", () => {
    let state = viacoxStateForRoll(6, CORP_OPERATION);
    const grant = state.actionEconomy?.grants?.[0];
    expect(grant?.targetCardInstanceId).toBeDefined();
    const targetCardId = grant!.targetCardInstanceId!;
    const actions = getLegalActions(state, "runner");
    expect(actions).toHaveLength(1);
    expect(actions[0]?.payload?.actionEconomyAbility).toBe(
      "forced_action_not_possible",
    );
    expect(JSON.stringify(actions[0])).not.toContain(targetCardId);

    const before = structuredClone(state) as GameState;
    state = applyLegal(state, "runner", actions[0]!);
    expect(before.runner.clicks).toBe(5);
    expect(state.runner.clicks).toBe(4);
    expect(state.randomDrawRecords).toEqual(before.randomDrawRecords);
    expect(state.runner.credits).toBe(before.runner.credits);
    expect(state.runner.grip).toEqual(before.runner.grip);
    expect(state.actionEconomy?.grants ?? []).toHaveLength(0);
    expectReplayStable(before, state);
    const publicEvents = JSON.stringify(state.eventLog.map(toPublicEvent));
    expect(publicEvents).not.toContain(targetCardId);
    expect(publicEvents).not.toContain(CORP_OPERATION);
    const opening = state.eventLog.slice().reverse().find(event => forcedReveal(toPublicEvent(event)))!;
    expectViacoxDisclosure(state, targetCardId, opening.eventId);
  });

  it("Bargain with Viacox keeps the same forced install through memory cancellation and retry", () => {
    const before = viacoxStateForRoll(6, 234);
    before.runner.memoryLimit = 4;
    for (let i = 0; i < 4; i++) {
      installRunnerCard(before, i < 2 ? 591 : 597, `filler_${i}`, "programs");
      before.runner.memoryUsed += 1;
    }
    const grant = before.actionEconomy!.grants![0]!;
    const target = grant.targetCardInstanceId!;
    const revealEventId = before.eventLog.at(-1)!.eventId;
    expectViacoxDisclosure(before, target, revealEventId);
    const install = (action: LegalAction) =>
      action.type === "install_card" &&
      action.payload?.cardId === target &&
      action.payload.runnerProgramTrashBeforeInstall === true;
    const offer = getLegalActions(before, "runner").find(install)!;
    const waiting = applyLegal(before, "runner", offer);
    expect(waiting.runner.clicks).toBe(5);
    expect(waiting.runner.credits).toBe(before.runner.credits);
    expect(waiting.actionEconomy?.grants).toEqual([grant]);
    expectViacoxDisclosure(waiting, target, revealEventId);
    expect(waiting.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
      "actionCostClicks",
    );
    expect(getPlayerView(waiting, "runner").pendingChoice?.continuation)
      .not.toHaveProperty("installActionGrant");
    const cancelled = applyChoices(waiting, "runner", []);
    expect(cancelled.runner.clicks).toBe(5);
    expect(cancelled.runner.credits).toBe(before.runner.credits);
    expect(cancelled.runner.grip).toContain(target);
    expect(cancelled.actionEconomy?.grants).toEqual([grant]);
    expectViacoxDisclosure(cancelled, target, revealEventId);
    expect(getLegalActions(cancelled, "runner").every(install)).toBe(true);
    expect(cancelled.randomDrawRecords).toEqual(before.randomDrawRecords);
    expectReplayStable(before, cancelled);

    const retry = apply(cancelled, "runner", install);
    const option = retry.pendingChoice!.options.find(
      (o) => o.value === "filler_0",
    )!;
    const changed = structuredClone(retry);
    changed.actionEconomy!.grants![0]!.sourceCardInstanceId =
      "other" as CardInstanceId;
    const choiceAction = getLegalActions(changed, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const rejected = applyAction(changed, {
      matchId: changed.matchId,
      side: "runner",
      actionId: choiceAction.actionId,
      clientKnownStateVersion: changed.stateVersion,
      selectedChoices: {
        choiceId: changed.pendingChoice!.choiceId,
        selectedOptionIds: [option.id],
      },
    });
    expect(rejected.ok).toBe(false);
    expect(hashState(rejected.state)).toBe(hashState(changed));

    const installed = applyChoice(retry, "runner", option.id);
    expect(installed.runner.clicks).toBe(4);
    expect(installed.runner.credits).toBe(
      before.runner.credits - offer.costs[0]!.credits!,
    );
    expect(installed.runner.rig.programs).toContain(target);
    expect(installed.runner.heap).toContain("filler_0");
    expect(installed.runnerTurnFlags?.runnerActionOrdinal).toBe(1);
    expect(installed.actionEconomy?.grants ?? []).toHaveLength(0);
    expectViacoxDisclosure(installed, target, revealEventId);
    expect(installed.eventLog.filter(event => event.privatePayload?.corp?.forcedGripReveals !== undefined)).toHaveLength(1);
    expectSingleInstallClick(before, installed);
    expectReplayStable(before, installed);
  });

  it("Bargain with Viacox consumes its forced install only after bank support", () => {
    const before = viacoxStateForRoll(6, 233);
    const chiba = installRunnerCard(before, 191, "viacox_bank", "resources");
    Object.assign(before.cardInstances[chiba]!, {
      faceup: false,
      rezzed: false,
      tapped: false,
    });
    before.runner.credits = 5;
    const grant = before.actionEconomy!.grants![0]!;
    const target = grant.targetCardInstanceId!;
    const offer = getLegalActions(before, "runner").find(
      (a) => a.type === "install_card" && a.payload?.cardId === target,
    )!;
    const waiting = applyLegal(before, "runner", offer);
    expect(waiting.runnerCostPenaltySupportWindow?.originalActionId).toBe(
      offer.actionId,
    );
    expect(waiting.runner.clicks).toBe(5);
    expect(waiting.runner.credits).toBe(5);
    expect(waiting.actionEconomy?.grants).toEqual([grant]);
    expect(waiting.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
      "actionCostClicks",
    );
    const funded = apply(
      waiting,
      "runner",
      (a) => a.type === "activated_card_ability" && a.payload?.cardId === chiba,
    );
    expect(funded.actionEconomy?.grants).toEqual([grant]);
    const changed = structuredClone(funded);
    const binding = changed.runnerCostPenaltySupportWindow!.installActionGrant!;
    binding.targetCardInstanceId = chiba;
    const rejected = applyAction(changed, {
      matchId: changed.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: changed.stateVersion,
    });
    expect(rejected.ok).toBe(false);
    expect(hashState(rejected.state)).toBe(hashState(changed));

    const installed = apply(
      funded,
      "runner",
      (a) =>
        a.actionId === offer.actionId &&
        a.payload?.runnerCostPenaltySupportContinuation === true,
    );
    expect(installed.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(installed.runner.clicks).toBe(4);
    expect(installed.runner.credits).toBe(2);
    expect(installed.runnerTurnFlags?.runnerActionOrdinal).toBe(1);
    expect(installed.runner.rig.programs).toContain(target);
    expect(installed.actionEconomy?.grants ?? []).toHaveLength(0);
    expectSingleInstallClick(before, installed);
    expectReplayStable(before, installed);
  });

  it("Bargain with Viacox installs a second Unique copy before resolving the required cleanup", () => {
    let state = viacoxStateForRoll(6, 204);
    const old = installRunnerCard(state, 204, "older_unique_copy", "resources");
    const target = state.actionEconomy?.grants?.[0]?.targetCardInstanceId;
    expect(target).toBeDefined();
    const before = structuredClone(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === target,
    );
    expect(state.runner.rig.resources).toContain(old);
    expect(state.runner.rig.resources).toContain(target);
    expect(state.pendingChoice?.source).toBe("rules.unique_cleanup");
    state = applyChoice(state, "runner", `keep_${old}`);
    expect(state.runner.rig.resources).toContain(old);
    expect(state.runner.heap).toContain(target);
    expectReplayStable(before, state);
  });

  it("Bargain with Viacox exposes the roll-6 chosen definition only to the entitled players", () => {
    const state = viacoxStateForRoll(6);
    const targetCardId = state.actionEconomy?.grants?.[0]?.targetCardInstanceId;
    expect(targetCardId).toBeDefined();
    expectViacoxDisclosure(state, targetCardId!, state.eventLog.at(-1)!.eventId);

    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1);
      const effect = Array.isArray(event?.publicPayload.resolvedEffects)
        ? event.publicPayload.resolvedEffects.find(
            (candidate) =>
              candidate &&
              typeof candidate === "object" &&
              (candidate as { sourceDefinitionId?: unknown })
                .sourceDefinitionId === BARGAIN_WITH_VIACOX,
          )
        : undefined;
      expect(effect).toMatchObject({
        kind: "gain_actions",
        visibility: "public",
        dieRoll: 6,
        restrictedActionFamily: "play_or_install_card",
      });
      expect(JSON.stringify(event)).not.toContain(targetCardId!);
      expect(effect).toMatchObject({ knownForcedGripCardDefinitionId: RUNNER_INSTALLABLE_HARDWARE });
    }
  });

  it("turn-bound extra-action grants expire if unused and consumed grants still compact", () => {
    let state = answerBoardMember(aiBoardStateForRoll(1), true);
    expect(state.actionEconomy?.grants).toHaveLength(1);
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    expect(state.actionEconomy?.grants).toHaveLength(1);
    state = apply(state, "corp", (action) => action.type === "end_turn");
    state = applyOptionalDiscard(state, "corp");
    expect(state.actionEconomy?.grants ?? []).toHaveLength(0);
    state = apply(state, "runner", (action) => action.type === "end_turn");
    state = applyOptionalDiscard(state, "runner");
    state = answerBoardMember(state, false);
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    expect(state.actionEconomy?.grants ?? []).toHaveLength(0);

    state = answerBoardMember(aiBoardStateForRoll(2), true);
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    expect(state.actionEconomy?.grants).toHaveLength(1);
    state.corp.clicks = 1;
    const pool = state.corp.credits;
    state = apply(state, "corp", (action) => action.type === "gain_credit");
    expect(state.corp.credits).toBe(pool + 1);
    expect(state.corp.clicks).toBe(0);
    expect(state.actionEconomy?.grants ?? []).toHaveLength(0);
  });

  it("Lucidrine Drip Feed builds Drip counters, grants actions, then resets for unpreventable core damage", () => {
    let state = baseState("pro017-drip");
    const dripId = installRunnerCard(
      state,
      LUCIDRINE_DRIP_FEED,
      "drip",
      "hardware",
    );
    clearRunnerGrip(state);
    addRunnerGrip(state, RUNNER_EVENT, "drip_damage_card");

    state = nextRunnerActionPhase(state);
    expect(state.cardInstances[dripId]?.counters?.drip).toBe(1);
    expect(state.runner.clicks).toBe(5);

    state = nextRunnerActionPhase(state);
    expect(state.cardInstances[dripId]?.counters?.drip).toBe(2);
    expect(state.runner.clicks).toBe(5);

    const coreBefore = state.runner.coreDamage;
    state = nextRunnerActionPhase(state);
    expect(state.cardInstances[dripId]?.counters?.drip ?? 0).toBe(0);
    expect(state.runner.coreDamage).toBe(coreBefore + 1);
  });
});

function toRunnerTurnFromCorpAction(state: GameState): GameState {
  let next = apply(state, "corp", (action) => action.type === "end_turn");
  next = applyOptionalDiscard(next, "corp");
  return next;
}
