import { it, expect } from "vitest";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { deckSnapshotForSimulation } from "./simulation-config-helpers";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  apply,
  edgerunnerInstallWindowStart,
  passRestrictedCorpInstallWindow,
  MECHANIC_SMOKE_DECKS,
  installRunnerProgramForTest,
  setCardCounterForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  getLegalActions,
  applyAction,
  hashState,
  replayEvents,
} from "@netgrid/engine";
const original = MECHANIC_SMOKE_DECKS.globalModifiers.corp;
const deck = {
  ...original,
  cards: [
    { id: 501, quantity: 1 },
    { id: 116, quantity: 1 },
    ...original.cards,
  ],
};
it("after closing paid installation priority a current Corp plan must classify and bind a real remaining offer", () => {
  const f = edgerunnerInstallWindowStart();
  const rezzed = apply(
    f.first,
    "corp",
    (a) => a.type === "rez_card" && a.source === f.asset,
  );
  const passed = passRestrictedCorpInstallWindow(rezzed, "corp");
  const closed = passRestrictedCorpInstallWindow(passed, "runner");
  const legal = getLegalActions(closed, "corp");
  expect(legal.some((a) => a.type === "install_card")).toBe(true);
  expect(
    legal.some(
      (a) =>
        a.payload?.actionEconomyAbility ===
        "decline_edgerunner_temps_install_actions",
    ),
  ).toBe(true);
  const before = hashState(closed);
  resetResidentPlanPortfolioMemory();
  const input = buildAiDecisionInput(closed, "corp", {
    ownDeckSnapshot: deckSnapshotForSimulation(deck, closed.deckMetadata?.corp),
    decisionId: "p33-red:" + closed.stateVersion,
    profileId: "p32-measurement",
  });
  const d = chooseAiAction(
    input,
    simulationEngineRuntimeOptions(closed, "corp"),
  );
  const a = legal.find((a) => a.actionId === d.actionId)!;
  expect(a?.expiresAtStateVersion).toBe(closed.stateVersion);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const plan = d.decisionDebug?.planFirstDecision;
  expect(plan?.lane).toBe("plan");
  expect(plan?.route).toMatchObject({
    actionId: a.actionId,
    stateVersion: closed.stateVersion,
    planInstanceId: plan?.leafExecutorInstanceId,
    stepId: plan?.selectedStep?.stepId,
  });
  const result = applyAction(closed, {
    matchId: closed.matchId,
    side: "corp",
    actionId: a.actionId,
    clientKnownStateVersion: closed.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  expect(result.ok).toBe(true);
  expect(hashState(closed)).toBe(before);
  if (result.ok) {
    const replay = replayEvents(
      closed,
      result.state.eventLog.slice(closed.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(result.state));
    expect(replay.state.randomDrawRecords).toEqual(
      result.state.randomDrawRecords,
    );
  }
});

import { createGame } from "@netgrid/engine";
import { applyChoice } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState, Side } from "@netgrid/shared";

const runnerDeck = MECHANIC_SMOKE_DECKS.globalModifiers.runner;
function regularFixture() {
  const initial = createGame({
    seed: "p33-fixture-0",
    agendaPointsToWin: 7,
    runnerDeck,
    corpDeck: deck,
  });
  let s = applyChoice(initial, "runner", "keep");
  s = applyChoice(s, "corp", "keep");
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  const card = (id: number) =>
    s.corp.hq.find((x) => s.cardInstances[x]!.definitionId === id)!;
  const edge = card(501),
    asset = card(116);
  s = apply(s, "corp", (a) => a.type === "play_operation" && a.source === edge);
  const first = apply(
    s,
    "corp",
    (a) => a.type === "install_card" && a.source === asset,
  );
  const rezzed = apply(
    first,
    "corp",
    (a) => a.type === "rez_card" && a.source === asset,
  );
  const runnerPriority = passRestrictedCorpInstallWindow(rezzed, "corp");
  const closed = passRestrictedCorpInstallWindow(runnerPriority, "runner");
  return { initial, first, rezzed, runnerPriority, closed, edge, asset };
}
function inputFor(s: GameState, side: Side) {
  return buildAiDecisionInput(s, side, {
    ownDeckSnapshot: deckSnapshotForSimulation(
      side === "corp" ? deck : runnerDeck,
      s.deckMetadata?.[side],
    ),
    decisionId: "u61:" + side + ":" + s.stateVersion,
    profileId: "p32-measurement",
  });
}
it("regular setup reaches exact P33 V8 and must decide a current bound Corp action", () => {
  const f = regularFixture(),
    s = f.closed;
  expect(s.stateVersion).toBe(8);
  expect(hashState(s)).toBe("fnv1a:7ec6fb20");
  const offers = getLegalActions(s, "corp");
  expect(offers).toHaveLength(10);
  expect(
    offers.some(
      (a) =>
        a.payload?.actionEconomyAbility ===
        "decline_edgerunner_temps_install_actions",
    ),
  ).toBe(true);
  resetResidentPlanPortfolioMemory();
  const d = chooseAiAction(
    inputFor(s, "corp"),
    simulationEngineRuntimeOptions(s, "corp"),
  );
  const actual = offers.find((a) => a.actionId === d.actionId)!;
  expect(actual.expiresAtStateVersion).toBe(s.stateVersion);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const route = d.decisionDebug?.planFirstDecision?.route;
  expect(route).toMatchObject({
    actionId: actual.actionId,
    stateVersion: s.stateVersion,
  });
});

import {
  hiddenTwin,
  playerOutput,
} from "../../../engine/src/test-fixtures/hidden-information-twin";
import { sanitizeLegalActionPayload } from "../input-dto/legal-action-payload";
import { actionCapacityProjectionForLegalAction } from "../actions/action-capacity-projection";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { currentCorpRestrictedInstallSequence } from "../actions/restricted-install-window";
import { getPlayerView } from "@netgrid/engine";
const catalogRunner = {
  id: "standard_runner_bit_denial_lock",
  name: "Bit-Denial Lock",
  side: "runner",
  identity: 587,
  cards: [
    { id: 251, quantity: 2 },
    { id: 280, quantity: 3 },
    { id: 292, quantity: 3 },
    { id: 296, quantity: 3 },
    { id: 298, quantity: 3 },
    { id: 307, quantity: 3 },
    { id: 309, quantity: 3 },
    { id: 317, quantity: 3 },
    { id: 320, quantity: 3 },
    { id: 321, quantity: 1 },
    { id: 330, quantity: 3 },
    { id: 347, quantity: 2 },
    { id: 366, quantity: 2 },
    { id: 373, quantity: 2 },
    { id: 377, quantity: 3 },
    { id: 380, quantity: 2 },
    { id: 385, quantity: 3 },
    { id: 351, quantity: 1 },
  ],
} as const;
const catalogCorp = {
  id: "standard_corp_trq18_a3_1",
  name: "TRQ 18 \u2013 Rio Reiser",
  side: "corp",
  identity: 3,
  cards: [
    { id: 90, quantity: 4 },
    { id: 473, quantity: 3 },
    { id: 93, quantity: 1 },
    { id: 459, quantity: 2 },
    { id: 96, quantity: 2 },
    { id: 490, quantity: 1 },
    { id: 487, quantity: 1 },
    { id: 74, quantity: 1 },
    { id: 103, quantity: 1 },
    { id: 454, quantity: 1 },
    { id: 73, quantity: 2 },
    { id: 418, quantity: 1 },
    { id: 432, quantity: 2 },
    { id: 408, quantity: 2 },
    { id: 67, quantity: 2 },
    { id: 132, quantity: 4 },
    { id: 570, quantity: 4 },
    { id: 579, quantity: 3 },
    { id: 575, quantity: 4 },
    { id: 564, quantity: 1 },
    { id: 571, quantity: 1 },
    { id: 124, quantity: 1 },
    { id: 508, quantity: 1 },
    { id: 500, quantity: 3 },
    { id: 501, quantity: 2 },
  ],
} as const;

function executeDecision(
  s: GameState,
  side: Side,
  d: ReturnType<typeof chooseAiAction>,
) {
  if (!d.actionId) throw Error("No current decision action");
  const result = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: d.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error("native rejection");
  const replay = replayEvents(
    s,
    result.state.eventLog.slice(s.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(result.state));
  expect(replay.state.randomDrawRecords).toEqual(
    result.state.randomDrawRecords,
  );
  return result.state;
}
function chooseFor(s: GameState, side: Side) {
  return chooseAiAction(
    inputFor(s, side),
    simulationEngineRuntimeOptions(s, side),
  );
}
function exactStop(s: GameState) {
  return getLegalActions(s, "corp").find(
    (a) =>
      a.payload?.actionEconomyAbility ===
      "decline_edgerunner_temps_install_actions",
  )!;
}
it("regular V8 schedules a productive second installation, with remaining grant and native requote", () => {
  const f = regularFixture(),
    s = f.closed;
  resetResidentPlanPortfolioMemory();
  const d = chooseFor(s, "corp");
  const actual = getLegalActions(s, "corp").find(
    (a) => a.actionId === d.actionId,
  )!;
  expect(actual.type).toBe("install_card");
  expect(s.corp.clicks).toBe(4);
  const next = executeDecision(s, "corp", d);
  expect(next.corp.clicks).toBe(3);
  expect(
    next.corpTurnFlags?.restrictedActionGrants?.edgerunner_temps_install
      ?.remainingActions,
  ).toBe(1);
  expect(
    getLegalActions(next, "corp").some(
      (a) =>
        a.payload?.actionEconomyAbility === "pass_restricted_install_window",
    ),
  ).toBe(true);
  expect(
    getLegalActions(next, "corp").some((a) => a.actionId === actual.actionId),
  ).toBe(false);
  const rp = passRestrictedCorpInstallWindow(next, "corp"),
    continued = passRestrictedCorpInstallWindow(rp, "runner");
  const follow = chooseFor(continued, "corp");
  const followActual = getLegalActions(continued, "corp").find(
    (a) => a.actionId === follow.actionId,
  )!;
  expect(followActual.expiresAtStateVersion).toBe(continued.stateVersion);
  expect(follow.fallbackUsed || follow.timeoutUsed).toBe(false);
  executeDecision(continued, "corp", follow);
});
it("real catalog P33 V7 and a true grant stop versus paid interleave", () => {
  const runner = { ...catalogRunner, cards: [...catalogRunner.cards] },
    corp = { ...catalogCorp, cards: [...catalogCorp.cards] };
  const initial = createGame({
    seed: "p33-catalog-5",
    agendaPointsToWin: 7,
    runnerDeck: runner,
    corpDeck: corp,
    rulesFormatId: "unlimited",
  });
  let s = applyChoice(initial, "runner", "keep");
  s = applyChoice(s, "corp", "keep");
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  const edge = s.corp.hq.find(
    (id) => s.cardInstances[id]!.definitionId === 501,
  )!;
  const asset = s.corp.hq.find(
    (id) => s.cardInstances[id]!.definitionId === 579,
  )!;
  s = apply(s, "corp", (a) => a.type === "play_operation" && a.source === edge);
  const first = apply(
    s,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === asset &&
      a.payload?.serverId === "new_remote",
  );
  const pass = getLegalActions(first, "corp").find(
    (a) => a.payload?.actionEconomyAbility === "pass_restricted_install_window",
  )!;
  expect(
    actionCapacityProjectionForLegalAction(pass).preExistingActionCost,
  ).toBe(0);
  const rp = passRestrictedCorpInstallWindow(first, "corp"),
    closed = passRestrictedCorpInstallWindow(rp, "runner");
  expect(closed.stateVersion).toBe(7);
  expect(hashState(closed)).toBe("fnv1a:b520a2fc");
  const input = buildAiDecisionInput(closed, "corp", {
    ownDeckSnapshot: deckSnapshotForSimulation(corp, closed.deckMetadata?.corp),
    decisionId: "u61-catalog:" + closed.stateVersion,
    profileId: "p32-measurement",
  });
  const stop = exactStop(closed),
    dto = input.legalActions.find((a) => a.actionId === stop.actionId)!;
  expect(dto.payload?.restrictedActionGrantSourceInstanceId).toBe(edge);
  expect(dto.payload?.restrictedActionGrantSourceDefinitionId).toBe(501);
  expect(actionCapacityProjectionForLegalAction(dto)).toMatchObject({
    listedActionCost: 0,
    preExistingActionCost: 2,
    netCurrentTurnActionDelta: -2,
  });
  resetResidentPlanPortfolioMemory();
  const d = chooseAiAction(
    input,
    simulationEngineRuntimeOptions(closed, "corp"),
  );
  expect(d.actionId).toBe(stop.actionId);
  const plan = d.decisionDebug?.planFirstDecision;
  expect(plan?.route).toMatchObject({
    semanticActionType: "turn_flow.stop_restricted_action_sequence",
    actionId: stop.actionId,
    stateVersion: closed.stateVersion,
    capabilityId: "stop_after_installation_owner_declines",
  });
  expect(plan?.turnPlanning?.boundary).toMatchObject({
    kind: "engine_continuation",
    optionalityMinimum: 2,
    optionalityMaximum: 2,
  });
  expect(plan?.turnPlanning?.selectedLine.stopReason).toBe(
    "observation_boundary",
  );
  expect(plan?.turnPlanning?.evidenceCodes).toContain(
    "restricted_install_stop_owner_declines_verified",
  );
  for (const offer of input.legalActions.filter(
    (a) => a.type === "install_card",
  ))
    expect(plan?.dispositions).toContainEqual(
      expect.objectContaining({
        actionId: offer.actionId,
        disposition: "explicitly_nonproductive",
      }),
    );
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const after = executeDecision(closed, "corp", d);
  expect(closed.corp.clicks).toBe(4);
  expect(after.corp.clicks).toBe(2);
  expect(
    after.corpTurnFlags?.restrictedActionGrants?.edgerunner_temps_install,
  ).toBeUndefined();
  expect(after.activeSide).toBe("corp");
  expect(exactStop(after)).toBeUndefined();
  const replay = replayEvents(
    initial,
    after.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
  const stale = applyAction(after, {
    matchId: after.matchId,
    side: "corp",
    actionId: stop.actionId,
    clientKnownStateVersion: closed.stateVersion,
  });
  expect(stale.ok).toBe(false);
  expect(hashState(stale.state)).toBe(hashState(after));
  const exhausted = applyAction(after, {
    matchId: after.matchId,
    side: "corp",
    actionId: stop.actionId,
    clientKnownStateVersion: after.stateVersion,
  });
  expect(exhausted.ok).toBe(false);
  expect(hashState(exhausted.state)).toBe(hashState(after));
  const replayed = replay.state;
  for (const side of ["corp", "runner"] as const)
    expect(playerOutput(replayed, side)).toEqual(playerOutput(after, side));
  const updatedInput = buildAiDecisionInput(after, "corp", {
    ownDeckSnapshot: deckSnapshotForSimulation(corp, after.deckMetadata?.corp),
    decisionId: "u61-catalog:" + after.stateVersion,
    profileId: "p32-measurement",
  });
  for (const continued of [true, false]) {
    if (!continued) resetResidentPlanPortfolioMemory();
    const next = chooseAiAction(
      updatedInput,
      simulationEngineRuntimeOptions(after, "corp"),
    );
    const nextAction = updatedInput.legalActions.find(
      (a) => a.actionId === next.actionId,
    )!;
    expect(nextAction.expiresAtStateVersion).toBe(after.stateVersion);
    expect(
      nextAction.payload?.restrictedActionGrantRemainingActions,
    ).toBeUndefined();
    expect(next.fallbackUsed || next.timeoutUsed).toBe(false);
    executeDecision(after, "corp", next);
  }
});
it("native stop grant is owner-only and current source/version-bound", () => {
  const { closed: s, runnerPriority, edge } = regularFixture();
  const input = inputFor(s, "corp");
  const dtoStop = input.legalActions.find(
    (a) => a.actionId === exactStop(s).actionId,
  )!;
  expect(dtoStop.payload?.restrictedActionGrantSourceInstanceId).toBe(edge);
  expect(
    playerOutput(s, "corp").offer.legalActions.some(
      (a) => a.payload?.restrictedActionGrantSourceInstanceId !== undefined,
    ),
  ).toBe(false);
  expect(
    getPlayerView(s, "runner").legalActions.some(
      (a) => a.payload?.restrictedActionGrantSourceInstanceId !== undefined,
    ),
  ).toBe(false);
  // Synthetic cross-side DTO control: the same shape with the existing
  // Runner temporary-credit grant must not acquire newly allowed metadata.
  const runnerPass = getLegalActions(runnerPriority, "runner").find(
    (action) =>
      action.payload?.actionEconomyAbility === "pass_restricted_install_window",
  )!;
  const runnerGrant = sanitizeLegalActionPayload(
    {
      ...runnerPass,
      payload: {
        ...runnerPass.payload,
        restrictedActionGrantSourceInstanceId: edge,
        restrictedActionGrantSourceDefinitionId:
          dtoStop.payload!.restrictedActionGrantSourceDefinitionId!,
        restrictedActionGrantCostProfile: "temporary_credit_bundle",
        actionCapacityConversionRequiredActions: 2,
      },
    },
    (view) => view,
  );
  expect(runnerGrant.restrictedActionGrantCostProfile).toBe(
    "temporary_credit_bundle",
  );
  expect(runnerGrant.restrictedActionGrantSourceInstanceId).toBeUndefined();
  expect(runnerGrant.restrictedActionGrantSourceDefinitionId).toBeUndefined();
  expect(runnerGrant.actionCapacityConversionRequiredActions).toBeUndefined();
  const twin = hiddenTwin(s, s.runner.stack[0]!, s.runner.stack[1]!);
  expect(playerOutput(twin, "corp")).toEqual(playerOutput(s, "corp"));
  resetResidentPlanPortfolioMemory();
  const a = chooseFor(s, "corp");
  resetResidentPlanPortfolioMemory();
  const b = chooseFor(twin, "corp");
  expect(b.actionId).toBe(a.actionId);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: s.stateVersion,
  });
  expect(
    currentCorpRestrictedInstallSequence(input, candidates)?.grant.sourceCardId,
  ).toBe(edge);
  const altered = {
    ...input,
    legalActions: input.legalActions.map((action) =>
      action.type === "install_card"
        ? {
            ...action,
            payload: {
              ...action.payload,
              restrictedActionGrantSourceInstanceId: "c999999",
            },
          }
        : action,
    ),
  };
  expect(
    currentCorpRestrictedInstallSequence(altered, candidates),
  ).toBeUndefined();
  const stale = {
    ...input,
    legalActions: input.legalActions.map((action) =>
      action.actionId === dtoStop.actionId
        ? { ...action, expiresAtStateVersion: s.stateVersion - 1 }
        : action,
    ),
  };
  expect(
    currentCorpRestrictedInstallSequence(stale, candidates),
  ).toBeUndefined();
});

// Controlled visible virus-counter fixture, not a played setup: the grant and
// every subsequent offer come from the native operation and rule owner.
it("three intact grant actions expose the genuine purge conversion; wrong or missing conversion proof does not bind", () => {
  const f = edgerunnerInstallWindowStart();
  const prepared = structuredClone(f.initial);
  const target = installRunnerProgramForTest(prepared, 234);
  setCardCounterForTest(prepared, target, "virus", 2);
  const played = apply(
    prepared,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.edgerunner,
  );
  const input = inputFor(played, "corp");
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: played.stateVersion,
  });
  const conversion = input.legalActions.find(
    (a) => a.type === "purge_virus_counters",
  )!;
  expect(conversion.payload?.actionCapacityConversionRequiredActions).toBe(3);
  const sequence = currentCorpRestrictedInstallSequence(input, candidates)!;
  expect(sequence.grant.remainingActions).toBe(3);
  expect(
    sequence.alternatives.some(
      (candidate) => candidate.actionId === conversion.actionId,
    ),
  ).toBe(true);
  for (const required of [undefined, 2]) {
    const changed = {
      ...input,
      legalActions: input.legalActions.map((action) => {
        if (action.actionId !== conversion.actionId) return action;
        const {
          actionCapacityConversionRequiredActions: _removed,
          ...payload
        } = action.payload!;
        return {
          ...action,
          payload: {
            ...payload,
            ...(required === undefined
              ? {}
              : { actionCapacityConversionRequiredActions: required }),
          },
        };
      }),
    };
    expect(
      currentCorpRestrictedInstallSequence(changed, candidates),
    ).toBeUndefined();
  }
  const after = apply(
    played,
    "corp",
    (a) => a.actionId === conversion.actionId,
  );
  expect(after.corp.clicks).toBe(played.corp.clicks - 3);
  expect(
    after.corpTurnFlags?.restrictedActionGrants?.edgerunner_temps_install,
  ).toBeUndefined();
  expect(after.cardInstances[target]!.counters?.virus ?? 0).toBe(0);
  const replay = replayEvents(
    played,
    after.eventLog.slice(played.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
});
