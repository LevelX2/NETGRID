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
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
import { enter } from "../ai-template/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c012-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[1012, 476, 440, 582, 449].map((id) => ({ id, quantity: 1 })),
  ],
};

export function ready() {
  let s = createGameAfterSetup({ seed: "cm-c012", corpDeck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const bride = putCorpRootInRemote(s, 1012),
    tesseract = putCorpRootInRemote(s, 582);
  const trace = putCorpIceOnServer(s, "hq", 476);
  const dynamic = putCorpIceOnServer(s, "r1", 440);
  const wall = putCorpIceOnServer(s, "rd", 449);
  for (const id of [trace, dynamic, wall]) {
    s.cardInstances[id]!.rezzed = true;
    s.cardInstances[id]!.faceup = true;
  }
  s.corp.credits = 12;
  s.runner.credits = 12;
  const rezzed = rez(s, bride);
  return { s, bride, tesseract, trace, dynamic, wall, rezzed };
}

export function rez(s: GameState, id: string) {
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "rez_card" && a.source === id),
  );
}

export function reachTrace(s: GameState, ice: string) {
  let next = enter(toRunnerTurnFromCorpMain(s), ice);
  for (let i = 0; i < 24; i++) {
    if (
      next.pendingChoice?.side === "corp" &&
      next.pendingChoice.options.some((o) => o.id === "bid_1")
    )
      return next;
    const action = getLegalActions(next, next.activeSide).find(
      (a) => a.type === "continue_run" || a.type === "resolve_subroutine",
    );
    if (!action)
      throw Error(
        "Trace path unavailable: " +
          next.timingPoint +
          " " +
          getLegalActions(next, next.activeSide)
            .map((a) => a.type)
            .join(","),
      );
    next = apply(next, action);
  }
  throw Error("Trace did not open");
}

export function choose(
  s: GameState,
  side: Side,
  id: string[],
  amounts?: number[],
) {
  return apply(
    s,
    offer(s, side, (a) => a.type === "resolve_choice"),
    {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds: id,
      ...(amounts ? { selectedOptionAmounts: amounts } : {}),
    },
  );
}

export function spend(s: GameState, source: string) {
  let trace = choose(s, "corp", ["bid_1"]);
  if (trace.pendingChoice?.traceCorpPayment)
    trace = choose(trace, "corp", [`trace_payment_${source}`], [1]);
  return trace;
}
export function finishTrace(s: GameState) {
  for (let i = 0; i < 20 && s.trace; i++) {
    if (s.pendingChoice) {
      const o =
        s.pendingChoice.options.find((o) => o.id === "bid_0") ??
        s.pendingChoice.options.find((o) =>
          ["pass", "decline", "no_base_link", "none"].includes(o.id),
        ) ??
        s.pendingChoice.options[0];
      if (!o) throw Error("No trace option");
      s = choose(s, s.pendingChoice.side, [o.id]);
    } else {
      const a = getLegalActions(s, s.activeSide).find(
        (a) => a.type === "continue_run",
      );
      if (!a) throw Error("No trace continuation");
      s = apply(s, a);
    }
  }
  if (s.trace) throw Error("Trace did not settle");
  return s;
}
