import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type Side,
} from "../../../packages/shared/src/index";
import {
  installRunnerResourceForTest,
  installRunnerProgramForTest,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer, finishRun } from "../lobe-yank/fixture";
import { finishTrace, rez } from "../bride-of-krumz/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r026-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 1063, quantity: 1 },
    { id: 215, quantity: 1 },
  ],
};
export function ready({ bride = false, seed = "cm-r026" } = {}) {
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards,
      ...[440, 476, 1012].map((id) => ({ id, quantity: 1 })),
    ],
  };
  let state = createGameAfterSetup({ seed, corpDeck, runnerDeck });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = installRunnerResourceForTest(state, 1063);
  const fixed = installRunnerProgramForTest(state, 215);
  const ice = putCorpIceOnServer(state, "hq", 440);
  const second = putCorpIceOnServer(state, "rd", 476);
  for (const id of [ice, second]) {
    state.cardInstances[id]!.rezzed = true;
    state.cardInstances[id]!.faceup = true;
  }
  const reserve = putCorpRootInRemote(state, 1012);
  state.corp.credits = 15;
  state.runner.credits = 15;
  const running = toRunnerTurnFromCorpMain(bride ? rez(state, reserve) : state);
  return { state, running, source, fixed, ice, second, reserve };
}
export function traceOn(s: GameState, server: "hq" | "rd") {
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === server,
    ),
  );
  for (let i = 0; i < 24; i++) {
    if (
      s.pendingChoice?.side === "corp" &&
      s.pendingChoice.options.some((o) => o.id === "bid_1")
    )
      return s;
    const actions = getLegalActions(s, s.activeSide);
    const next = actions.find((a) =>
      ["continue_run", "resolve_subroutine", "decline_rez"].includes(a.type),
    );
    if (!next) throw Error("Could not reach trace: " + s.timingPoint);
    s = apply(s, next);
  }
  throw Error("Trace not opened");
}
export function pick(
  s: GameState,
  side: Side,
  selectedOptionIds: string[],
  selectedOptionAmounts?: number[],
) {
  return apply(
    s,
    offer(s, side, (a) => a.type === "resolve_choice"),
    {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds,
      ...(selectedOptionAmounts ? { selectedOptionAmounts } : {}),
    },
  );
}
export function linkChoice(s: GameState, corpBid: number, reserve?: string) {
  let next = pick(s, "corp", [`bid_${corpBid}`]);
  if (next.pendingChoice?.traceCorpPayment)
    next = pick(
      next,
      "corp",
      reserve ? [`trace_payment_${reserve}`] : [],
      reserve ? [1] : [],
    );
  return next;
}
export function roll(s: GameState, source: string) {
  return pick(s, "runner", [`trace_base_link_roll_${source}`]);
}
export function settle(s: GameState, bid = 0) {
  return finishTrace(pick(s, "runner", [`bid_${bid}`]));
}
export function avoidBid(s: GameState) {
  const trace = s.trace!;
  return Math.max(0, (trace.traceValue ?? 0) - (trace.runnerLink ?? 0) + 1);
}
export function finish(s: GameState) {
  return finishRun(s);
}
export function avoided() {
  const f = ready(),
    first = traceOn(f.running, "hq"),
    offered = linkChoice(first, 0),
    rolled = roll(offered, f.source);
  return { ...f, offered, rolled, after: settle(rolled, avoidBid(rolled)) };
}
