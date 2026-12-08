import { visibleRunnerProgramPreservationQuote } from "./runner-program-preservation-quote";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
} from "../../index";
import { encounter } from "../../../../../tests/maintenance-window/mongoose/fixture";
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
