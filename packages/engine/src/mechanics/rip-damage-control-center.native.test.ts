import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  apply,
  applyChoice,
  breakCurrentSubroutine,
  installRunnerProgramForTest,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { passCorpApproachRezWindowIfOpen } from "../test-fixtures/index-test-helpers";
import {
  activateDamageControl,
  bigWall,
  damageControlCenter,
  damageControlFixture,
  startupImmolator,
  wallBreaker,
} from "../../../../tests/cards/negotiated-exchange/damage-control-fixture";

it("charges the Corp two once and leaves the exact public virus counter choice to the Runner", () => {
  const f = damageControlFixture(0);
  f.state.purgeableRunnerVirusCounters = { corp: { thought: 2, pipe: 1 } };
  expect(f.state.corp.servers.find((s) => s.id === f.remote)?.root).toContain(f.source);
  expect(f.state.cardInstances[f.source]?.rezzed).toBe(true);
  const offered = activateDamageControl(
    f.state,
    f.source,
    "runner_choose_public_virus_counter",
  );
  expect(offered.corp.credits).toBe(f.state.corp.credits - 2);
  expect(offered.corp.clicks).toBe(f.state.corp.clicks);
  expect(offered.pendingChoice?.side).toBe("runner");
  expect(offered.purgeableRunnerVirusCounters?.corp).toEqual({ thought: 2, pipe: 1 });
  expect(getPlayerView(offered, "corp").pendingChoice).toBeUndefined();
  const choice = offered.pendingChoice!.options.find(
    (o) => o.metadata?.optionKind === "thought",
  )!;
  const after = applyChoice(offered, "runner", choice.id);
  expect(after.purgeableRunnerVirusCounters?.corp).toEqual({
    thought: 1,
    pipe: 1,
  });
  expect(after.corp.credits).toBe(offered.corp.credits);
  expect(
    getPlayerView(after, "corp").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "counter_change",
      paidCredits: 2,
      removedCounterAmount: 1,
      sourceDefinitionId: damageControlCenter,
    }),
  );
  expect(
    replayEvents(f.state, after.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
});

it("uses exactly two clicks for three consecutive installs in the same fort, paying regular ICE placement", () => {
  const f = damageControlFixture(0);
  const agenda = moveCorpCardToHq(f.state, 588);
  const firstIce = moveCorpCardToHq(f.state, bigWall);
  const secondIce = f.state.corp.hq
    .concat(f.state.corp.rd)
    .find(
      (id) =>
        f.state.cardInstances[id]?.definitionId !== bigWall &&
        f.state.cardInstances[id]?.definitionId === 440,
    );
  expect(secondIce).toBeDefined();
  moveCorpCardToHq(f.state, 440);
  f.state.corp.clicks = 2;
  const initial = activateDamageControl(
    f.state,
    f.source,
    "corp_install_three_hq_cards",
  );
  expect(initial.corp.clicks).toBe(0);
  expect(getPlayerView(initial, "runner").pendingChoice).toBeUndefined();
  const select = (state: typeof initial, cardId: string, serverId: string) => {
    const choice = state.pendingChoice!;
    const i = choice.corpHqInstallSequence!.optionActions.findIndex(
      (a) => a.source === cardId && a.payload?.serverId === serverId,
    );
    expect(i).toBeGreaterThanOrEqual(0);
    return applyChoice(state, "corp", choice.options[i]!.id);
  };
  const one = select(initial, agenda, "new_remote");
  const remote = one.corp.servers.find((s) => s.root.includes(agenda))!.id;
  expect(one.corp.credits).toBe(f.state.corp.credits);
  const two = select(one, firstIce, remote);
  expect(two.corp.credits).toBe(one.corp.credits);
  const three = select(two, secondIce!, remote);
  const installed = three.corp.servers.find((s) => s.id === remote)!;
  expect(installed.root).toContain(agenda);
  expect(installed.ice).toEqual([firstIce, secondIce]);
  expect(three.corp.credits).toBe(two.corp.credits - 1);
  expect(three.corp.clicks).toBe(0);
  expect(three.pendingChoice).toBeUndefined();
  expect(validateGameState(three).ok).toBe(true);
  expect(
    replayEvents(f.state, three.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(three));
});

it("after a real Runner trash lets the Corp choose 0–4 bad publicity and preserves any remainder", () => {
  const f = damageControlFixture();
  let state = toRunnerTurnFromCorpMain(f.state);
  state.runner.credits = 10;
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === f.remote,
  );
  state = passCorpApproachRezWindowIfOpen(state);
  state = apply(state, "runner", (a) => a.type === "access_card");
  const trashed = apply(
    state,
    "runner",
    (a) => a.type === "trash_accessed_card",
  );
  expect(trashed.corp.archives).toContain(f.source);
  expect(trashed.pendingChoice?.side).toBe("corp");
  expect(trashed.pendingChoice?.options.map((o) => o.value)).toEqual([
    0, 1, 2, 3, 4,
  ]);
  const after = applyChoice(trashed, "corp", "publicity:4");
  expect(after.corp.badPublicity).toBe(1);
  expect(applyChoice(trashed, "corp", "publicity:0").corp.badPublicity).toBe(5);
  expect(
    getPlayerView(after, "runner").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "remove_bad_publicity",
      amount: 4,
      corpBadPublicityAfter: 1,
    }),
  );
});

it("prevents a real paid Startup Immolator ICE trash for four, or lets that same trash finish", () => {
  const f = damageControlFixture(0);
  let state = toRunnerTurnFromCorpMain(f.state);
  state.runner.credits = 32;
  installRunnerProgramForTest(state, wallBreaker);
  const immolator = installRunnerProgramForTest(state, startupImmolator);
  const ice = putCorpIceOnServer(state, "rd", bigWall);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  state = apply(state, "corp", (a) => a.type === "rez_ice");
  state = passCorpApproachRezWindowIfOpen(state);
  for (const index of [0, 1, 2])
    state = breakCurrentSubroutine(state, wallBreaker, index);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  const attempt = apply(
    state,
    "runner",
    (a) => a.payload?.runnerUtilityAbility === "trash_fully_broken_passed_ice",
  );
  expect(attempt.corp.archives).not.toContain(ice);
  expect(attempt.runner.heap).toContain(immolator);
  expect(attempt.pendingChoice?.side).toBe("corp");
  const protect = applyChoice(attempt, "corp", `protect:${f.source}`);
  const pass = applyChoice(attempt, "corp", "pass");
  expect(protect.corp.credits).toBe(attempt.corp.credits - 4);
  expect(protect.corp.archives).not.toContain(ice);
  expect(protect.cardInstances[ice]?.zone).toEqual(attempt.cardInstances[ice]?.zone);
  expect(protect.runner.heap).toContain(immolator);
  expect(pass.runner.heap).toContain(immolator);
  expect(protect.corp.servers.find((s) => s.id === "rd")?.ice).toContain(ice);
  expect(pass.corp.archives).toContain(ice);
  expect(pass.corp.servers.find((s) => s.id === "rd")?.ice).not.toContain(ice);
  expect(pass.cardInstances[ice]?.zone).toEqual({ side: "corp", zone: "archives" });
  expect(pass.corp.credits).toBe(attempt.corp.credits);
  expect(
    getLegalActions(protect, "runner").some(
      (a) =>
        a.payload?.runnerUtilityAbility === "trash_fully_broken_passed_ice",
    ),
  ).toBe(false);
  expect(
    replayEvents(state, protect.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(protect));
});
