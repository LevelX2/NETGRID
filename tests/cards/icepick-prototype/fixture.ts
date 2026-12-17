import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { gladiatorEncounter } from "../gladiator-2-0/fixture";

export const icepick = 1184;
export const icepickRunnerDeck = [
  ...DEMO_DECKS.demo_runner_001.cards,
  { id: icepick, quantity: 1 },
  { id: 266, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));

export function icepickInstallFixture() {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "rip-icepick-installed",
      corpDeck: DEMO_DECKS.demo_corp_001,
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: icepick, quantity: 1 },
        ],
      },
    }),
  );
  state.runner.credits = 0;
  const source = Object.values(state.cardInstances).find(
    (c) => c.definitionId === icepick,
  )!.instanceId;
  removeFromAllZones(state, source);
  state.runner.grip.push(source);
  state.cardInstances[source]!.zone = { side: "runner", zone: "grip" };
  const next = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  return { state, source, next };
}

export function icepickEncounter({
  definitionId = 1140,
  credits = 2,
  contest = false,
  temporary = false,
}: {
  definitionId?: number;
  credits?: number;
  contest?: boolean;
  temporary?: boolean;
} = {}) {
  return gladiatorEncounter({
    definitionId,
    rezCost: definitionId === 1140 ? 4 : 7,
    breakerDefinitionId: icepick,
    secondBreakerDefinitionId: 266,
    credits,
    contest,
    temporary,
    caseId: "icepick",
    configure(state) {
      state.runner.memoryUsed = 2;
    },
  });
}
