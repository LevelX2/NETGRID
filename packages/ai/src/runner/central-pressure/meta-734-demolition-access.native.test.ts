import {
  applyAction,
  createGame,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  playerRuleQueries,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION,
  type CardDefinitionId,
  type GameState,
  type Side,
} from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { activeRunRootPlan } from "../run-window/run-window-origin";
import { buildAiDecisionInputDto } from "../../input-dto";
import { validateRunContext } from "../../input-dto/run-view";
import { runnerRunProjectionPreservesNormalAccess } from "../../actions/run-action-projection";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import { applyChoice, breakCurrentSubroutine } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

const demolition = 163;
const dwarf = 233;
const krash = 251;
const highlighter = 148;
const cheapWall = 450;
const costlyWall = 457;

function takeDeckCard(
  state: GameState,
  side: Side,
  definitionId: CardDefinitionId,
) {
  const zones =
    side === "runner"
      ? [state.runner.grip, state.runner.stack]
      : [state.corp.hq, state.corp.rd];
  for (const zone of zones) {
    const index = zone.findIndex(
      (id) => state.cardInstances[id]?.definitionId === definitionId,
    );
    if (index >= 0) {
      const [id] = zone.splice(index, 1);
      return state.cardInstances[id!]!;
    }
  }
  throw Error("Missing fixture card " + definitionId);
}

afterEach(resetResidentPlanPortfolioMemory);

function fixture(
  expensive = false,
  serverId: "rd" | "r1" = "rd",
  credits = expensive ? 60 : 21,
  wallCount = 2,
  redirect = false,
) {
  const decks = ORIGINALSET_DEFAULT_DECKS;
  const runnerDeck = {
    ...decks.runner,
    cards: [
      ...decks.runner.cards,
      { id: demolition, quantity: 3 },
      { id: highlighter, quantity: 1 },
    ],
  };
  const corpDeck = {
    ...decks.corp,
    cards: [
      ...decks.corp.cards,
      { id: cheapWall, quantity: 1 },
      { id: costlyWall, quantity: wallCount },
    ],
  };
  const state = createGame({
    seed: "demolition-real-run-replacement",
    setupMode: "completed",
    runnerDeck,
    corpDeck,
  });
  const event = takeDeckCard(state, "runner", demolition);
  event.zone = { side: "runner", zone: "grip" };
  state.runner.grip.push(event.instanceId);
  for (const definition of [expensive ? krash : dwarf, highlighter]) {
    const card = takeDeckCard(state, "runner", definition);
    card.zone = { side: "runner", zone: "rig" };
    card.faceup = true;
    card.rezzed = true;
    state.runner.rig.programs.push(card.instanceId);
  }
  for (const definition of [
    432,
    426,
  ]) {
    const card = takeDeckCard(state, "corp", definition);
    card.controller = "runner";
    card.zone = { side: "runner", zone: "scoreArea" };
    card.faceup = true;
    state.runner.scoreArea.push(card.instanceId);
  }
  if (serverId === "r1") {
    state.corp.servers.push({
      id: serverId,
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [],
    });
  }
  const fort = state.corp.servers.find((server) => server.id === serverId)!;
  for (const definition of expensive
    ? Array<CardDefinitionId>(wallCount).fill(costlyWall)
    : [cheapWall]) {
    const ice = takeDeckCard(state, "corp", definition);
    ice.zone = { side: "corp", zone: "serverIce", serverId };
    ice.faceup = true;
    ice.rezzed = true;
    fort.ice.push(ice.instanceId);
  }
  state.runner.credits = credits;
  state.runner.clicks = 4;
  state.corp.credits = 5;
  state.phase = "runner_action_phase";
  state.activeSide = "runner";
  state.timingPoint = "runner_action.main";
  const siren = redirect
    ? addRezzedCorpRootForTest(state, 132, "r2", "demolition_siren")
    : undefined;
  if (siren) addRezzedCorpIceForTest(state, 449, "r2", "demolition_dest_wall");
  const actions = getLegalActions(state, "runner");
  const selected = actions.find(
    (action) =>
      action.source === event.instanceId &&
      action.payload?.serverId === serverId,
  );
  if (!selected) throw Error("Missing native R&D Event");
  const input = buildAiDecisionInputDto({
    matchId: state.matchId,
    playerView: getPlayerView(state, "runner"),
    legalActions: actions,
    eventTail: [],
    side: "runner",
    difficulty: "hard",
    seed: state.seed,
    decisionId: state.matchId + ":demolition",
    actionNumber: state.stateVersion,
    profileId: "runner-ai-v0.9-hard",
  });
  const targets = evaluateRunnerRunTargets({ input });
  const eventTarget = targets.find(
    (target) => target.actionId === selected.actionId,
  );
  const basic = actions.find((action) => action.type === "start_run" && action.payload?.serverId === serverId);
  const normal = targets.find((target) => target.actionId === basic?.actionId);
  if (!eventTarget || !normal) throw Error("Missing native comparison routes");
  return { state, input, selected, eventTarget, normal, runnerDeck, corpDeck, siren };
}

describe("Demolition Run's native successful-run replacement", () => {
  it("quotes the current ICE and tags without an Agenda or Mole access bonus", () => {
    const { state, input, selected, eventTarget, normal } = fixture();
    expect(input.playerView.own.agendaPoints).toBe(5);
    expect(selected.payload).toMatchObject({
      successfulRunAccessReplacement: "trash_rezzed_ice_on_fort_and_tag_runner",
      runnerFortIceTrashQuoteSchemaVersion:
        RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION,
      runnerFortIceTrashQuoteStateVersion: state.stateVersion,
      runnerFortIceTrashServerId: "rd",
      runnerFortIceTrashRezzedIceCount: 1,
      runnerFortIceTrashTagsAdded: 3,
    });
    expect(eventTarget).toMatchObject({
      accessPayoff: "known_low_value",
      accessNoveltyRatio: 0,
      knownAccessState: "known_no_current_payoff",
      multiaccessAvailable: false,
      runActionProjection: {
        accessReplacement: "trash_rezzed_ice_on_fort_and_tag_runner",
        successfulRunSelfTags: 3,
      },
    });
    expect(runnerRunProjectionPreservesNormalAccess(input, eventTarget.runActionProjection)).toBe(false);
    expect(eventTarget.fortIceTrashObjective).toBeUndefined();
    expect(normal.multiaccessAvailable).toBe(true);
    expect(runnerRunProjectionPreservesNormalAccess(input, normal.runActionProjection)).toBe(true);
    expect(normal.score).toBeGreaterThan(eventTarget.score);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: selected.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(applied.ok).toBe(true);
    if (applied.ok) {
      expect(applied.state.run).toMatchObject({
        successfulRunAccessReplacement:
          "trash_rezzed_ice_on_fort_and_tag_runner",
        successfulRunRunnerTagGain: 3,
      });
    }
  });

  it("accepts the Engine's zero trash targets and makes a bound legal decision at a protected fort", () => {
    // Controlled fixture, but all offers and the free AI decision are native.
    const { state, runnerDeck } = fixture(true, "r1");
    const unprotected = getLegalActions(state, "runner").find(
      (action) =>
        action.payload?.successfulRunAccessReplacement ===
          "trash_rezzed_ice_on_fort_and_tag_runner" &&
        action.payload.serverId === "r1",
    )!;
    expect(unprotected.payload?.runnerFortIceTrashRezzedIceCount).toBe(2);
    expect(validateGameState(state).ok).toBe(true);
    addRezzedCorpRootForTest(state, 1310, "r1", "p28_scalper");
    expect(validateGameState(state).ok).toBe(true);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "demolition-protected-runner",
        side: "runner",
        cards: runnerDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    const selected = input.legalActions.find(
      (action) =>
        action.payload?.successfulRunAccessReplacement ===
          "trash_rezzed_ice_on_fort_and_tag_runner" &&
        action.payload.serverId === "r1",
    )!;
    expect(selected.payload?.runnerFortIceTrashRezzedIceCount).toBe(0);
    const decision = chooseAiAction(input, playerRuleQueries(state, "runner"));
    if (!decision.actionId) throw Error("Missing selected legal action");
    const target = evaluateRunnerRunTargets({ input }).find(
      (target) => target.actionId === selected.actionId,
    )!;
    expect(target.knownAccessState).toBe("known_no_current_payoff");
    expect(target.fortIceTrashObjective).toBeUndefined();
    expect(target.evidence).toContain(
      "fort_ice_trash_one_run_liquid_savings:0",
    );
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    expect(applied.ok).toBe(true);
  });

  it.each([true, false])(
    "rebinds the native replacement throughout a controlled run (protected=%s)",
    (protectedFort) => {
      let { state, selected, runnerDeck } = fixture(true, "r1");
      if (protectedFort)
        addRezzedCorpRootForTest(state, 1310, "r1", "p28_scalper");
      const fortIce = [
        ...state.corp.servers.find((server) => server.id === "r1")!.ice,
      ];
      const initial = structuredClone(state);
      selected = getLegalActions(state, "runner").find(
        (action) =>
          action.payload?.successfulRunAccessReplacement ===
            "trash_rezzed_ice_on_fort_and_tag_runner" &&
          action.payload.serverId === "r1",
      )!;
      const started = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: selected.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!started.ok) throw Error(started.error.code);
      state = started.state;
      for (let step = 0; state.run && step < 30; step++) {
        const side = state.activeSide;
        if (side === "runner") {
          const input = buildAiDecisionInput(state, side, {
            difficulty: "hard",
            ownDeckSnapshot: {
              deckSnapshotId: "demolition-control-runner",
              side,
              cards: runnerDeck.cards.map((card) => ({
                cardId: card.id,
                quantity: card.quantity,
              })),
            },
          });
          expect(
            input.playerView.run?.successfulRunFortIceTrashQuote,
          ).toMatchObject({
            stateVersion: state.stateVersion,
            serverId: "r1",
            sourceCardInstanceId: selected.source,
            rezzedIceCount: protectedFort ? 0 : 2,
            tagsAdded: 3,
          });
          expect(
            getPlayerView(state, "corp").run?.successfulRunFortIceTrashQuote,
          ).toBeUndefined();
          if (
            state.run.phase === "encounter_ice" &&
            !state.run.brokenSubroutineIndexes.includes(0)
          ) {
            state = breakCurrentSubroutine(state, krash, 0);
            continue;
          }
        }
        const offers = getLegalActions(state, side);
        const action = offers.find((offer) => offer.type === "continue_run");
        if (!action)
          throw Error(
            `Missing controlled continuation ${state.timingPoint}: ${offers.map((offer) => offer.type).join(",")}`,
          );
        const applied = applyAction(state, {
          matchId: state.matchId,
          side,
          actionId: action.actionId,
          clientKnownStateVersion: state.stateVersion,
        });
        if (!applied.ok) throw Error(applied.error.code);
        state = applied.state;
      }
      expect(state.run).toBeUndefined();
      expect(state.runner.tags).toBe(initial.runner.tags + 3);
      if (protectedFort)
        expect(
          state.corp.servers.find((server) => server.id === "r1")?.ice,
        ).toEqual(fortIce);
      else
        expect(
          state.corp.servers.find((server) => server.id === "r1"),
        ).toBeUndefined();
      expect(
        fortIce.every(
          (ice) => state.corp.archives.includes(ice) === !protectedFort,
        ),
      ).toBe(true);
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      if (!replay.ok) throw Error("Replay failed");
      expect(hashState(replay.state)).toBe(hashState(state));
      expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
      expect(replay.state.eventLog).toEqual(state.eventLog);
      for (const side of ["runner", "corp"] as const)
        expect(getPlayerView(replay.state, side)).toEqual(
          getPlayerView(state, side),
        );
    },
  );

  it("rejects malformed or oversized quotes and gives no unsupported partial clearance credit", () => {
    const { state, input, selected, eventTarget } = fixture(true);
    expect(eventTarget.knownAccessState).toBe("known_payoff");
    const mutate = (count: number) => {
      const damaged = structuredClone(input);
      damaged.legalActions.find(
        (action) => action.actionId === selected.actionId,
      )!.payload!.runnerFortIceTrashRezzedIceCount = count;
      return damaged;
    };
    for (const count of [-1, 0.5, 3])
      expect(() => evaluateRunnerRunTargets({ input: mutate(count) })).toThrow(
        "runner_fort_ice_trash_replacement_quote_invalid",
      );
    // Synthetic count-only boundary, NOT a currently reachable partial board:
    // protection in the present native fort is all-or-nothing for its ICE.
    const partial = evaluateRunnerRunTargets({ input: mutate(1) }).find(
      (target) => target.actionId === selected.actionId,
    )!;
    expect(partial.knownAccessState).toBe("known_no_current_payoff");
    expect(partial.fortIceTrashObjective).toBeUndefined();
    expect(partial.evidence).toContain(
      "fort_ice_trash_one_run_liquid_savings:0",
    );
    const started = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: selected.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!started.ok) throw Error(started.error.code);
    const current = getPlayerView(started.state, "runner");
    expect(() => validateRunContext(current)).not.toThrow();
    for (const change of [
      { rezzedIceCount: -1 },
      { rezzedIceCount: 0.5 },
      { rezzedIceCount: 3 },
      { stateVersion: 0 },
      { serverId: "hq" as const },
    ]) {
      const forged = structuredClone(current);
      Object.assign(forged.run!.successfulRunFortIceTrashQuote!, change);
      expect(() => validateRunContext(forged)).toThrow(
        "Invalid Engine active successful-run ICE-trash quote.",
      );
    }
  });

  it("keeps successful-run tolls out of the known ICE clearance savings", () => {
    const { state, eventTarget, selected } = fixture(true);
    const baseSaving = eventTarget.evidence.find((code) =>
      code.startsWith("fort_ice_trash_one_run_liquid_savings:"),
    );
    expect(baseSaving).toBeDefined();
    addRezzedCorpRootForTest(state, 725, "rd", "demolition_toll");
    const actions = getLegalActions(state, "runner");
    const targetAction = actions.find(
      (action) =>
        action.source === selected.source && action.payload?.serverId === "rd",
    )!;
    const input = buildAiDecisionInputDto({
      matchId: state.matchId,
      playerView: getPlayerView(state, "runner"),
      legalActions: actions,
      eventTail: [],
      side: "runner",
      difficulty: "hard",
      seed: state.seed,
      decisionId: state.matchId + ":demolition-toll",
      actionNumber: state.stateVersion,
      profileId: "runner-ai-v0.9-hard",
    });
    const target = evaluateRunnerRunTargets({ input }).find(
      (target) => target.actionId === targetAction.actionId,
    )!;
    expect(
      target.evidence.some((code) =>
        code.startsWith("successful_run_toll_pay:"),
      ),
    ).toBe(true);
    expect(target.evidence).toContain(baseSaving);
    expect(target.creditsAfterRun).toBeLessThan(eventTarget.creditsAfterRun);
  });

  it("retains a positive payoff for clearing two expensive ICE", () => {
    const { state, input, selected, eventTarget } = fixture(true);
    expect(eventTarget).toMatchObject({
      accessPayoff: "access_bonus",
      knownAccessState: "known_payoff",
      accessNoveltyRatio: 0,
      multiaccessAvailable: false,
    });
    expect(runnerRunProjectionPreservesNormalAccess(input, eventTarget.runActionProjection)).toBe(false);
    expect(selected.payload?.runnerFortIceTrashRezzedIceCount).toBe(2);
    expect(eventTarget.fortIceTrashObjective).toMatchObject({
      actionId: selected.actionId,
      sourceCardInstanceId: selected.source,
      serverId: "rd",
      observedAtStateVersion: state.stateVersion,
      tagsAdded: 3,
    });
  });

  it("admits no empty Remote follow-up despite positive known cash savings", () => {
    const { eventTarget } = fixture(true, "r1");
    expect(eventTarget).toMatchObject({
      accessPayoff: "known_low_value",
      knownAccessState: "known_no_current_payoff",
      scoreThreat: false,
    });
    expect(eventTarget.fortIceTrashObjective).toBeUndefined();

  });

  it("does not spend the cash needed to remove the Event's tags", () => {
    const { eventTarget } = fixture(true, "rd", 23);
    expect(eventTarget.creditsAfterRun).toBeLessThan(6);
    expect(eventTarget.knownAccessState).toBe("known_no_current_payoff");
    expect(eventTarget.fortIceTrashObjective).toBeUndefined();
  });

  it("carries a worthwhile Event through native pumps, breaks and the ICE-trash replacement", () => {
    const prepared = fixture(true, "rd", 80, 4);
    let state = prepared.state;
    for (const id of state.runner.scoreArea.splice(0)) {
      state.cardInstances[id]!.controller = "corp";
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      state.cardInstances[id]!.faceup = false;
      state.corp.rd.push(id);
    }
    const mole = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.definitionId === highlighter,
    )!;
    state.runner.rig.programs.splice(
      state.runner.rig.programs.indexOf(mole),
      1,
    );
    state.cardInstances[mole]!.zone = { side: "runner", zone: "stack" };
    state.cardInstances[mole]!.faceup = false;
    state.cardInstances[mole]!.rezzed = false;
    state.runner.stack.push(mole);
    for (const id of state.runner.grip.slice()) {
      if (state.cardInstances[id]?.definitionId === demolition) continue;
      state.runner.grip.splice(state.runner.grip.indexOf(id), 1);
      state.runner.stack.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    for (const id of state.runner.stack.filter(
      (id) => state.cardInstances[id]?.definitionId === demolition,
    )) {
      state.runner.stack.splice(state.runner.stack.indexOf(id), 1);
      state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      state.runner.grip.push(id);
    }
    const snapshot = (side: Side) => ({
      deckSnapshotId: `demolition-native-${side}`,
      side,
      cards: (side === "runner"
        ? prepared.runnerDeck
        : prepared.corpDeck
      ).cards.map((card) => ({ cardId: card.id, quantity: card.quantity })),
    });
    const inputFor = (side: Side) =>
      buildAiDecisionInput(state, side, {
        difficulty: "hard",
        ownDeckSnapshot: snapshot(side),
      });
    for (const id of state.corp.hq.splice(0)) {
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const initial = inputFor("runner");
    const start = chooseAiAction(initial);
    expect(start.fallbackUsed || start.timeoutUsed).toBe(false);
    const selected = initial.legalActions.find(
      (action) => action.actionId === start.actionId,
    );
    if (!selected) throw Error("The selected Event is not an Engine offer");
    expect(
      selected.payload?.successfulRunAccessReplacement,
      start.actionId,
    ).toBe("trash_rezzed_ice_on_fort_and_tag_runner");
    const plan = start.decisionDebug?.planFirstDecision;
    const rootId = plan?.rootPlanInstanceId;
    expect(plan?.portfolio.find(
      (instance) => instance.instanceId === rootId,
    )?.moduleId).toBe("runner.pressure_central");
    const played = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: selected.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!played.ok) throw Error(played.error.message);
    state = played.state;
    const initialRun = inputFor("runner");
    expect(
      activeRunRootPlan(residentPlanPortfolioSnapshot(initialRun), initialRun),
    ).toMatchObject({
      instanceId: rootId,
      accessCommitment: {
        intendedAction: "replace_access",
        fortIceTrashObjective: {
          actionId: start.actionId,
          serverId: "rd",
          tagsAdded: 3,
        },
      },
    });
    expect(
      initialRun.playerView.run?.successfulRunFortIceTrashQuote,
    ).toMatchObject({
      runId: state.run?.runId,
      stateVersion: state.stateVersion,
      serverId: "rd",
      sourceCardInstanceId: selected?.source,
      rezzedIceCount: 4,
      tagsAdded: 3,
    });
    expect(
      getPlayerView(state, "corp").run?.successfulRunFortIceTrashQuote,
    ).toBeUndefined();

    const actionTypes: string[] = [];
    for (let step = 0; state.run && step < 40; step++) {
      const side = state.activeSide;
      const input = inputFor(side);
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action).toBeDefined();
      actionTypes.push(action.type);
      if (
        action.type === "pump_breaker" ||
        action.type === "break_subroutine"
      ) {
        expect(
          decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
        ).toBe(rootId);
        expect(
          decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
        ).toBe("runner.convert_run_window");
      }
      const applied = applyAction(state, {
        matchId: state.matchId,
        side,
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
      if (!applied.ok) throw Error(applied.error.message);
      state = applied.state;
    }
    expect(state.run).toBeUndefined();
    expect(actionTypes).toContain("pump_breaker");
    expect(actionTypes).toContain("break_subroutine");
    expect(actionTypes).not.toContain("access_card");
    expect(
      state.corp.servers.find((server) => server.id === "rd")?.ice,
    ).toEqual([]);
    expect(state.runner.tags).toBe(3);
  });

  it("does not reuse the original demolition quote after a native Siren redirect", () => {
    const { state, input, selected, eventTarget, siren } = fixture(
      true,
      "rd",
      60,
      2,
      true,
    );
    expect(selected.payload).toMatchObject({
      runnerFortIceTrashServerId: "rd",
      runnerFortIceTrashRezzedIceCount: 2,
    });
    if (!siren) throw Error("missing native Siren");
    const publicSiren = publicInstallationOf(state, siren);
    expect(eventTarget.runStartRedirects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          targetServerId: "r2",
          sourceCardInstanceId: publicSiren,
          sourceDefinitionId: 132,
        }),
      ]),
    );
    expect(eventTarget.runActionProjection.accessReplacement).toBe(
      "trash_rezzed_ice_on_fort_and_tag_runner",
    );
    expect(eventTarget.multiaccessAvailable).toBe(false);
    const started = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: selected.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!started.ok) throw Error(started.error.code);
    const redirected = applyChoice(started.state, "corp", `redirect_${siren}`);
    expect(redirected.run?.attackedServerId).toBe("r2");
    expect(
      getPlayerView(redirected, "runner").run?.successfulRunFortIceTrashQuote,
    ).toMatchObject({
      serverId: "r2",
      rezzedIceCount: 1,
      tagsAdded: 3,
      stateVersion: redirected.stateVersion,
    });
    expect(
      replayEvents(state, redirected.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(redirected),
    });
    const forged = structuredClone(input);
    forged.legalActions.find(
      (a) => a.actionId === selected.actionId,
    )!.payload!.runnerFortIceTrashServerId = "r2";
    expect(() => evaluateRunnerRunTargets({ input: forged })).toThrow(
      "runner_fort_ice_trash_replacement_quote_invalid",
    );
  });

  it("does not silently assign an ordinary access when the bound quote is missing", () => {
    const { input, selected } = fixture();
    const action = input.legalActions.find(
      (action) => action.actionId === selected.actionId,
    )!;
    delete action.payload!.runnerFortIceTrashQuoteStateVersion;
    expect(() => evaluateRunnerRunTargets({ input })).toThrow(
      "runner_fort_ice_trash_replacement_quote_invalid",
    );
  });
});
