import { createGameAfterSetup, getLegalActions } from "../../../packages/engine/src/index";
import { DEMO_DECKS, RandomPurposeCode } from "../../../packages/shared/src/index";
import { apply, applyChoice, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { rollDeterministicDie } from "../../../packages/engine/src/game/state/draw-random";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const resourceControl = 1304;
export function resourceControlFixture({
  tagged = false, copies = 1, remaining = 20, seed = "base",
}: { tagged?: boolean; copies?: number; remaining?: number; seed?: string } = {}) {
  const matchId = `resource-control-${seed}-${tagged}-${copies}-${remaining}`;
  const state = toRunnerTurn(createGameAfterSetup({
    seed: matchId,
    matchId,
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  }));
  const sources = Array.from({ length: copies }, (_, index) =>
    addRezzedCorpRootForTest(state, resourceControl, index === 0 ? "r1" : "r2", `resource-control-${index}`),
  );
  for (const id of state.runner.stack.splice(remaining)) {
    const card = state.cardInstances[id]!;
    card.zone = { side: "runner", zone: "heap" };
    card.faceup = true;
    state.runner.heap.push(id);
  }
  state.runner.tags = tagged ? 1 : 0;
  state.corp.credits = 1;
  const event = "resource-control-draw-three";
  addRunnerHandCard(state, event, 307);
  return { state, sources, event };
}

export function previewResourceControlDice(f: ReturnType<typeof resourceControlFixture>, draws: number) {
  const probe = structuredClone(f.state);
  return Array.from({ length: draws }, (_, i) =>
    f.sources.map((source) => rollDeterministicDie(probe, [
      RandomPurposeCode.ResourceControlDrawDie, source, f.state.stateVersion + 1, i + 1,
    ])),
  ).flat();
}

export function runResourceControlDraw(f: ReturnType<typeof resourceControlFixture>) {
  return apply(f.state, "runner", (a) => a.type === "play_event" && a.source === f.event);
}
export function taggedResourceControlFixture() {
  for (let n = 0; n < 50; n++) {
    const f = resourceControlFixture({ tagged: true, seed: String(n) });
    const planned = previewResourceControlDice(f, 3);
    if (planned[0] === 2 && planned[1] !== 2 && planned[2] !== 2) {
      const offered = runResourceControlDraw(f);
      const option = offered.pendingChoice?.options.find((o) => o.value === f.state.runner.grip[0])?.id;
      if (!option) throw Error("Expected private Resource Control discard from actual drawn card");
      const next = applyChoice(offered, "runner", option);
      return { ...f, planned, offered, next, option };
    }
  }
  throw Error("No Resource Control seed found");
}
