import {
  createCorpTurnForecast,
  createGameAfterSetup,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { positionBoard } from "../plans/corp-position-value";
import { compareLinearEndings } from "./corp-linear-comparison";

// The second agenda is always open. Only a visible Blink changes access
// through the rezzed Data Wall on the earlier project.
function windowWithBreaker(blink: boolean) {
  const corp = DEMO_DECKS.demo_corp_001,
    runner = DEMO_DECKS.demo_runner_001;
  const start = createGameAfterSetup({
    seed: "corp-development-window",
    corpDeck: {
      ...corp,
      cards: [
        ...corp.cards,
        ...[65, 402, 450].map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: {
      ...runner,
      cards: [...runner.cards, { id: 219, quantity: 1 }],
    },
  });
  const state = apply(
    start,
    offered(start, "corp", (a) => a.type === "mandatory_draw"),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 65, 1)
    .withRezzedCorpIceOnServer("r1", 450)
    .withCorpRemoteRoot("r2", 402)
    .withCorpCredits(6)
    .withRunnerCredits(0);
  if (blink) builder.withRunnerProgramInstalled(219);
  state.corp.clicks = 1;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = nativeInput(state, "corp");
  const engine = createCorpTurnForecast(state, true);
  const before = positionBoard(
    input,
    input.playerView,
    engine.wait(),
    false,
    true,
    undefined,
    true,
  );
  const agenda = state.corp.servers.find((s) => s.id === "r2")!.root[0]!;
  return [
    offered(state, "corp", (a) => a.type === "gain_credit"),
    offered(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === agenda,
    ),
  ].map((action) => {
    const step = engine.start(action.actionId);
    if (!step.known) throw Error(step.reason);
    const after = positionBoard(
      input,
      step.view,
      step.runnerWindow,
      false,
      true,
      undefined,
      true,
    );
    const applied = apply(state, action);
    expect(applied.corp.credits).toBe(after.cash);
    expect(validateGameState(applied)).toEqual({ ok: true, errors: [] });
    assertReplay(state, applied);
    return {
      role: "score" as const,
      provider:
        action.type === "gain_credit"
          ? ("economy" as const)
          : ("score" as const),
      outlook: { before, after, stop: "turn_complete", limited: false },
    };
  });
}

it("binds a partially protected scoring window to its own fort even if another fort is open", () => {
  for (const blink of [false, true]) {
    const paths = windowWithBreaker(blink);
    const after = paths[0]!.outlook.after;
    expect(after.attack?.remote).toBe(1);
    expect(after.horizon?.projects).toEqual(
      expect.arrayContaining([
        { kind: "next", points: 2, access: blink ? 0.5 : 0 },
        { kind: "second", points: 3, access: 1 },
      ]),
    );
    for (const discount of [0, 0.2, 0.25, 0.5, 1]) {
      const result = compareLinearEndings(7, paths, 0, discount);
      if (!result.rows) throw Error(result.reason);
      const early = {
        kind: "next",
        base: 20,
        access: blink ? 0.5 : 0,
        credited: blink ? 20 - 10 * discount : 20,
      };
      expect(result.rows[0]!.development).toEqual(early);
      // After advancing, an open three-point agenda is also in range.
      // At 20% only the breaker tips the balance toward this project.
      const higher = discount === 0 || (blink && discount === 0.2);
      expect(result.rows[1]!.development).toEqual(
        higher
          ? {
              kind: "next",
              base: 23,
              access: 1,
              credited: expect.closeTo(discount === 0 ? 23 : 18.4, 8),
            }
          : early,
      );
      expect(result.leaders).toEqual(higher ? [1] : [0, 1]);
    }
  }
});
