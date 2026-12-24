import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { apply, applyChoices } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  bioFeedback,
  bioFeedbackFixture,
} from "../../../../tests/cards/bio-feedback/fixture";

type State = ReturnType<typeof bioFeedbackFixture>["state"];
function play(f: ReturnType<typeof bioFeedbackFixture>) {
  return apply(
    f.state,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.source,
  );
}
function replay(s: State, out: State) {
  expect(validateGameState(out).ok).toBe(true);
  expect(
    replayEvents(s, out.eventLog.slice(s.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(out));
}
function payload(s: State, side: "corp" | "runner" = "corp") {
  return getPlayerView(s, side).publicEvents.at(-1)!.publicPayload;
}

it.each([
  [1, 3],
  [2, 2],
])("does not offer Bio-Feedback at %i tags and %i credits", (tags, credits) => {
  const f = bioFeedbackFixture({ tags, credits });
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "play_operation" && a.source === f.source,
    ),
  ).toBe(false);
});
it.each([0, 1, 2])(
  "permits choosing exactly %i cybernetic pieces and still does unpreventable damage",
  (count) => {
    const f = bioFeedbackFixture();
    const available = getLegalActions(f.state, "corp").find(
      (a) => a.type === "play_operation" && a.source === f.source,
    )!;
    expect(available.costs).toEqual([{ clicks: 1, credits: 3 }]);
    const pick = play(f);
    expect(pick.corp.credits).toBe(0);
    expect(pick.corp.clicks).toBe(f.state.corp.clicks - 1);
    expect(pick.runner.grip).toHaveLength(f.state.runner.grip.length);
    expect(pick.pendingChoice).toMatchObject({
      side: "corp",
      minSelections: 0,
      maxSelections: 2,
      presentationKey: "trash_cybernetics_before_meat_damage",
    });
    expect(pick.pendingChoice!.options.map((o) => o.value).sort()).toEqual(
      f.targets.slice().sort(),
    );
    expect(
      pick.pendingChoice!.options.some((o) => o.value === f.ordinary),
    ).toBe(false);
    const chosen = f.targets
      .slice(0, count)
      .reverse()
      .map((id) => `target_${id}`);
    const out = applyChoices(pick, "corp", chosen);
    expect(out.pendingChoice).toBeUndefined();
    expect(out.runner.rig.hardware).toContain(f.ordinary);
    for (const id of f.targets)
      expect(out.runner.heap.includes(id)).toBe(
        chosen.includes(`target_${id}`),
      );
    expect(out.runner.rig.resources).toContain(f.wasteland);
    expect(out.runner.grip).toHaveLength(f.state.runner.grip.length - 2);
    expect(payload(out)).toMatchObject({
      sourceDefinitionId: bioFeedback,
      corpHardwareDamageSelectedCount: count,
      corpHardwareDamageTrashedCount: count,
      damageAmount: 2,
      damageType: "meat",
      unpreventableDamage: true,
    });
    expect(payload(out).automaticDamagePrevention).toBeUndefined();
    for (const side of ["corp", "runner"] as const)
      expect(JSON.stringify(payload(out, side))).not.toContain(
        f.state.runner.grip[0],
      );
    replay(f.state, out);
  },
);

it("skips the target window when no cybernetic hardware exists, not the following damage", () => {
  const f = bioFeedbackFixture({ cybernetics: 0 });
  const out = play(f);
  expect(out.pendingChoice).toBeUndefined();
  expect(out.runner.rig.hardware).toContain(f.ordinary);
  expect(payload(out)).toMatchObject({
    corpHardwareDamageSelectedCount: 0,
    corpHardwareDamageTrashedCount: 0,
    damageAmount: 2,
    unpreventableDamage: true,
  });
  replay(f.state, out);
});

it("waits for the real Umbrella Policy trash response before damage, with a second wishful prevention source still installed", () => {
  const f = bioFeedbackFixture({
    protection: true,
    cybernetics: 2,
    seed: "bio-umbrella",
  });
  const pick = play(f);
  const offered = applyChoices(pick, "corp", [`target_${f.targets[0]}`]);
  expect(offered.pendingChoice?.side).toBe("runner");
  expect(offered.imminentEvent?.eventType).toBe("runner_installed_trash");
  expect(offered.runner.grip).toHaveLength(f.state.runner.grip.length);
  const prevention = offered.pendingChoice!.options.find((o) =>
    o.label.includes("Umbrella Policy"),
  )!;
  expect(prevention).toBeDefined();
  const targeting = applyChoices(offered, "runner", [prevention.id]);
  expect(targeting.runner.grip).toHaveLength(f.state.runner.grip.length);
  expect(targeting.pendingChoice?.options.map((o) => o.id)).toEqual([
    f.targets[0],
  ]);
  const protectedState = applyChoices(targeting, "runner", [f.targets[0]!]);
  expect(protectedState.runner.rig.hardware).toContain(f.targets[0]);
  expect(protectedState.runner.heap).toContain(f.shield);
  expect(protectedState.pendingChoice).toBeUndefined();
  expect(protectedState.runner.grip).toHaveLength(
    f.state.runner.grip.length - 2,
  );
  expect(payload(protectedState, "runner")).toMatchObject({
    corpHardwareDamageTrashedCount: 0,
    corpHardwareDamageSelectedCount: 1,
    unpreventableDamage: true,
    damageAmount: 2,
  });
  const pass = offered.pendingChoice!.options.find((o) =>
    o.id.includes("pass"),
  )!;
  const trashed = applyChoices(offered, "runner", [pass.id]);
  expect(trashed.runner.heap).toContain(f.targets[0]);
  expect(payload(trashed)).toMatchObject({
    corpHardwareDamageTrashedCount: 1,
    damageAmount: 2,
  });
  const stale = applyAction(trashed, {
    matchId: trashed.matchId,
    side: "runner",
    clientKnownStateVersion: offered.stateVersion,
    actionId: getLegalActions(offered, "runner")[0]!.actionId,
    idempotencyKey: "bio-stale-shield",
    selectedChoices: {
      choiceId: offered.pendingChoice!.choiceId,
      selectedOptionIds: [prevention.id],
    },
  });
  expect(stale.ok).toBe(false);
  replay(f.state, protectedState);
  replay(f.state, trashed);
});

it("keeps duplicate titles bound to individual targets and rejects moved or stale choices", () => {
  const f = bioFeedbackFixture();
  const pick = play(f);
  const choice = pick.pendingChoice!;
  const [removed, duplicate] = f.targets;
  expect(pick.cardInstances[removed!]!.definitionId).toBe(
    pick.cardInstances[duplicate!]!.definitionId,
  );
  const action = getLegalActions(pick, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  function submit(
    state: State,
    target: string,
    version = pick.stateVersion,
    choiceId = choice.choiceId,
  ) {
    const hash = hashState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      clientKnownStateVersion: version,
      actionId: action.actionId,
      idempotencyKey: `bio-revalidation:${target}:${version}:${choiceId}`,
      selectedChoices: { choiceId, selectedOptionIds: [`target_${target}`] },
    });
    expect(hashState(state)).toBe(hash);
    return result;
  }
  expect(submit(pick, f.ordinary).ok).toBe(false);
  expect(submit(pick, duplicate!, pick.stateVersion - 1).ok).toBe(false);
  expect(submit(pick, duplicate!, pick.stateVersion, "stale-choice").ok).toBe(
    false,
  );
  const moved = structuredClone(pick);
  moved.runner.rig.hardware = moved.runner.rig.hardware.filter(
    (id) => id !== removed,
  );
  moved.runner.heap.push(removed!);
  moved.cardInstances[removed!]!.zone = { zone: "heap", side: "runner" };
  expect(submit(moved, removed!).ok).toBe(false);
  const bound = submit(moved, duplicate!);
  expect(bound.ok).toBe(true);
  if (bound.ok) {
    expect(bound.state.runner.heap).toContain(duplicate);
    expect(payload(bound.state)).toMatchObject({
      corpHardwareDamageSelectedCount: 1,
      corpHardwareDamageTrashedCount: 1,
      damageAmount: 2,
    });
  }
});
