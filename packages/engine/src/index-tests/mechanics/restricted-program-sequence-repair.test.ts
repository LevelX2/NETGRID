import { expectReplayStable } from "../../test-fixtures/proteus-replay-assertion";
import { expect, it } from "vitest";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import {
  applyAction,
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  CARD_DEFINITIONS_BY_ID,
  validateGameState,
  createGameAfterSetup,
  getLegalActions,
  hashState,
} from "../../index";
import {
  apply,
  installRunnerResourceForTest,
  installRunnerHardwareForTest,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

function setup(fullBundle = false) {
  const ids = [329, 1268, 266, 1057];
  // Exact controlled fixture from the reported mechanical error, not a match replay.
  let state = createGameAfterSetup({
    seed: "engine-review-vp-1",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      id: "engine-review",
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter((c) => !ids.includes(c.id)),
        ...ids.map((id) => ({
          id,
          quantity: fullBundle && id === 266 ? 5 : 1,
        })),
        ...(fullBundle ? [{ id: 356, quantity: 1 }] : []),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const repair = installRunnerResourceForTest(state, 1268);
  const club = installRunnerResourceForTest(state, 1057);
  const prep = moveRunnerCardCopyToGrip(state, 329);
  moveRunnerCardCopyToGrip(state, 266);
  if (fullBundle) {
    installRunnerHardwareForTest(state, 356);
    for (const [id, card] of Object.entries(state.cardInstances)) {
      if (card.definitionId !== 266 || state.runner.grip.includes(id)) continue;
      state.runner.stack = state.runner.stack.filter((x) => x !== id);
      state.runner.heap = state.runner.heap.filter((x) => x !== id);
      state.runner.grip.push(id);
      card.zone = { side: "runner", zone: "grip" };
    }
  }
  state = toRunnerTurnFromCorpMain(state);
  state.runner.clicks = 4;
  state.runner.credits = 15;
  state.runner.coreDamage = 1;
  return { state, repair, club, prep };
}

function submit(state: GameState, action: LegalAction) {
  return applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
}
function repairOffer(state: GameState, repair: string) {
  return getLegalActions(state, "runner").find(
    (a) => a.source === repair && a.payload?.runnerCoreDamageRepair === true,
  );
}
function stopOffer(state: GameState) {
  return getLegalActions(state, "runner").find(
    (a) => a.type === "stop_restricted_action_sequence",
  )!;
}
function noForeignClickActions(state: GameState) {
  const actions = getLegalActions(state, "runner");
  expect(
    actions.filter(
      (a) =>
        a.costs.some((c) => (c.clicks ?? 0) > 0) &&
        !(
          a.type === "install_card" &&
          a.payload?.v1922ValuPakInstallAction === true
        ),
    ),
  ).toEqual([]);
}
it("rejects a replay result with one invented Runner credit", () => {
  const { state: before } = setup();
  const after = apply(before, "runner", (a) => a.type === "gain_credit" && a.source === "basic_action");
  const wrong = structuredClone(after);
  wrong.runner.credits++;
  expectReplayStable(before, after);
  expect(() => expectReplayStable(before, wrong)).toThrow();
});

it.each([0, 3])(
  "Valu-Pak blocks Hardwired repair between reserved installations (free=%s)",
  (free) => {
    const f = setup();
    const oldRepair = repairOffer(f.state, f.repair)!;
    expect(oldRepair).toBeDefined();
    let active = f.state;
    for (let i = 0; i < 3 - free; i++)
      active = apply(
        active,
        "runner",
        (a) => a.type === "gain_credit" && a.source === "basic_action",
      );
    active = apply(
      active,
      "runner",
      (a) => a.type === "play_event" && a.source === f.prep,
    );
    expect(active.runner.clicks).toBe(5 + free);
    expect(active.runner.credits).toBe(18 - free);
    expect(
      active.runnerTurnFlags?.restrictedActionGrants?.valu_pak_program_install,
    ).toMatchObject({
      remainingActions: 5,
      costProfile: "temporary_credit_bundle",
      temporaryCredits: { amount: 1 },
    });

    // Refresh only client version: the former action ID must remain unexecutable.
    const hash = hashState(active);
    const rejected = submit(active, oldRepair);
    expect(rejected.ok).toBe(false);
    if (rejected.ok) throw Error("The unrelated repair was accepted");
    expect(rejected.error.code).toBe("ERR_UNKNOWN_ACTION");
    expect(hashState(rejected.state)).toBe(hash);
    expect(repairOffer(active, f.repair)).toBeUndefined();
    noForeignClickActions(active);
    const stopped = submit(active, stopOffer(active));
    expect(stopped.ok).toBe(true);
    if (!stopped.ok) throw Error(stopped.error.message);
    expect(stopped.state.runner.clicks).toBe(free);
    expect(stopped.state.runner.credits).toBe(18 - free);
    expect(stopped.state.runner.coreDamage).toBe(1);
    expect(
      stopped.state.runnerTurnFlags?.restrictedActionGrants
        ?.valu_pak_program_install,
    ).toBeUndefined();
    expect(!!repairOffer(stopped.state, f.repair)).toBe(free > 0);
    expectReplayStable(f.state, stopped.state);
  },
);

it.each([2, 4])(
  "Club sequence blocks foreign clicks and retains only free remainder (start=%s)",
  (clicks) => {
    const f = setup();
    f.state.runner.clicks = clicks;
    const oldRepair = repairOffer(f.state, f.repair)!;
    const active = apply(
      f.state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === f.club,
    );
    expect(active.runner.clicks).toBe(clicks - 2 + 3);
    expect(
      active.runnerTurnFlags?.restrictedActionGrants?.valu_pak_program_install,
    ).toMatchObject({
      remainingActions: 3,
      costProfile: "normal_click",
      sourceDefinitionId: 1057,
    });
    expect(
      active.runnerTurnFlags?.restrictedActionGrants?.valu_pak_program_install
        ?.temporaryCredits,
    ).toBeUndefined();
    noForeignClickActions(active);
    const rejected = submit(active, oldRepair);
    expect(rejected.ok).toBe(false);
    expect(hashState(rejected.state)).toBe(hashState(active));
    const stopped = submit(active, stopOffer(active));
    expect(stopped.ok).toBe(true);
    if (!stopped.ok) throw Error(stopped.error.message);
    expect(stopped.state.runner.clicks).toBe(clicks - 2);
    expect(stopped.state.runner.credits).toBe(f.state.runner.credits);
    expect(stopped.state.runner.coreDamage).toBe(1);
    expect(!!repairOffer(stopped.state, f.repair)).toBe(clicks > 2);
    expectReplayStable(f.state, stopped.state);
  },
);

it("typed Club grant rejects incompatible current states and does not fall back to Valu-Pak", () => {
  const f = setup();
  const active = apply(
    f.state,
    "runner",
    (a) => a.type === "activated_card_ability" && a.source === f.club,
  );
  expect(validateGameState(active).ok).toBe(true);
  const grant =
    active.runnerTurnFlags!.restrictedActionGrants!.valu_pak_program_install!;
  expect(grant).toMatchObject({
    binding: "consecutive",
    grantedActions: 3,
    remainingActions: 3,
    allowedCardType: "program",
    sourceDefinitionId: 1057,
    sourceCardInstanceId: f.club,
    side: "runner",
    costProfile: "normal_click",
  });
  for (const corrupt of [
    { ...grant, remainingActions: 4 },
    { ...grant, sourceCardInstanceId: f.repair },
    { ...grant, side: "corp" as const },
    { ...grant, costProfile: "temporary_credit_bundle" as const },
  ]) {
    const bad = structuredClone(active);
    bad.runnerTurnFlags!.restrictedActionGrants!.valu_pak_program_install =
      corrupt;
    expect(validateGameState(bad).ok).toBe(false);
  }
  for (const malformed of [null, [], { valu_pak_program_install: null }]) {
    const bad = structuredClone(active);
    Object.assign(bad.runnerTurnFlags!, { restrictedActionGrants: malformed });
    expect(validateGameState(bad).ok).toBe(false);
  }
  const unbound = structuredClone(active);
  delete unbound.runnerTurnFlags!.restrictedActionGrants;
  Object.assign(unbound.runnerTurnFlags!, {
    valuPakProgramInstallActionsRemaining: 3,
    valuPakTemporaryProgramInstallCredits: 0,
  });
  expect(validateGameState(unbound).ok).toBe(false);
  expect(
    getLegalActions(unbound, "runner").some(
      (a) =>
        a.payload?.restrictedActionGrantCostProfile ===
        "temporary_credit_bundle",
    ),
  ).toBe(false);
});

it("Club with no suitable program can stop immediately without borrowing ordinary or temporary credits", () => {
  const f = setup();
  for (const id of [...f.state.runner.grip]) {
    if (
      CARD_DEFINITIONS_BY_ID[f.state.cardInstances[id]!.definitionId]?.type !==
      "program"
    )
      continue;
    f.state.runner.grip = f.state.runner.grip.filter((x) => x !== id);
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const active = apply(
    f.state,
    "runner",
    (a) => a.type === "activated_card_ability" && a.source === f.club,
  );
  expect(
    getLegalActions(active, "runner").some((a) => a.type === "install_card"),
  ).toBe(false);
  const stopped = submit(active, stopOffer(active));
  expect(stopped.ok).toBe(true);
  if (!stopped.ok) throw Error(stopped.error.message);
  expect(stopped.state.runner.clicks).toBe(2);
  expect(stopped.state.runner.credits).toBe(f.state.runner.credits);
  expect(
    stopped.state.runnerTurnFlags?.restrictedActionGrants
      ?.valu_pak_program_install,
  ).toBeUndefined();
  expectReplayStable(f.state, stopped.state);
});

it("Valu-Pak consumes five actual installs, a single temporary credit and preserves public offer/receipt privacy", () => {
  const f = setup(true);
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "play_event" && a.source === f.prep,
  );
  for (let i = 0; i < 5; i++) {
    const before = state;
    const legal = getLegalActions(state, "runner").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.v1922ValuPakInstallAction === true &&
        state.cardInstances[a.source]?.definitionId === 266,
    )!;
    expect(legal).toBeDefined();
    const runner = getPlayerView(state, "runner");
    const opponent = getPlayerView(state, "corp");
    const index = runner.legalActions.findIndex(
      (a) => a.actionId === legal.actionId,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const numbered = buildMatchPlayerOffer(runner).legalActions[index]!;
    expect(numbered.actionId).toBe(index + 1);
    expect(numbered.payload?.restrictedActionGrantCostProfile).toBe(
      "temporary_credit_bundle",
    );
    expect(numbered.payload).not.toHaveProperty(
      "restrictedActionGrantSourceInstanceId",
    );
    expect(
      opponent.legalActions.some(
        (a) => a.payload?.restrictedActionGrantSourceInstanceId === f.prep,
      ),
    ).toBe(false);
    const applied = applyMatchActionOffer(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: numbered.actionId,
      clientKnownStateVersion: state.stateVersion,
      clientKnownMatchVersion: state.stateVersion,
      idempotencyKey: "restricted-install-" + i,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw Error(applied.error.message);
    state = applied.state;
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(state.runner.credits).toBe(
      before.runner.credits - (i === 0 ? 0 : 1),
    );
    expect(
      state.runnerTurnFlags?.restrictedActionGrants?.valu_pak_program_install
        ?.remainingActions ?? 0,
    ).toBe(4 - i);
    for (const side of ["runner", "corp"] as const) {
      const current = getPlayerView(state, side).publicEvents.at(
        -1,
      )?.publicPayload;
      expect(current?.valuPakProgramInstallActionsRemaining).toBe(4 - i);
      expect(current?.valuPakTemporaryProgramInstallCreditsAfter).toBe(0);
      expect(current).not.toHaveProperty(
        "restrictedActionGrantSourceInstanceId",
      );
      expect(current).not.toHaveProperty("restrictedInstallGrant");
    }
  }
  expect(
    state.runnerTurnFlags?.restrictedActionGrants?.valu_pak_program_install,
  ).toBeUndefined();
  expect(state.runner.clicks).toBe(3);
  expect(state.runner.credits).toBe(11);
  expect(state.randomCounter).toBe(f.state.randomCounter);
  expectReplayStable(f.state, state);
});
