import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { createGameAfterSetup, getLegalActions } from "../index";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
  scoreCorpAgendaForTest,
} from "./mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  setCorpRunBudgetForTest,
} from "./index-test-helpers";
import { removeFromAllZones } from "../game/state/zone-mutation";

/** Synthetic deck/board preparation, real event plays and subsequent native
 * run, access and trace actions. No pre-seeded prevention grants. */
export function cumulativeTagAvoidanceFixture(options: {
  grants: number;
  shield?: boolean;
  fallGuy?: boolean;
  hunters?: boolean;
  mandate?: boolean;
  reserve?: number;
}) {
  const { grants, shield, fallGuy, hunters, mandate, reserve } = options;
  let state = createGameAfterSetup({
    seed: "cumulative-tag-avoidance",
    traceRulesProfile: "modern_open",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (c) => ![461, 674, 724].includes(c.id),
        ),
        { id: 674, quantity: 1 },
        { id: 461, quantity: 2 },
        ...(mandate ? [{ id: 724, quantity: 1 }] : []),
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter(
          (c) => ![328, 373, 1054].includes(c.id),
        ),
        ...(grants ? [{ id: 328, quantity: grants }] : []),
        ...(fallGuy ? [{ id: 373, quantity: 1 }] : []),
        ...(shield ? [{ id: 1054, quantity: 1 }] : []),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  putCorpRootInRemote(state, 674);
  if (hunters) {
    addRezzedCorpIceForTest(state, 461, "r1", "first");
    addRezzedCorpIceForTest(state, 461, "r1", "second");
  }
  if (mandate) scoreCorpAgendaForTest(state, 724);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 35;
  state.corp.credits = 12;
  if (reserve !== undefined) {
    setCorpRunBudgetForTest(state, "install_rez", reserve);
    state.corp.credits += 7 - reserve;
  }
  const sources = Object.values(state.cardInstances)
    .filter((c) => c.definitionId === 328 && c.owner === "runner")
    .map((c) => c.instanceId);
  if (sources.length !== grants)
    throw Error("cumulative_tag_avoidance_fixture_sources");
  for (const id of sources) {
    removeFromAllZones(state, id);
    state.runner.grip.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: true,
      rezzed: true,
    });
  }
  const fall = fallGuy ? moveRunnerCardToGrip(state, 373) : undefined;
  const sidecar = shield ? moveRunnerCardToGrip(state, 1054) : undefined;
  const initial = structuredClone(state);
  for (const id of sources)
    state = apply(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === id,
    );
  if (fall)
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === fall,
    );
  if (sidecar)
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === sidecar,
    );
  return { state, initial, sources, fall, sidecar };
}

export function advanceCumulativeTagAvoidanceRun(
  state: GameState,
  stopAfterHunters = false,
): GameState {
  const initialTags = state.runner.tags,
    initialStock = state.runnerTagAvoidance?.grants.length ?? 0;
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  for (let i = 0; i < 30; i++) {
    if (
      stopAfterHunters &&
      state.runner.tags -
        initialTags +
        initialStock -
        (state.runnerTagAvoidance?.grants.length ?? 0) ===
        2
    )
      return state;
    if (getLegalActions(state, "runner").some((a) => a.type === "access_card"))
      return state;
    if (state.trace && state.pendingChoice) {
      const option = state.pendingChoice.options.find(
        (o) => o.value === 0 || o.id === "pass",
      );
      if (!option) throw Error("cumulative_trace_fixture_option");
      state = applyChoice(state, state.pendingChoice.side, option.id);
    } else {
      const a = [
        ...getLegalActions(state, "corp"),
        ...getLegalActions(state, "runner"),
      ].find((a) => ["decline_rez", "continue_run"].includes(a.type));
      if (!a) throw Error("cumulative_trace_fixture_action");
      state = apply(state, a.side, (x) => x.actionId === a.actionId);
    }
  }
  throw Error("cumulative_trace_fixture_limit");
}

export function openCumulativeTagVault(state: GameState): GameState {
  return apply(state, "runner", (a) => a.type === "access_card");
}
