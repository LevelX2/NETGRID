import { grantRunnerTagAvoidanceForTest } from "../../../packages/engine/src/test-fixtures/runner-tag-avoidance-fixture";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  encounterIce,
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  keepOnlyCorpHqCards,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  setCardCounterForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  choose,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  choose,
  chooseValue,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "sidecar-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[1054, 1053, 382, 717, 373, 734].map((id) => ({ id, quantity: 1 })),
  ],
};
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "sidecar-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[499, 514, 9, 1028, 448].map((id) => ({ id, quantity: 2 })),
  ],
};

export function sidecarFixture({
  installed = true,
  connections = true,
  payoff = true,
  includeUnrelated = true,
}: {
  installed?: boolean;
  connections?: boolean;
  payoff?: boolean;
  includeUnrelated?: boolean;
} = {}) {
  let state = createGameAfterSetup({ seed: "sidecar", runnerDeck, corpDeck });
  state = apply(
    state,
    offer(state, "corp", (action) => action.type === "mandatory_draw"),
  );
  const sidecar = installed
    ? installRunnerHardwareForTest(state, 1054)
    : moveRunnerCardCopyToGrip(state, 1054);
  const first = connections
    ? installRunnerResourceForTest(state, 382)
    : undefined;
  const second = connections
    ? installRunnerResourceForTest(state, 717)
    : undefined;
  const unrelated = includeUnrelated
    ? installRunnerResourceForTest(state, 373)
    : undefined;
  const taggedOperation = moveCorpCardToHq(state, 499);
  const meatPayoff = payoff ? moveCorpCardToHq(state, 514) : undefined;
  return {
    state,
    sidecar,
    first,
    second,
    unrelated,
    taggedOperation,
    meatPayoff,
  };
}

export function closeCorpTurn(state: GameState) {
  let next = apply(
    state,
    offer(state, "corp", (a) => a.type === "end_turn"),
  );
  while (
    next.pendingChoice?.source === "discard_phase" &&
    next.pendingChoice.side === "corp"
  ) {
    const choice = next.pendingChoice;
    next = apply(
      next,
      offer(next, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: choice.choiceId,
        selectedOptionIds: choice.options
          .slice(-choice.minSelections)
          .map(({ id }) => id),
      },
    );
  }
  return next;
}

export function tagPacket(credits: number, oneShot = false) {
  const f = sidecarFixture({ connections: false, includeUnrelated: false });
  f.state.runner.tags = 1; // Printed Datapool prerequisite; its actual two new tags are tested independently.
  f.state.corp.credits = credits;
  if (oneShot) grantRunnerTagAvoidanceForTest(f.state);
  const state = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (action) =>
        action.type === "play_operation" && action.source === f.taggedOperation,
    ),
  );
  return { ...f, initial: f.state, state };
}

export function counterTag({ credits = 5, payoff = true } = {}) {
  const f = sidecarFixture({
    payoff,
    connections: false,
    includeUnrelated: false,
  });
  f.state.corp.credits = credits;
  setCardCounterForTest(
    f.state,
    f.state.runner.identity,
    "trace_tag_counter",
    1,
  );
  // Keep exactly the intended private choices, including the no-payoff control.
  keepOnlyCorpHqCards(f.state, [
    f.taggedOperation,
    ...(f.meatPayoff ? [f.meatPayoff] : []),
  ]);
  const state = closeCorpTurn(f.state);
  return { ...f, initial: f.state, state };
}

export function netPacket({
  damage = 2,
  connections = true,
  tapped = false,
} = {}) {
  const f = sidecarFixture({ connections });
  const iceId = damage === 1 ? 1028 : 9;
  const ice = putCorpIceOnServer(f.state, "hq", iceId);
  let state = closeCorpTurn(f.state);
  state.corp.credits = 16;
  state.cardInstances[f.sidecar]!.tapped = tapped;
  state = encounterIce(state, "hq", iceId);
  const initial = state;
  state = apply(
    state,
    offer(state, "runner", (action) => action.type === "continue_run"),
  );
  return { ...f, initial, state, ice };
}

export function preventionOption(
  state: GameState,
  target: string,
  value: number,
) {
  const found = state.pendingChoice?.options.find(
    (o) =>
      o.metadata?.optionKind === "prevent_damage" &&
      o.metadata.targetCardInstanceId === target &&
      o.value === value,
  );
  if (!found)
    throw Error(
      `Missing sidecar target+amount option: ${JSON.stringify(state.pendingChoice)}`,
    );
  return found;
}

export function prevent(state: GameState, target: string, value: number) {
  return choose(state, preventionOption(state, target, value).id);
}
