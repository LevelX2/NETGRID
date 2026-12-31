import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type Side,
} from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r034-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1071, quantity: 1 }],
};
export function exposure({
  prevent = false,
  known = false,
  duplicateIce = false,
  otherDefinition = 491,
}: {
  prevent?: boolean;
  known?: boolean;
  duplicateIce?: boolean;
  otherDefinition?: 491 | 435;
} = {}) {
  let s = createGameAfterSetup({
    seed: "cm-r034",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1001, 114, 449, 435, 491].map((id) => ({ id, quantity: id === 449 && duplicateIce ? 2 : 1 })),
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const contents = putCorpRootInRemote(s, 1001);
  const inner = putCorpIceOnServer(s, "r1", 449);
  const outer = duplicateIce
    ? putCorpIceCopyOnServer(s, "r1", 449)
    : putCorpIceOnServer(s, "r1", 435);
  const other = putCorpIceOnServer(s, "rd", 491);
  // Controlled starting-state twin: change only the concealed, unselected
  // definition at this already installed position, retaining the instance.
  s.cardInstances[other]!.definitionId = otherDefinition;
  if (known) {
    s.cardInstances[outer]!.faceup = true;
    s.cardInstances[outer]!.rezzed = true;
  }
  const preventer = prevent ? putCorpRootInRemote(s, 114) : undefined;
  if (preventer) {
    s.cardInstances[preventer]!.faceup = true;
    s.cardInstances[preventer]!.rezzed = true;
  }
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 10;
  s.corp.credits = 10;
  const source = moveRunnerCardToGrip(s, 1071);
  const playOffer = offer(s, "runner", (a) => a.source === source && a.type === "play_event");
  const opened = apply(s, playOffer);
  return { s, source, contents, inner, outer, other, opened, preventer, playOffer };
}
export function choose(s: GameState, side: Side, id: string) {
  const choice = s.pendingChoice;
  if (!choice || choice.side !== side || choice.stateVersion !== s.stateVersion ||
      !choice.options.some(option => option.id === id))
    throw Error("scope_exposure_fixture_current_choice_missing");
  return apply(
    s,
    offer(s, side, (a) => a.type === "resolve_choice"),
    { choiceId: choice.choiceId, selectedOptionIds: [id] },
  );
}
export function exposed() {
  const f = exposure();
  return { ...f, after: choose(f.opened, "runner", "fort_r1") };
}


/** Exactly one native batch, from the controlled initial board through its
 * offered fort selection, optional real paid prevention, review and done. */
export function scopedExposureMinimal(prevent = false, otherDefinition: 491 | 435 = 491) {
  const f = exposure({ prevent, duplicateIce: true, otherDefinition });
  const selected = choose(f.opened, "runner", "fort_r1");
  let blocked: GameState | undefined;
  let reviewed = selected;
  if (prevent) {
    if (!f.preventer) throw Error("scope_exposure_fixture_preventer_missing");
    blocked = choose(selected, "corp", `department_${f.preventer}`);
    reviewed = choose(blocked, "corp", "pass");
  }
  const done = choose(reviewed, "runner", "done");
  return { ...f, selected, blocked, reviewed, done };
}
