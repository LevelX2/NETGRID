import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { wastelandCorpFixture } from "../wasteland/fixture";
import { finishQuotaTurn } from "../net-psychosis/fixture";

export const esaQuality = 1158;
type State = ReturnType<typeof wastelandCorpFixture>["corp"];
export function esaFixture(seed = "esa-quality") {
  const f = wastelandCorpFixture({ seed });
  const state = f.corp;
  state.corp.credits = 0;
  const id = addCorpCardToHqForTest(state, esaQuality, "esa-node");
  const second = addCorpCardToHqForTest(state, esaQuality, "esa-second-node");
  return { state, id, second };
}

export function installEsa(state: State, id: string, fort = "new_remote") {
  return apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === fort,
  );
}

export function rezEsa(state: State, id: string) {
  return apply(state, "corp", (a) => a.type === "rez_card" && a.source === id);
}

export function cashEsa(state: State, id: string) {
  return apply(
    state,
    "corp",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === id &&
      a.payload?.cardImplementationSourceCounterType === "quality",
  );
}

export function nextEsaCorpTurn(input: State) {
  let state = input;
  if (state.activeSide === "corp") state = finishQuotaTurn(state, "corp");
  state = finishQuotaTurn(state, "runner");
  while (state.pendingChoice?.side === "corp") {
    const choice = state.pendingChoice;
    state = applyChoices(
      state,
      "corp",
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  }
  return state;
}
