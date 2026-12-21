import { ONR_V1_RUNNER_DECK } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { gladiatorEncounter } from "../gladiator-2-0/fixture";
export { decoder } from "../variable-access-code/fixture";
import { decoder } from "../variable-access-code/fixture";

export const labyrinth = 1125;
export const labyrinthDeck = [
  ...ONR_V1_RUNNER_DECK.cards,
  { id: decoder, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));
export const labyrinthEncounter = (
  options: Pick<
    NonNullable<Parameters<typeof gladiatorEncounter>[0]>,
    "amount" | "temporary" | "contest" | "credits" | "outer"
  > = {},
) =>
  gladiatorEncounter({
    ...options,
    definitionId: labyrinth,
    rezCost: 8,
    breakerDefinitionId: decoder,
  });
