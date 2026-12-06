import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
  scoreCorpAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  action,
  apply,
  select,
  finishTraceWithZeroBids,
  replayMatches,
} from "../reactive-trace/fixture";
export { action, apply, select, finishTraceWithZeroBids, replayMatches };

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards.filter(
      (c) => ![726, 419, 638, 541, 108, 461, 658].includes(c.id),
    ),
    ...[726, 419, 638, 541, 108, 461, 658].map((id) => ({
      id,
      quantity: id === 726 ? 3 : 1,
    })),
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![644, 48].includes(c.id),
    ),
    { id: 644, quantity: 1 },
    { id: 48, quantity: 1 },
  ],
};
export function main(
  copies = 1,
  profile: GameState["traceRulesProfile"] = "modern_open",
) {
  let state = createGameAfterSetup({
    seed: "direction-finding-hub",
    corpDeck,
    runnerDeck,
    traceRulesProfile: profile,
  });
  state = apply(
    state,
    action(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  state.corp.clicks = 12;
  state.runner.credits = 3;
  const ids = Object.values(state.cardInstances)
    .filter((c) => c.definitionId === 726)
    .map((c) => c.instanceId)
    .sort();
  const sources = ids.slice(0, copies);
  for (const [i, id] of sources.entries()) {
    removeFromAllZones(state, id);
    const serverId = `r${i + 1}` as `r${number}`;
    state.corp.servers.push({
      id: serverId,
      kind: "remote",
      label: `Remote ${i + 1}`,
      root: [id],
      ice: [],
    });
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverRoot", serverId },
      rezzed: true,
      faceup: true,
    });
  }
  const agenda = scoreCorpAgendaForTest(state, 419);
  return { state, sources, agenda };
}
export function startAgenda(f: ReturnType<typeof main>) {
  const initial = structuredClone(f.state);
  const a = action(
    initial,
    "corp",
    (a) => a.source === f.agenda && a.type === "activated_card_ability",
  );
  return { ...f, initial, state: apply(initial, a) };
}
export function startRun(
  f: ReturnType<typeof main>,
  argus = false,
  phantom = false,
  crash = false,
) {
  let state = f.state;
  const ice = putCorpIceOnServer(state, "hq", argus ? 658 : 461);
  Object.assign(state.cardInstances[ice]!, { rezzed: true, faceup: true });
  for (const id of [phantom ? 644 : 0, crash ? 48 : 0].filter(Boolean)) {
    const card = Object.values(state.cardInstances).find(
      (c) => c.definitionId === id,
    )!;
    removeFromAllZones(state, card.instanceId);
    (id === 644 ? state.runner.rig.hardware : state.runner.rig.resources).push(
      card.instanceId,
    );
    Object.assign(card, {
      zone: { side: "runner", zone: "rig" },
      rezzed: true,
      faceup: true,
    });
  }
  state = toRunnerTurnFromCorpMain(state);
  const initial = structuredClone(state);
  state = apply(
    state,
    action(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  for (let i = 0; i < 20 && !state.trace; i++) {
    if (state.pendingChoice?.source === "printed_subroutine.mode") {
      const option = state.pendingChoice.options.find((o) =>
        o.subroutineModeQuote?.costs.some(
          (c) => c.kind === "enter_maintenance",
        ),
      );
      if (!option) throw Error("missing native overload mode");
      state = select(state, option.id);
    } else
      state = apply(
        state,
        action(
          state,
          state.activeSide,
          (a) => a.type === "continue_run" || a.type === "decline_rez",
        ),
      );
  }
  if (!state.trace) throw Error("missing native ICE trace");
  return { ...f, initial, state, ice };
}
export function startOperation(f: ReturnType<typeof main>) {
  const state = f.state;
  const op = moveCorpCardToHq(state, 108);
  if (!state.runnerTurnFlags) throw Error("missing native Runner turn flags");
  state.runnerTurnFlags.runAttemptsLastTurn = 1;
  const initial = structuredClone(state);
  return {
    ...f,
    initial,
    state: apply(
      state,
      action(
        state,
        "corp",
        (a) => a.type === "play_operation" && a.source === op,
      ),
    ),
  };
}
export function income(state: GameState, id: string) {
  return action(
    state,
    "corp",
    (a) =>
      (a.source === id || a.payload?.cardId === id) &&
      a.type === "activated_card_ability" &&
      a.payload?.cardImplementationAbilityKey === "gain_two_credits",
  );
}
