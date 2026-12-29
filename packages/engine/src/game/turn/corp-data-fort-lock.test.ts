import type {
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  GameState,
  ServerId,
  Side,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  CARD_DEFINITIONS_BY_ID,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";

import {
  reclamationPosition,
  scoreReclamation,
} from "../../test-fixtures/data-fort-reclamation";
import { createRemote } from "../state/zone-mutation";
import {
  hiddenTwin,
  playerOutput,
} from "../../test-fixtures/hidden-information-twin";
import {
  apply as perform,
  applyChoices,
  findCard,
  installRunnerResourceForTest,
  keepOnlyCorpHqCards,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const PRECISION_BRIBERY = 204;
const WALL_OF_STATIC = 491;
const VACANT_SOULKILLER = 558;

function expectReclamationReplay(before: GameState, state: GameState) {
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const events = JSON.parse(
    JSON.stringify(state.eventLog.slice(before.eventLog.length)),
  );
  const replay = replayEvents(before, events);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
}

it("scores Data Fort Reclamation under Precision Bribery without offering HQ or spending the budget", () => {
  const { before, agenda, wall } = reclamationPosition(true);
  const next = scoreReclamation(before);
  expect(next.corp.scoreArea).toContain(agenda);
  expect(next.pendingChoice).toBeUndefined();
  expect(next.hqInstallRezSequence).toBeUndefined();
  expect(next.corp.credits).toBe(before.corp.credits);
  expect(next.corp.hq).toEqual(before.corp.hq);
  expect(next.corp.servers.map((s) => s.id)).toEqual(
    before.corp.servers.map((s) => s.id),
  );
  expect(next.eventLog.at(-1)?.publicPayload).toMatchObject({
    temporaryCreditsReturned: 10,
    installedCount: 0,
    newDataFortLockSourceDefinitionId: 204,
  });
  expect(JSON.stringify(getPlayerView(next, "runner"))).not.toContain(wall);
  const twin = hiddenTwin(before, wall, findCard(before, 417));
  expect(playerOutput(scoreReclamation(twin), "runner")).toEqual(
    playerOutput(next, "runner"),
  );
  expectReclamationReplay(before, next);
});

it("returns the full budget without attributing an empty HQ to a fort lock", () => {
  const { before } = reclamationPosition(false);
  keepOnlyCorpHqCards(before, []);
  const next = scoreReclamation(before);
  expect(next.pendingChoice).toBeUndefined();
  expect(next.corp.credits).toBe(before.corp.credits);
  expect(next.corp.servers.map((s) => s.id)).toEqual(
    before.corp.servers.map((s) => s.id),
  );
  const result = next.eventLog.at(-1)!.publicPayload;
  expect(result).toMatchObject({
    hqToNewRemoteInstallRezChoiceOpened: false,
    temporaryCreditsReturned: 10,
    installedCount: 0,
  });
  expect(result.newDataFortLockSourceDefinitionId).toBeUndefined();
  expectReclamationReplay(before, next);
});

it("permits existing forts and reopens new creation only once Precision Bribery leaves", () => {
  const { before, wall, lock } = reclamationPosition(true);
  const installs = getLegalActions(before, "corp").filter(
    (a) => a.type === "install_card" && a.payload?.cardId === wall,
  );
  expect(installs.some((a) => a.payload?.serverId === "r1")).toBe(true);
  expect(installs.some((a) => a.payload?.serverId === "new_remote")).toBe(
    false,
  );
  const removed = perform(
    before,
    "corp",
    (a) =>
      a.payload?.corpAbility === "trash_new_data_fort_creation_lock_source",
  );
  expect(removed.runner.heap).toContain(lock);
  expect(removed.corp.credits).toBe(before.corp.credits - 4);
  const scored = scoreReclamation(removed);
  expect(scored.pendingChoice?.options.some((o) => o.value === wall)).toBe(
    true,
  );
  const installed = applyChoices(scored, "corp", ["card_" + wall]);
  const rezzed = applyChoices(installed, "corp", [
    installed.pendingChoice!.options[0]!.id,
  ]);
  expect(rezzed.corp.servers.find((s) => s.id === "r2")?.ice).toEqual([wall]);
  expect(rezzed.cardInstances[wall]?.rezzed).toBe(true);
  expect(
    installed.eventLog.at(-1)?.publicPayload.rezzedCardDefinitionId,
  ).toBeUndefined();
  expect(rezzed.eventLog.at(-1)?.publicPayload.rezzedCardDefinitionId).toBe(
    449,
  );
  expect(rezzed.corp.credits).toBe(removed.corp.credits);
  expect(rezzed.eventLog.at(-1)?.publicPayload.temporaryCreditsReturned).toBe(
    9,
  );
  expectReclamationReplay(before, rezzed);
});

it("rejects a stale new-fort selection but still accepts a zero-card choice without a preview fort", () => {
  const { before, wall } = reclamationPosition(false);
  const offered = scoreReclamation(before);
  installRunnerResourceForTest(offered, 204);
  const snapshot = structuredClone(offered);
  expect(() => createRemote(offered)).toThrow(/keine neuen Data Forts/);
  expect(() => applyChoices(offered, "corp", ["card_" + wall])).toThrow();
  expect(offered).toEqual(snapshot);
  const declined = applyChoices(offered, "corp", []);
  expect(declined.corp.servers).toEqual(offered.corp.servers);
  expect(declined.corp.credits).toBe(offered.corp.credits);
  expect(declined.eventLog.at(-1)?.publicPayload.temporaryCreditsReturned).toBe(
    10,
  );
  expectReclamationReplay(offered, declined);
});

function ensurePrecisionBriberyDefinition(): void {
  if (CARD_DEFINITIONS_BY_ID[PRECISION_BRIBERY] === undefined)
    throw new Error("Missing canonical Precision Bribery fixture definition.");
}

function instance(
  id: string,
  definitionId: number,
  owner: Side,
  zone: CardInstance["zone"],
  rezzed = true,
): CardInstance {
  return {
    instanceId: id as CardInstanceId,
    definitionId: definitionId as CardDefinitionId,
    owner,
    controller: owner,
    faceup: rezzed,
    rezzed,
    advancementCounters: 0,
    strengthModifier: 0,
    zone,
  };
}

function apply(
  state: GameState,
  side: Side,
  predicate: (action: ReturnType<typeof getLegalActions>[number]) => boolean,
): GameState {
  const legalAction = getLegalActions(state, side).find(predicate);
  expect(legalAction).toBeDefined();
  if (!legalAction) throw new Error("Missing action");
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: legalAction.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function installPrecisionBribery(state: GameState): CardInstanceId {
  const cardId = "proteus_9d_precision_bribery" as CardInstanceId;
  state.cardInstances[cardId] = instance(cardId, PRECISION_BRIBERY, "runner", {
    side: "runner",
    zone: "rig",
  });
  state.runner.rig.resources.push(cardId);
  return cardId;
}

function proteus9dFixture(withLock = true): GameState {
  ensurePrecisionBriberyDefinition();
  const state = createGame({
    seed: withLock ? "proteus-9d-locked" : "proteus-9d-unlocked",
    setupMode: "completed",
  });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 3;
  state.corp.credits = 10;

  const remoteId = "r1" as Exclude<ServerId, "new_remote">;
  if (!state.corp.servers.some((server) => server.id === remoteId)) {
    state.corp.servers.push({
      id: remoteId,
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [],
    });
  }

  const iceId = "proteus_9d_wall" as CardInstanceId;
  const assetId = "proteus_9d_asset" as CardInstanceId;
  state.cardInstances[iceId] = instance(iceId, WALL_OF_STATIC, "corp", {
    side: "corp",
    zone: "hq",
  });
  state.cardInstances[assetId] = instance(assetId, VACANT_SOULKILLER, "corp", {
    side: "corp",
    zone: "hq",
  });
  state.corp.hq.push(iceId, assetId);

  if (withLock) installPrecisionBribery(state);
  return state;
}

describe("Proteus Phase 9d data-fort creation lock", () => {
  it("does not use install/rez credits to remove the lock", () => {
    const state = proteus9dFixture();
    const isRemoval = (action: ReturnType<typeof getLegalActions>[number]) =>
      action.payload?.corpAbility ===
      "trash_new_data_fort_creation_lock_source";
    const initial = getLegalActions(state, "corp").find(isRemoval)!;
    const cost = initial.costs[0]!.credits!;
    state.corp.credits = cost + 2;
    state.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: "contract",
      sourceDefinitionId: 117,
      remaining: 3,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
    expect(getLegalActions(state, "corp").some(isRemoval)).toBe(false);
    state.corp.credits += 1;
    expect(getLegalActions(state, "corp").some(isRemoval)).toBe(true);
  });
  it("blocks new-remote Corp installs while keeping existing-fort installs legal", () => {
    const state = proteus9dFixture();
    const actions = getLegalActions(state, "corp");

    expect(
      actions.some(
        (action) =>
          action.type === "install_card" &&
          action.payload?.serverId === "new_remote",
      ),
    ).toBe(false);
    expect(
      actions.some(
        (action) =>
          action.type === "install_card" &&
          action.payload?.serverId === "r1",
      ),
    ).toBe(true);
    expect(
      actions.find(
        (action) =>
          action.type === "trigger_ability" &&
          action.payload?.corpAbility ===
            "trash_new_data_fort_creation_lock_source",
      ),
    ).toMatchObject({
      costs: [{ clicks: 1, credits: 4 }],
      payload: {
        sourceDefinitionId: PRECISION_BRIBERY,
        newDataFortCreationLock: true,
      },
    });
  });

  it("revalidates side, stale action, cost, and stale new-remote install actions", () => {
    const unlocked = proteus9dFixture(false);
    const staleNewRemote = getLegalActions(unlocked, "corp").find(
      (action) =>
        action.type === "install_card" &&
        action.payload?.cardId === "proteus_9d_wall" &&
        action.payload?.serverId === "new_remote",
    );
    expect(staleNewRemote).toBeDefined();

    const state = structuredClone(unlocked);
    installPrecisionBribery(state);
    const trashAction = getLegalActions(state, "corp").find(
      (action) =>
        action.payload?.corpAbility ===
        "trash_new_data_fort_creation_lock_source",
    );
    expect(trashAction).toBeDefined();
    if (!trashAction || !staleNewRemote) throw new Error("Missing action");

    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: trashAction.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(wrongSide.ok).toBe(false);
    if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: trashAction.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");

    const rejectedNewRemote = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: staleNewRemote.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(rejectedNewRemote.ok).toBe(false);
    if (!rejectedNewRemote.ok)
      expect(rejectedNewRemote.error.code).toBe("ERR_UNKNOWN_ACTION");

    const broke = structuredClone(state);
    broke.corp.credits = 3;
    expect(
      getLegalActions(broke, "corp").some(
        (action) =>
          action.payload?.corpAbility ===
          "trash_new_data_fort_creation_lock_source",
      ),
    ).toBe(false);
  });

  it("lets the Corp trash the lock source and restores deterministic new-remote installs", () => {
    const initial = proteus9dFixture();
    const before = structuredClone(initial);
    const removal = getLegalActions(initial, "corp").find(
      (action) => action.payload?.corpAbility === "trash_new_data_fort_creation_lock_source",
    )!;
    const next = apply(
      initial,
      "corp",
      (action) =>
        action.payload?.corpAbility ===
        "trash_new_data_fort_creation_lock_source",
    );

    expect(next.runner.rig.resources).not.toContain(
      "proteus_9d_precision_bribery",
    );
    expect(next.runner.heap).toContain("proteus_9d_precision_bribery");
    expect(next.corp.credits).toBe(6);
    expect(next.corp.clicks).toBe(2);
    const removed = structuredClone(next);
    expect(applyAction(next, {
      matchId: next.matchId, side: "corp", actionId: removal.actionId,
      clientKnownStateVersion: next.stateVersion,
    })).toMatchObject({ ok: false, state: removed });
    expect(next).toEqual(removed);
    expect(
      getLegalActions(next, "corp").some(
        (action) =>
          action.type === "install_card" &&
          action.payload?.serverId === "new_remote",
      ),
    ).toBe(true);
    expect(next.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "trigger_ability",
      sourceDefinitionId: PRECISION_BRIBERY,
      trashedCardDefinitionId: PRECISION_BRIBERY,
      newDataFortCreationLockRemoved: true,
      trashCostPaid: 4,
    });
    expect(
      replayEvents(before, next.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  });
});
