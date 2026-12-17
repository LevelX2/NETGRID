import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerResourceForTest,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { moveRunnerCardCopyToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c007-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1007, quantity: 1 }],
};
export function profile({ tagged = true, hidden = true, avoid = false } = {}) {
  let state = createGameAfterSetup({
    seed: "cm-c007",
    corpDeck,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 190, quantity: 2 },
        ...(avoid ? [{ id: 198, quantity: 1 }] : []),
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = putCorpRootInRemote(state, 1007);
  const a = installRunnerResourceForTest(state, 190);
  const b = moveRunnerCardCopyToGrip(state, 190);
  removeFromAllZones(state, b);
  state.runner.rig.resources.push(b);
  Object.assign(state.cardInstances[b]!, {
    zone: { side: "runner", zone: "rig" },
    faceup: !hidden,
    rezzed: !hidden,
  });
  state.cardInstances[a]!.faceup = !hidden;
  state.cardInstances[a]!.rezzed = !hidden;
  if (avoid) {
    const preventer = installRunnerResourceForTest(state, 198);
    state.cardInstances[preventer]!.faceup = false;
    state.cardInstances[preventer]!.rezzed = false;
    state.runner.credits = 8;
  }
  state.corp.credits = 12;
  state.runner.tags = tagged ? 1 : 0;
  return { state, source, a, b };
}
export function rez(s: GameState, source: string) {
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "rez_card" && a.source === source),
  );
}
export function abilities(s: GameState, source: string) {
  return getLegalActions(s, "corp").filter(
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}
export function exposures(s: GameState, source: string) {
  return abilities(s, source).filter(
    (a) =>
      a.payload?.cardImplementationEffectKind ===
      "expose_concealed_runner_resource",
  );
}
export function exposed() {
  const f = profile();
  const rezzed = rez(f.state, f.source);
  return {
    ...f,
    rezzed,
    after: apply(rezzed, exposures(rezzed, f.source)[1]!),
  };
}
