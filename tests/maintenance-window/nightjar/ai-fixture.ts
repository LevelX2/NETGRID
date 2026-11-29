import {
  createGameAfterSetup,
  validateGameState,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
  scoreCorpAgendaForTest,
  encounterIce,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";
import { apply, offered, fixture, isSpike } from "./fixture";

/** A controlled, fully witnessed scoring threat. The first real failed probe
 * makes the Sentry known before the AI owns its next Run. No full-game claim. */
export function knownSentryContest() {
  let state = createGameAfterSetup({
    seed: "nightjar-native-remote",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 660, quantity: 3 }],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 98, quantity: 2 },
        { id: 599, quantity: 1 },
        { id: 617, quantity: 1 },
      ],
    },
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  state.corp.clicks = 10;
  const ice = moveCorpCardToHq(state, 98);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === ice &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const zone = state.cardInstances[ice]!.zone;
  if (zone.zone !== "serverIce") throw Error("missing native installed sentry");
  const serverId = zone.serverId;
  const agenda = moveCorpCardToHq(state, 588);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === serverId,
    ),
  );
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === agenda,
    ),
  );
  scoreCorpAgendaForTest(state, 599);
  scoreCorpAgendaForTest(state, 617);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  const breaker = moveRunnerCardToGrip(state, 660);
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === breaker,
    ),
  );
  state = encounterIce(state, serverId, 98);
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "continue_run"),
  );
  state.runner.credits = 1;
  return { state, breaker, ice, serverId };
}
export function maintainedRigForRepair() {
  const f = fixture();
  let state = f.before;
  state.runner.clicks = 6;
  state.runner.credits = 30;
  for (const id of [591, 597]) {
    const card = moveRunnerCardToGrip(state, id);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === card,
      ),
    );
  }
  state = encounterIce(state, "hq", 98);
  state = apply(state, offered(state, "runner", isSpike));
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "continue_run"),
  );
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "jack_out"),
  );
  state.runner.credits = 3;
  // Controlled public-board precondition: the other central forts have the
  // same known answer requirement; repairing is compared with current play.
  addKnownSentryForAiFixture(state, "rd");
  addKnownSentryForAiFixture(state, "archives");
  const validity = validateGameState(state);
  if (!validity.ok) throw Error(JSON.stringify(validity));
  return { state, breaker: f.breaker };
}
export function addKnownSentryForAiFixture(
  state: GameState,
  serverId: "hq" | "rd" | "archives",
) {
  const source = Object.values(state.cardInstances).find(
    (card) =>
      card.definitionId === 98 &&
      card.zone.side === "corp" &&
      (card.zone.zone === "rd" || card.zone.zone === "hq"),
  );
  if (!source) throw Error("missing unused real sentry copy");
  removeEverywhere(state, source.instanceId);
  state.corp.servers
    .find((server) => server.id === serverId)!
    .ice.push(source.instanceId);
  source.zone = { side: "corp", zone: "serverIce", serverId };
  source.faceup = true;
  source.rezzed = true;
  return source.instanceId;
}
