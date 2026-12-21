import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { gladiatorEncounter, raptor } from "../gladiator-2-0/fixture";
export const wax = 1123;
export const oldSentry = 1124;
export const corpDeck = [
  ...ONR_V1_CORP_DECK.cards,
  { id: wax, quantity: 2 },
  { id: oldSentry, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));
export const runnerDeck = [
  ...ONR_V1_RUNNER_DECK.cards,
  { id: raptor, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));
export function waxEncounter(
  options: {
    temporary?: boolean;
    funds?: number;
    runnerCredits?: number;
    caseId?: string;
  } = {},
) {
  let copyTarget = "";
  const f = gladiatorEncounter({
    definitionId: wax,
    rezCost: 0,
    temporary: options.temporary ?? false,
    contest: true,
    credits: options.runnerCredits ?? 2,
    caseId: options.caseId ?? "",
    configure(state) {
      state.corp.credits = options.funds ?? 2;
      addCorpCardToHqForTest(state, oldSentry, "wax-visible-copy-target");
      copyTarget = putCorpIceOnServer(state, "hq", oldSentry);
      state.cardInstances[copyTarget]!.rezzed = true;
      state.cardInstances[copyTarget]!.faceup = true;
    },
  });
  return { ...f, copyTarget };
}
