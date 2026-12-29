import { engineCardByDefinitionId } from "../../../packages/cards/src/engine/index";
import type { GameState } from "../../../packages/shared/src/index";
import { toPublicEvent } from "../../../packages/engine/src/game/view/public-event-view";
import { expect, it } from "vitest";
import { cardSpec as underTheCounter } from "../../../packages/cards/src/specs/maintenance-window/mw_r26_data-delivery.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  add,
  fixture,
  fullImpFixture,
  play,
  choose,
  installOption,
  assertReplay,
  apply,
  offer,
} from "./fixture";

it.each([0, 1])(
  "offers an old hand card after drawing only %s cards from a short stack",
  (count) => {
    const initial = fixture();
    for (const id of initial.runner.stack.splice(0)) {
      initial.runner.heap.push(id);
      initial.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
    if (count)
      add(initial, underTheCounter.identity.title, "short_draw", "stack");
    add(initial, "Corrosion", "old_program");
    const drawn = play(initial);
    expect(drawn.pendingRunnerDrawInstall?.drawnCount).toBe(count);
    const resumed = JSON.parse(JSON.stringify(drawn));
    expect(hashState(resumed)).toBe(hashState(drawn));
    expect(getPlayerView(resumed, "runner")).toEqual(
      getPlayerView(drawn, "runner"),
    );
    const state = choose(resumed, [installOption(resumed, "old_program")]);
    expect(state.runner.rig.programs).toContain("old_program");
    expect(state.runner.clicks).toBe(0);
    assertReplay(initial, state);
  },
);

it("resolves normal MU trash on the last action without revealing the uninstalled target", () => {
  let initial = fixture();
  initial.runner.clicks = 5;
  initial.runner.credits = 40;
  for (let i = 0; i < 4; i++) {
    const id = add(initial, "Clown", `installed_${i}`);
    initial = apply(
      initial,
      offer(
        initial,
        "runner",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          !a.payload?.runnerProgramTrashBeforeInstall,
      ),
    );
  }
  expect(initial.runner.memoryUsed).toBe(4);
  add(initial, "Corrosion", "hidden_target", "stack");
  initial.runner.clicks = 1;
  let state = play(initial);
  state = choose(state, [installOption(state, "hidden_target", "memory")]);
  expect(state.pendingChoice?.continuation?.family).toBe(
    "runner_program_trash_before_install",
  );
  expect(state.runner.credits).toBe(initial.runner.credits);
  expect(state.runner.clicks).toBe(0);
  expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
    "hidden_target",
  );
  const cancelled = choose(state, []);
  expect(cancelled.runner.rig.programs).not.toContain("hidden_target");
  expect(cancelled.pendingRunnerDrawInstall).toBeUndefined();
  expect(cancelled.runner.credits).toBe(initial.runner.credits);
  expect(
    cancelled.eventLog.at(-1)?.publicPayload.sourceDefinitionId,
  ).toBeUndefined();
  expect(cancelled.eventLog.at(-1)?.publicPayload.title).not.toBe("Corrosion");
  assertReplay(initial, cancelled);
  state = choose(JSON.parse(JSON.stringify(state)), ["card_installed_0"]);
  expect(state.runner.rig.programs).toContain("hidden_target");
  expect(state.runner.heap).toContain("installed_0");
  expect(state.runner.memoryUsed).toBe(4);
  expect(state.runner.clicks).toBe(0);
  expect(state.runner.credits).toBe(initial.runner.credits - 3);
  expect(state.pendingRunnerDrawInstall).toBeUndefined();
  expect(state.eventLog.at(-1)?.publicPayload.drawInstallStatus).toBe(
    "installed",
  );
  assertReplay(initial, state);
});

it("uses ordinary cost-support payment and then resumes exactly one granted installation", () => {
  let initial = fixture();
  initial.runner.clicks = 2;
  add(initial, 210, "swiss");
  initial = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "install_card" && a.source === "swiss",
    ),
  );
  add(initial, "Corrosion", "supported_target", "stack");
  initial.runner.credits = 1;
  let state = play(initial);
  state = choose(state, [installOption(state, "supported_target")]);
  expect(state.runnerCostPenaltySupportWindow).toBeDefined();
  expect(state.pendingRunnerDrawInstall?.stage).toBe("installing");
  expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
    "supported_target",
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.source === "swiss"),
  );
  const resume = offer(state, "runner", (a) => a.type === "install_card");
  state = apply(state, resume);
  expect(state.runner.rig.programs).toContain("supported_target");
  expect(state.runner.clicks).toBe(0);
  expect(state.pendingRunnerDrawInstall).toBeUndefined();
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "install_card"),
  ).toBe(false);
  assertReplay(initial, state);
});

it("resolves 719's full Imp installation by actual direct MU guests and rejects an insufficient subset", () => {
  const full = fullImpFixture();
  const { initial, offered, opening, option, host, guests, target, drawn } =
    full;
  const capacity =
    engineCardByDefinitionId(245)!.engine.hostedProgramCapacity!.capacityMu;
  const used = guests.reduce(
    (sum, id) =>
      sum +
      engineCardByDefinitionId(initial.cardInstances[id]!.definitionId)!.engine
        .characteristics.numeric.memoryCost!,
    0,
  );
  expect(used).toBe(capacity);
  expect(
    guests.every((id) => initial.cardInstances[id]?.hostedOn === host),
  ).toBe(true);
  expect(
    engineCardByDefinitionId(initial.cardInstances[target]!.definitionId)!
      .engine.characteristics.numeric.memoryCost,
  ).toBe(capacity);
  expect(initial.runner.clicks).toBe(1);
  expect(offered.pendingRunnerDrawInstall?.drawnCount).toBe(2);
  expect(offered.runner.grip).toEqual(expect.arrayContaining(drawn));
  expect(option.metadata?.optionKind).toBe("memory");
  expect(option.runnerInstallAction?.payload?.runnerHostMemoryToFree).toBe(
    capacity,
  );
  expect(opening.pendingChoice?.continuation?.family).toBe(
    "runner_program_trash_before_install",
  );
  expect(opening.pendingChoice?.options.map((o) => o.value).sort()).toEqual(
    [...guests].sort(),
  );
  expect(opening.runner.credits).toBe(initial.runner.credits);
  expect(opening.runner.clicks).toBe(0);
  const resume = JSON.parse(JSON.stringify(opening));
  expect(hashState(resume)).toBe(hashState(opening));
  const optionIds = opening.pendingChoice!.options.map((o) => o.id);
  const action = offer(resume, "runner", (a) => a.type === "resolve_choice");
  const rejected = applyAction(resume, {
    matchId: resume.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: resume.stateVersion,
    selectedChoices: {
      choiceId: resume.pendingChoice!.choiceId,
      selectedOptionIds: [optionIds[0]!],
    },
  });
  expect(rejected).toMatchObject({ ok: false, error: { code: "ERR_INVALID_TARGET", message: "Die Programmtrash-Auswahl macht nicht genug MU frei." } });
  expect(hashState(rejected.state)).toBe(hashState(opening));
  expect(hashState(resume)).toBe(hashState(opening));
  const printedPrice = engineCardByDefinitionId(271)!.engine.characteristics.numeric.installCost!;
  expect(option.metadata?.creditCost).toBe(printedPrice);
  const done = choose(resume, optionIds);
  expect(done.cardInstances[target]?.hostedOn).toBe(host);
  expect(done.runner.rig.programs).toContain(target);
  expect(done.runner.heap).toEqual(expect.arrayContaining(guests));
  expect(done.runner.grip).toEqual(expect.arrayContaining(drawn));
  expect(done.runner.memoryUsed).toBe(initial.runner.memoryUsed);
  expect(done.runner.credits).toBe(
    initial.runner.credits - printedPrice,
  );
  expect(done.runner.clicks).toBe(0);
  expect(done.pendingRunnerDrawInstall).toBeUndefined();
  expect(done.pendingChoice).toBeUndefined();
  expect(
    getLegalActions(done, "runner").some((a) => a.type === "install_card"),
  ).toBe(false);
  const receipt = done.eventLog.at(-1)!.publicPayload;
  expect(receipt).toMatchObject({
    drawInstallStatus: "installed",
    drawInstallSourceDefinitionId: 719,
    drawInstallDrawnCount: 2,
    drawInstallTargetDefinitionId: 271,
    drawInstallCredits: printedPrice,
    hostDefinitionId: 245,
    trashedCount: 2,
  });
  expect(
    String(receipt.trashedCardDefinitionIds).split(",").map(Number).sort(),
  ).toEqual(guests.map((id) => initial.cardInstances[id]!.definitionId).sort());
  assertReplay(initial, done);
});

it("declines the bound full Imp installation with no charge or guest mutation and no private target leak", () => {
  const projected = (state: GameState, start: number) => ({
    runner: getPlayerView(state, "runner").publicEvents.filter(
      (e) => e.stateVersionAfter > start,
    ),
    corp: getPlayerView(state, "corp").publicEvents.filter(
      (e) => e.stateVersionAfter > start,
    ),
    observer: state.eventLog
      .filter((e) => e.stateVersionAfter > start)
      .map(toPublicEvent),
  });
  const observe = (targetDefinitionId: number) => {
    const { initial, offered, opening, host, guests, target, drawn } =
      fullImpFixture(targetDefinitionId);
    expect(opening.pendingChoice?.minSelections).toBe(0);
    expect(opening.pendingChoice?.options.map((o) => o.value).sort()).toEqual(
      [...guests].sort(),
    );
    const resumed = JSON.parse(JSON.stringify(opening));
    expect(hashState(resumed)).toBe(hashState(opening));
    const declined = choose(resumed, []);
    expect(declined.runner.grip).toEqual(offered.runner.grip);
    expect(declined.runner.grip).toEqual(
      expect.arrayContaining([target, ...drawn]),
    );
    expect(declined.runner.heap).toEqual(initial.runner.heap.concat("prep"));
    expect(
      guests.every((id) => declined.cardInstances[id]?.hostedOn === host),
    ).toBe(true);
    expect(declined.cardInstances[target]?.hostedOn).toBeUndefined();
    expect(declined.runner.credits).toBe(initial.runner.credits);
    expect(declined.runner.clicks).toBe(0);
    expect(declined.runner.memoryUsed).toBe(initial.runner.memoryUsed);
    expect(declined.pendingRunnerDrawInstall).toBeUndefined();
    expect(declined.pendingChoice).toBeUndefined();
    const seen = projected(declined, initial.stateVersion);
    for (const viewer of [seen.corp, seen.observer]) {
      expect(viewer.map((e) => e.publicPayload.drawInstallStatus)).toEqual([
        "offered",
        "installing",
        "declined",
      ]);
      for (const event of viewer) {
        expect(
          event.publicPayload.drawInstallTargetDefinitionId,
        ).toBeUndefined();
        expect(
          event.publicPayload.installedProgramDefinitionId,
        ).toBeUndefined();
        expect(event.publicPayload.sourceDefinitionId).not.toBe(
          targetDefinitionId,
        );
        expect(JSON.stringify(event.publicPayload)).not.toContain(target);
      }
    }
    assertReplay(initial, declined);
    return { corp: seen.corp, observer: seen.observer };
  };
  expect(observe(271)).toEqual(observe(274));
});
