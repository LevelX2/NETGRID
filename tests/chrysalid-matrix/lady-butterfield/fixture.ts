import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  replayEvents,
  hashState,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
  type PlayerAction,
} from "../../../packages/shared/src/index";
import {
  putCorpRootInRemote,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  keepOnlyCorpHqCards,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { LEASING } from "../../../packages/engine/src/test-fixtures/north-quay-leasing-fixture";
export function offered(
  s: GameState,
  side: Side,
  p: (a: LegalAction) => boolean,
) {
  const action = getLegalActions(s, side).find(p);
  if (!action) throw Error(`Missing ${side} ${s.timingPoint} offer`);
  return action;
}
export function apply(
  s: GameState,
  a: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(`${r.error.code}: ${r.error.message}`);
  return r.state;
}
export const CARD = 1016;
export function fixture(
  credits = 20,
  installed = true,
  rezzed = true,
  extraCorp: number[] = [],
) {
  let state = createGameAfterSetup({
    matchId: "lady-butterfield-native",
    seed: "lady-butterfield-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: CARD, quantity: 3 },
        ...extraCorp.map((id) => ({ id, quantity: 3 })),
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 317, quantity: 3 }],
    },
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = moveCorpCardToHq(state, CARD);
  keepOnlyCorpHqCards(state, [source]);
  state.corp.credits = credits + (installed && rezzed ? 2 : 0);
  if (installed) {
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === "hq",
      ),
    );
    if (rezzed)
      state = apply(
        state,
        offered(
          state,
          "corp",
          (a) => a.type === "rez_card" && a.source === source,
        ),
      );
  }
  state.corp.clicks = 3;
  return { state, source };
}
export function installSecondReserve(state: GameState) {
  const second = Object.values(state.cardInstances).find(
    (c) => c.definitionId === CARD && c.zone.zone === "rd",
  )!.instanceId;
  state.corp.rd = state.corp.rd.filter((id) => id !== second);
  state.corp.hq.push(second);
  state.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "install_card" && a.source === second,
    ),
  );
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "rez_card" && a.source === second),
  );
  return { state, second };
}
export function load(state: GameState, source: string) {
  return offered(
    state,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}
export function startNextCorpTurn(state: GameState) {
  state.corp.clicks = 0;
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "end_turn"),
  );
  state.runner.clicks = 0;
  return apply(
    state,
    offered(state, "runner", (a) => a.type === "end_turn"),
  );
}
export function withdraw(state: GameState, amount: number) {
  const c = state.pendingChoice!;
  return apply(
    state,
    offered(state, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: c.choiceId,
      selectedOptionIds: [c.options.find((o) => o.value === amount)!.id],
    },
  );
}
export function priorityWreck(state: GameState, amount: number) {
  const event = moveRunnerCardToGrip(state, 317);
  state.runner.credits = amount;
  state.corp.clicks = 0;
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    ),
  );
  for (
    let n = 0;
    n < 20 &&
    !state.pendingChoice?.source.startsWith("successful_run.credit_loss_spend");
    n++
  ) {
    const actions = [
      ...getLegalActions(state, "runner"),
      ...getLegalActions(state, "corp"),
    ];
    const next = actions.find((a) => a.type === "continue_run");
    if (!next)
      throw Error(
        "No run continuation: " + actions.map((a) => a.type).join(","),
      );
    state = apply(state, next);
  }
  const c = state.pendingChoice!;
  const before = structuredClone(state);
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "resolve_choice"),
    {
      choiceId: c.choiceId,
      selectedOptionIds: [c.options.find((o) => o.value === amount)!.id],
    },
  );
  return { before, state };
}
export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  if (!replay.ok || replay.actualFinalStateHash !== hashState(after))
    throw Error("Replay mismatch");
}
export function publicEvents(
  state: GameState,
  since: number,
  side: "corp" | "runner",
) {
  return getPlayerView(state, side).publicEvents.filter(
    (e) => e.stateVersionAfter > since,
  );
}

export function mixedWithdrawals(amount: number, stored: number) {
  const f = fixture(10, true, true, [LEASING]);
  const leasing = putCorpRootInRemote(f.state, LEASING);
  Object.assign(f.state.cardInstances[leasing]!, {
    faceup: true,
    rezzed: true,
    counters: { bit: stored },
  });
  const loaded = apply(f.state, load(f.state, f.source));
  const initial = startNextCorpTurn(loaded);
  const choice = initial.pendingChoice!;
  const open = apply(
    initial,
    offered(initial, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: choice.choiceId,
      selectedOptionIds: [choice.options.find((o) => o.value === f.source)!.id],
    },
  );
  return { initial, open, final: withdraw(open, amount), leasing };
}
