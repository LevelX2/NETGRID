import { visibleRunnerProgramPreservationQuote } from "./runner-program-preservation-quote";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  createGameAfterSetup,
} from "../../index";
import {
  encounter,
  apply,
  choice,
  corpDeck,
  runnerDeck,
  offered,
} from "../../../../../tests/maintenance-window/mongoose/fixture";
import {
  encounterIce,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
it("projects every actual opponent removal and recomputes both paid and unpaid boards without mutation", () => {
  const state = encounter([266, 224]),
    hash = hashState(state);
  const actions = getLegalActions(state, "runner");
  const quotes = actions.flatMap((a) =>
    a.runnerProgramPreservationQuote ? [a.runnerProgramPreservationQuote] : [],
  );
  const paid = quotes.find((q) => q.payment === 2)!,
    declined = quotes.find((q) => q.payment === 0)!;
  expect(paid.complete && declined.complete).toBe(true);
  if (!paid.complete || !declined.complete)
    throw Error("Missing complete native comparison");
  expect(paid.outcomes).toHaveLength(1);
  expect(paid.outcomes[0]!.lostProgramInstanceIds).toEqual([]);
  expect(paid.outcomes[0]!.after.own.credits).toBe(state.runner.credits - 2);
  expect(declined.outcomes).toHaveLength(2);
  expect(
    declined.outcomes.flatMap((o) => o.lostProgramInstanceIds).sort(),
  ).toEqual([...state.runner.rig.programs].sort());
  for (const o of declined.outcomes) {
    expect(o.after.own.credits).toBe(state.runner.credits);
    expect(o.after.own.rig).toHaveLength(1);
    expect(
      o.after.own.rig!.some((c) =>
        o.lostProgramInstanceIds.includes(c.instanceId),
      ),
    ).toBe(false);
  }
  expect(hashState(state)).toBe(hash);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "runner"))),
  ).not.toContain("runnerProgramPreservationQuote");
  expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
    "runnerProgramPreservationQuote",
  );
});

it.each([
  { badPublicity: 2, temporary: 0 },
  { badPublicity: 0, temporary: 2 },
  { badPublicity: 1, temporary: 2 },
])(
  "retains the actual continuation and consumed Run pools: $badPublicity / $temporary",
  ({ badPublicity, temporary }) => {
    const state = encounter([224]);
    state.run!.badPublicityCredits = badPublicity;
    if (temporary)
      state.run!.runnerRunTemporaryCredits = {
        sourceDefinitionId: 310,
        remaining: temporary,
        returnUnusedAtRunEnd: true,
      };
    const before = hashState(state);
    for (const action of getLegalActions(state, "runner").filter(
      (a) => a.runnerProgramPreservationQuote,
    )) {
      const quote = action.runnerProgramPreservationQuote!;
      if (!quote.complete) throw Error(quote.reason);
      expect(quote.outcomes).toHaveLength(1);
      let actual = apply(state, action);
      if (actual.pendingChoice)
        actual = choice(
          actual,
          actual.pendingChoice.options.find((o) => o.selectable !== false)!.id,
        );
      if (actual.run?.phase === "encounter_ice") {
        const continuation = getLegalActions(actual, "runner").find(
          (a) => a.payload?.encounterContinue === true,
        )!;
        expect(continuation.encounterRemainingSubroutineIds).toEqual([]);
        expect(continuation.costs).toEqual([]);
        actual = apply(actual, continuation);
      }
      const after = quote.outcomes[0]!;
      expect(after.after.own.credits).toBe(actual.runner.credits);
      expect(after.runAfter).toMatchObject({
        runId: actual.run!.runId,
        attackedServerId: actual.run!.attackedServerId,
        phase: actual.run!.phase,
        timingPoint: actual.timingPoint,
        position: actual.run!.position,
        badPublicityCredits: actual.run!.badPublicityCredits ?? 0,
      });
      expect(after.runAfter.runnerRunTemporaryCredits).toEqual(
        actual.run!.runnerRunTemporaryCredits,
      );
      expect(after.runAfter.phase).toBe("movement");
      expect(after.runAfter).not.toHaveProperty("encounteredIce");
    }
    expect(hashState(state)).toBe(before);
  },
);

it("fails with a structured cause if the native opponent choice has no offered action", () => {
  const state = encounter([224]),
    before = hashState(state);
  const action = getLegalActions(state, "runner").find(
    (a) => a.runnerProgramPreservationQuote?.payment === 0,
  )!;
  let cause: unknown;
  try {
    visibleRunnerProgramPreservationQuote(state, action, () => []);
  } catch (error) {
    cause = error;
  }
  expect(cause).toMatchObject({
    code: "program_preservation_native_choice_missing",
    owner: "visibleRunnerProgramPreservationQuote",
  });
  expect(hashState(state)).toBe(before);
});

it("leaves a native Viral-15 post-pass program choice incomplete before that choice opens", () => {
  let state = createGameAfterSetup({
    seed: "program-preservation-post-pass-viral",
    runnerDeck,
    corpDeck: {
      ...corpDeck,
      cards: [...corpDeck.cards, { id: 488, quantity: 1 }],
    },
  });
  state.corp.credits = 30;
  state.runner.credits = 30;
  for (const id of [645, 488]) moveCorpCardToHq(state, id);
  for (const id of [266, 224]) moveRunnerCardToGrip(state, id);
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  for (const id of [645, 488])
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          state.cardInstances[a.source]?.definitionId === id &&
          a.payload?.serverId === "rd",
      ),
    );
  state = toRunnerTurnFromCorpMain(state);
  for (const id of [266, 224])
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) =>
          a.type === "install_card" &&
          state.cardInstances[a.source]?.definitionId === id,
      ),
    );
  state = encounterIce(state, "rd", 488);
  for (let step = 0; step < 8; step++) {
    if (
      state.run?.phase === "encounter_ice" &&
      state.cardInstances[state.run.encounteredIceId!]?.definitionId === 645
    )
      break;
    if (state.pendingChoice) {
      const program = state.runner.rig.programs.find(
        (id) => state.cardInstances[id]!.definitionId === 266,
      )!;
      state = choice(
        state,
        state.pendingChoice.options.find((o) => o.value === program)!.id,
      );
    } else {
      state = apply(
        state,
        offered(
          state,
          state.activeSide,
          (a) =>
            (a.type === "rez_ice" &&
              state.cardInstances[a.source]?.definitionId === 645) ||
            a.type === "continue_run",
        ),
      );
    }
  }
  expect(state.cardInstances[state.run!.encounteredIceId!]!.definitionId).toBe(
    645,
  );
  expect(state.run!.passRezzedIceProgramTrashModifiers).toEqual([
    expect.objectContaining({ sourceDefinitionId: 488 }),
  ]);
  expect(state.pendingChoice).toBeUndefined();
  const actions = getLegalActions(state, "runner").filter(
    (a) => a.runnerProgramPreservationQuote,
  );
  expect(
    actions.map((a) => a.runnerProgramPreservationQuote!.payment).sort(),
  ).toEqual([0, 2]);
  for (const action of actions)
    expect(action.runnerProgramPreservationQuote).toMatchObject({
      complete: false,
      reason: "response_required",
    });
  state = apply(
    state,
    actions.find((a) => a.runnerProgramPreservationQuote!.payment === 2)!,
  );
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run!.passRezzedIceProgramTrashPending).toBeDefined();
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "continue_run"),
  );
  expect(state.pendingChoice).toMatchObject({
    side: "runner",
    kind: "select_cards",
  });
  expect(state.pendingChoice!.source).toContain("p3_56.pass_ice_program_trash");
});
