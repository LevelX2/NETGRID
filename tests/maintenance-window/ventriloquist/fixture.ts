import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  removeEverywhere,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
  moveCorpCardToHq,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  action,
  select,
  replayMatches,
  finishTraceWithZeroBids,
} from "../reactive-trace/fixture";
export { apply, action, select, replayMatches, finishTraceWithZeroBids };
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "ventriloquist-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![1219, 644, 48, 187, 677].includes(c.id),
    ),
    ...[1219, 644, 48, 187, 677, 362].map((id) => ({ id, quantity: 3 })),
  ],
};
export function fixture(
  installs = [1219],
  iceDefinition = 461,
  profile: GameState["traceRulesProfile"] = "modern_open",
) {
  let state = createGameAfterSetup({
    seed: "ventriloquist-native",
    traceRulesProfile: profile,
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (c) => ![461, 111, 481, 726].includes(c.id),
        ),
        ...[461, 111, 481, 659, 496, 726].map((id) => ({ id, quantity: 3 })),
      ],
    },
  });
  state = apply(
    state,
    action(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.runner.credits = 40;
  state.corp.credits = 40;
  const ice = putCorpIceOnServer(state, "hq", iceDefinition);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.clicks = 12;
  const installed: Record<number, string[]> = {};
  for (const id of installs) {
    // All fixture cards are placed before the replay baseline below.
    const card = Object.values(state.cardInstances).find(
      (c) =>
        c.definitionId === id &&
        !Object.values(installed).flat().includes(c.instanceId),
    )!.instanceId;
    removeEverywhere(state, card);
    state.runner.grip.push(card);
    Object.assign(state.cardInstances[card]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: true,
      rezzed: true,
    });
    (installed[id] ??= []).push(card);
  }
  const before = structuredClone(state);
  for (const card of Object.values(installed).flat())
    state = apply(
      state,
      action(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === card,
      ),
    );
  return { state, before, installed, ice, iceDefinition };
}
export function encounter(f: ReturnType<typeof fixture>) {
  let s = apply(
    f.state,
    action(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  if (!s.cardInstances[f.ice]!.rezzed)
    s = apply(
      s,
      action(s, "corp", (a) => a.type === "rez_ice" && a.source === f.ice),
    );
  else if (s.activeSide === "corp")
    s = apply(
      s,
      action(
        s,
        "corp",
        (a) => a.type === "decline_rez" || a.type === "continue_run",
      ),
    );
  if (s.timingPoint === "run.jack_out_window")
    s = apply(
      s,
      action(s, "runner", (a) => a.type === "continue_run"),
    );
  return s;
}
export function beginTrace(f: ReturnType<typeof fixture>) {
  const state = encounter(f);
  return apply(
    state,
    action(state, "runner", (a) => a.type === "continue_run"),
  );
}
export function useLink(state: GameState, source: string) {
  const option = state.pendingChoice!.options.find((o) => o.value === source);
  if (!option) throw Error("missing native trace-start link source");
  return select(state, option.id);
}
export function operationTrace(f: ReturnType<typeof fixture>) {
  let state = apply(
    f.state,
    action(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    ),
  );
  for (let n = 0; state.run && n < 8; n++)
    state = apply(
      state,
      action(
        state,
        state.activeSide,
        (a) =>
          a.type === "jack_out" ||
          a.type === "continue_run" ||
          a.type === "decline_rez" ||
          a.type === "access_card",
      ),
    );
  if (state.run) throw Error("fixture archives run did not finish");
  state.runner.clicks = 0;
  state = apply(
    state,
    action(state, "runner", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    action(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const operation = moveCorpCardToHq(state, 496);
  const before = structuredClone(state);
  state = apply(
    state,
    action(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === operation,
    ),
  );
  return { state, before };
}
