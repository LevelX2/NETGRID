import { DEMO_DECKS, type CardInstanceId, type GameState, type LegalAction } from "../../../packages/shared/src/index";
import {
  apply, applyChoice, applyChoices, moveRunnerCardCopyToGrip,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addInstalledRunnerProgramForTest, addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { mirrorsFixture } from "../house-of-mirrors/fixture";
import { insideInformation } from "../inside-information/fixture";

export const roberto = 1315;
export const bakdoor = 216;
export const robertoTrash = (id: CardInstanceId) => (action: LegalAction) =>
  action.source === id && action.payload?.abilityKind === "corp_trash_installed_runner_resource";

export function robertoFixture(copies = 1, mixed = false) {
  const runnerDeck = { ...DEMO_DECKS.demo_runner_001,
    cards: [...DEMO_DECKS.demo_runner_001.cards, { id: insideInformation, quantity: 1 },
      ...(copies ? [{ id: roberto, quantity: copies }] : [])],
  };
  const robertos: CardInstanceId[] = [];
  let interna: CardInstanceId, raptor: CardInstanceId, link: CardInstanceId, mixedIce: CardInstanceId;
  const f = mirrorsFixture(true, 12, (initial) => {
    let state = initial;
    for (const definitionId of [...Array<number>(copies).fill(roberto), insideInformation]) {
      const id = moveRunnerCardCopyToGrip(state, definitionId);
      state = apply(state, "runner", (a) => a.type === "install_card" && a.source === id);
      if (definitionId === roberto) robertos.push(id);
      else interna = id;
    }
    raptor = addInstalledRunnerProgramForTest(state, 266, "roberto-raptor");
    state.cardInstances[raptor]!.strengthModifier = 10;
    link = addInstalledRunnerProgramForTest(state, bakdoor, "roberto-bakdoor");
    if (mixed) mixedIce = addRezzedCorpIceForTest(state, 439, "r2", "roberto-mixed-cerberus");
    state.runner.credits = 12;
    return state;
  }, runnerDeck);
  const copied = applyChoice(f.offered, "corp", f.offered.pendingChoice!.options.find(
    (o) => o.value === (mixed ? mixedIce : f.trace),
  )!.id);
  return { ...f, copied, robertos, interna: interna!, raptor: raptor!, link: link! };
}

export function nextRobertoRunnerTurn(state: GameState) {
  let next = apply(state, "corp", (a) => a.type === "end_turn");
  while (next.pendingChoice?.source === "discard_phase") {
    const choice = next.pendingChoice;
    next = applyChoices(next, choice.side, choice.options.slice(0, choice.minSelections).map((o) => o.id));
  }
  return next;
}

export function robertoIncomeAndTrashFixture() {
  const f = robertoFixture(2);
  const corp = toCorpTurnFromRunnerMain(f.state);
  const removed = apply(corp, "corp", robertoTrash(f.robertos[0]!));
  return { ...f, corp, removed, next: nextRobertoRunnerTurn(removed) };
}

export function traceThroughToSelectedBaseLink(input: GameState, link: CardInstanceId) {
  let state = apply(input, "runner", (a) => a.type === "continue_run");
  for (let step = 0; step < 5 && state.pendingChoice?.source && !state.pendingChoice.source.startsWith("trace_base_link:"); step++) {
    const choice = state.pendingChoice;
    state = applyChoice(state, choice.side, choice.options[0]!.id);
  }
  if (!state.pendingChoice?.source.startsWith("trace_base_link:")) throw Error("Expected an actual Trace Base Link selection");
  return applyChoice(state, "runner", state.pendingChoice.options.find((o) => o.value === link)!.id);
}
