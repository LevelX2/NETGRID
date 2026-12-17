import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../packages/engine/src/index";
import {
  installRunnerResourceForTest,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS } from "../../packages/shared/src/index";
import {
  apply,
  assertReplay,
  choose,
  offer,
} from "../maintenance-window/repair-reactive-group/fixture";

const jayneId = 1062;
const mateoId = 1064;
function fixture() {
  const matchId = "cm-jayne-mateo-bank-cost";
  const deck = DEMO_DECKS.demo_runner_001;
  const runnerDeck = {
    ...deck,
    cards: [
      ...deck.cards.filter(({ id }) => id !== jayneId && id !== mateoId),
      { id: jayneId, quantity: 1 },
      { id: mateoId, quantity: 1 },
    ],
  };
  let state = createGameAfterSetup({
    matchId,
    seed: matchId,
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  putCorpRootInRemote(state, 594);
  const jayne = installRunnerResourceForTest(state, jayneId);
  const mateo = installRunnerResourceForTest(state, mateoId);
  state = toRunnerTurnFromCorpMain(state);
  return { state, jayne, mateo };
}

it.each([false, true])(
  "Jayne’s paid remote run survives Mateo’s real departure and optional meat prevention (prevent=%s)",
  (prevent) => {
    const { state, jayne, mateo } = fixture();
    const price = offer(
      state,
      "runner",
      (a) =>
        a.source === jayne &&
        a.payload?.runnerAbility === "bank_resource_sacrifice_remote_run" &&
        a.payload?.targetCardId === mateo,
    );
    expect(price.costs).toEqual([{ trashInstalledCardId: mateo }]);
    let paid = apply(state, price);
    expect(paid.runner.heap).toContain(mateo);
    expect(paid.runner.coreDamage).toBe(state.runner.coreDamage + 1);
    expect(paid.pendingChoice).toBeDefined();
    const options = paid.pendingChoice!.options;
    const selected = prevent
      ? options.find(
          (opt) =>
            opt.metadata?.optionKind === "prevent_damage" &&
            opt.selectable !== false,
        )
      : options.find((opt) => opt.metadata?.optionKind === "do_not_prevent");
    expect(selected).toBeDefined();
    paid = choose(paid, selected!.id);
    expect(paid.runner.grip).toHaveLength(
      state.runner.grip.length - (prevent ? 1 : 2),
    );
    expect(paid.runner.heap.includes(jayne)).toBe(prevent);
    expect(paid.runner.clicks).toBe(state.runner.clicks);
    const generated = getLegalActions(paid, "runner").filter(
      (act) =>
        act.source === jayne &&
        act.payload?.runnerAbility === "resource_sacrifice_remote_run",
    );
    expect(generated.map((act) => act.payload?.serverId)).toEqual(["r1"]);
    const started = apply(paid, generated[0]!);
    expect(started.run?.attackedServerId).toBe("r1");
    expect(started.runner.clicks).toBe(state.runner.clicks);
    assertReplay(state, started);
  },
);
