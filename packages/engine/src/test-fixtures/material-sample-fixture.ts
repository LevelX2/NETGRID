import { DEMO_DECKS } from "@netgrid/shared";
import {
  createMechanicFixtureGameAfterSetup,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
  toRunnerTurn,
  apply,
} from "./mechanic-smoke-fixtures";
import { removeFromAllZones } from "../game/state/zone-mutation";
import { playSparePartRun } from "./spare-part-return-fixture";
export { applyChoice, applyChoices } from "./mechanic-smoke-fixtures";

export function materialSampleFixture(extraHardware: number[] = []) {
  const state = toRunnerTurn(
    createMechanicFixtureGameAfterSetup({
      seed: "material-sample",
      corpDeck: DEMO_DECKS.demo_corp_001,
      runnerDeck: {
        id: "material-sample",
        name: "Material Sample",
        side: "runner",
        identity: 587,
        cards: [1256, 1240, 668, 1236, 640, 595, ...extraHardware].map(
          (id) => ({
            id,
            quantity: id === 595 ? 16 : 1,
          }),
        ),
      },
    }),
  );
  for (const id of [...state.runner.grip]) {
    removeFromAllZones(state, id);
    state.runner.stack.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    });
  }
  putCorpRootInRemote(state, 588);
  const event = moveRunnerCardToGrip(state, 1256);
  const fresh = moveRunnerCardToGrip(state, 1240);
  state.runner.credits = 0;
  state.corp.credits = 0;
  const target = (definitionId: number) =>
    state.runner.stack.find(
      (id) => state.cardInstances[id]!.definitionId === definitionId,
    )!;
  return {
    state,
    event,
    fresh,
    aster: target(668),
    pico: target(1236),
    costly: target(640),
  };
}

export function reachSampleOffer(
  f: ReturnType<typeof materialSampleFixture>,
  server = "r1",
) {
  let s = playSparePartRun(f.state, f.event, server);
  for (
    let n = 0;
    n < 20 && s.run && !s.pendingChoice && s.run.phase !== "access";
    n++
  )
    s = apply(s, s.activeSide, (a) =>
      ["continue_run", "decline_rez"].includes(a.type),
    );
  if (s.pendingChoice?.source !== "successful_run.search_stack_hardware")
    throw Error("material_sample_offer_missing:" + s.pendingChoice?.source);
  return s;
}
