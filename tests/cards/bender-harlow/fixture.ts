import { ONR_V1_RUNNER_DECK } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { gladiatorEncounter } from "../gladiator-2-0/fixture";

export const bender = 1170;
export const legionnaire = 1126;
export const redecorator = 151;
export const benderRunnerDeck = [
  ...ONR_V1_RUNNER_DECK.cards,
  { id: redecorator, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));

export function benderEncounter({
  mode = "rezzed",
  temporary = false,
  contest = false,
  credits = 7,
}: {
  mode?: "rezzed" | "unrezzed" | "remote";
  temporary?: boolean;
  contest?: boolean;
  credits?: number;
} = {}) {
  let source = "";
  const result = gladiatorEncounter({
    definitionId: legionnaire,
    rezCost: 6,
    breakerDefinitionId: redecorator,
    temporary,
    contest,
    credits,
    caseId: `bender-${mode}`,
    configure(state, server, breaker) {
      source = addRezzedCorpRootForTest(
        state,
        bender,
        mode === "remote" ? "hq" : server,
        "trace_tax",
      );
      state.cardInstances[source]!.rezzed = mode !== "unrezzed";
      state.cardInstances[source]!.faceup = mode !== "unrezzed";
      state.cardInstances[breaker]!.strengthModifier = 2;
    },
  });
  return { ...result, source };
}
