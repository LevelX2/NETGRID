import { ONR_V1_RUNNER_DECK } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { gladiatorEncounter, raptor } from "../gladiator-2-0/fixture";

export const poodle = 1136;
export const poodleRunnerDeck = [
  ...ONR_V1_RUNNER_DECK.cards,
  { id: raptor, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));
export const poodleEncounter = (
  options: Pick<
    NonNullable<Parameters<typeof gladiatorEncounter>[0]>,
    "amount" | "temporary" | "credits" | "stealth" | "contest"
  > = {},
) => gladiatorEncounter({ ...options, definitionId: poodle, rezCost: 0 });
