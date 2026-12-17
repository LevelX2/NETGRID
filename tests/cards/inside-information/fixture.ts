import { type CardInstanceId, DEMO_DECKS } from "../../../packages/shared/src/index";
import { apply, applyChoice, moveRunnerCardToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { mirrorsFixture } from "../house-of-mirrors/fixture";

export const insideInformation = 1314;
export const preventSubroutine = "hidden_prevent_encountered_subroutine";
export function insideInformationFixture({ temporary = true, credits = 20, target = "trace", copies = 1 }: {
  temporary?: boolean; credits?: number; target?: "trace" | "wall" | "mixed"; copies?: number;
} = {}) {
  const deck = DEMO_DECKS.demo_runner_001;
  const runnerDeck = { ...deck, cards: [...deck.cards, { id: insideInformation, quantity: copies }] };
  const resources: CardInstanceId[] = [];
  let mixed: CardInstanceId | undefined;
  const f = mirrorsFixture(temporary, 12, (initial) => {
    const ids = Object.values(initial.cardInstances).filter((card) => card.definitionId === insideInformation).map((card) => card.instanceId);
    let state = initial;
    for (const id of ids) {
      if (!resources.length) moveRunnerCardToGrip(state, insideInformation);
      else {
        state.runner.stack = state.runner.stack.filter((card) => card !== id);
        if (!state.runner.grip.includes(id)) state.runner.grip.push(id);
        Object.assign(state.cardInstances[id]!, { zone: { side: "runner", zone: "grip" }, faceup: true, rezzed: true });
      }
      resources.push(id);
      state = apply(state, "runner", (a) => a.type === "install_card" && a.source === id);
    }
    if (target === "mixed") mixed = addRezzedCorpIceForTest(state, 465, "r2", "interna-mixed-laser-wire");
    state.runner.credits = credits;
    return state;
  }, runnerDeck);
  const encountered = applyChoice(f.offered, "corp", f.offered.pendingChoice!.options.find((o) => o.value === (target === "mixed" ? mixed : f[target]))!.id);
  return { ...f, resources, resource: resources[0]!, encountered };
}
