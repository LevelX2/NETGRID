import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
  chooseCards,
  assertReplay,
} from "../repair-reactive-group/fixture";
export { apply, offer, chooseCards, assertReplay, toRunnerTurnFromCorpMain };
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "stored-access-limit-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 1234, quantity: 2 },
    { id: 131, quantity: 1 },
    { id: 700, quantity: 1 },
  ],
};
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "stored-access-limit-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 351, quantity: 2 },
    { id: 293, quantity: 1 },
    { id: 297, quantity: 1 },
    { id: 701, quantity: 1 },
    { id: 692, quantity: 1 },
  ],
};

export function prepared(
  serverId: "hq" | "rd" = "rd",
  copies = 1,
  rezzed = true,
  simon = false,
  extraUpgrades: number[] = [],
) {
  let state = createGameAfterSetup({
    seed: "one-at-a-time",
    corpDeck: {
      ...corpDeck,
      cards: [
        ...corpDeck.cards,
        ...extraUpgrades.map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  // Controlled initial resource budget; the replay fragment starts afterwards.
  state.corp.credits = 30;
  state.corp.clicks = 12;
  state.runner.credits = 30;
  const roots: string[] = [];
  const root = moveCorpCardToHq(state, simon ? 131 : 700);
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === root &&
        a.payload?.serverId === serverId,
    ),
  );
  if (simon)
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "rez_card" && a.source === root),
    );
  roots.push(root);
  const sources: string[] = [];
  for (let i = 0; i < copies; i++) {
    const id = [...state.corp.rd, ...state.corp.hq].find(
      (id) => state.cardInstances[id]!.definitionId === 1234,
    )!;
    state.corp.rd = state.corp.rd.filter((x) => x !== id);
    state.corp.hq = state.corp.hq.filter((x) => x !== id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === serverId,
      ),
    );
    if (rezzed)
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "rez_card" && a.source === id),
      );
    sources.push(id);
  }
  return { state, serverId, sources, roots };
}

export function runnerPosition(
  serverId: "hq" | "rd" = "rd",
  copies = 1,
  bonus = 2,
  simon = false,
) {
  const f = prepared(serverId, copies, true, simon);
  f.state = toRunnerTurnFromCorpMain(f.state);
  f.state.runner.clicks = 12;
  for (let i = 0; i < bonus; i++) {
    const id = [...f.state.runner.stack, ...f.state.runner.grip].find(
      (id) => f.state.cardInstances[id]!.definitionId === 351,
    )!;
    f.state.runner.stack = f.state.runner.stack.filter((x) => x !== id);
    f.state.runner.grip = f.state.runner.grip.filter((x) => x !== id);
    f.state.runner.grip.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    f.state = apply(
      f.state,
      offer(
        f.state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  for (const id of [293, 297, 701, 692]) moveRunnerCardToGrip(f.state, id);
  return f;
}

export function run(
  f: Omit<ReturnType<typeof prepared>, "serverId"> & {
    serverId: "hq" | "rd" | `r${number}`;
  },
  origin: "basic" | "prep" | "ability" = "basic",
) {
  let state = f.state;
  if (origin === "ability") {
    const id = state.runner.grip.find(
      (id) => state.cardInstances[id]!.definitionId === 701,
    )!;
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) =>
          a.type === "activated_card_ability" &&
          a.source === id &&
          a.payload?.serverId === f.serverId,
      ),
    );
  } else if (origin === "prep") {
    const id = state.runner.grip.find(
      (id) =>
        state.cardInstances[id]!.definitionId ===
        (f.serverId === "hq" ? 297 : 293),
    )!;
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "play_event" && a.source === id),
    );
  } else
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === f.serverId,
      ),
    );
  return advanceToChoice(state);
}
export function advanceToChoice(initial: GameState) {
  let state = initial;
  for (
    let i = 0;
    i < 15 && state.run && !state.pendingChoice && !state.run.breach;
    i++
  ) {
    const a = getLegalActions(state, state.activeSide).find((a) =>
      ["decline_rez", "continue_run"].includes(a.type),
    );
    if (!a) throw Error("stored access fixture continuation missing");
    state = apply(state, a);
  }
  return state;
}
export function finishRun(initial: GameState) {
  let state = initial;
  for (let i = 0; i < 50 && state.run; i++) {
    if (state.pendingChoice) state = chooseCards(state, ["decline"]);
    else
      state = apply(
        state,
        offer(state, state.activeSide, (a) =>
          [
            "access_card",
            "decline_trash",
            "continue_run",
            "decline_rez",
            "steal_agenda",
          ].includes(a.type),
        ),
      );
  }
  if (state.run) throw Error("stored access fixture run did not finish");
  return state;
}
