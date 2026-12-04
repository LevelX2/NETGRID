import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  removeEverywhere,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offered } from "./fixture";

export function unusedBufferToGrip(state: Parameters<typeof apply>[0]) {
  const instance = Object.values(state.cardInstances).find(
    (card) =>
      card.definitionId === 668 &&
      !state.runner.rig.hardware.includes(card.instanceId),
  );
  if (!instance) throw new Error("Missing uninstalled Buffer Core");
  removeEverywhere(state, instance.instanceId);
  instance.zone = { side: "runner", zone: "grip" };
  instance.faceup = true;
  state.runner.grip.push(instance.instanceId);
  return instance.instanceId;
}

export function bufferReservationFixture() {
  let state = createGameAfterSetup({
    seed: "buffer-reservation-20261204",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 668, quantity: 3 },
        { id: 631, quantity: 3 },
        { id: 349, quantity: 1 },
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 98, quantity: 3 }],
    },
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.runner.credits = 40;
  state.corp.credits = 40;
  putCorpIceOnServer(state, "hq", 98);
  state = toRunnerTurnFromCorpMain(state);
  const core = moveRunnerCardToGrip(state, 668);
  const breaker = moveRunnerCardToGrip(state, 631);
  for (const id of [core, breaker])
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  return { state, core, breaker };
}
