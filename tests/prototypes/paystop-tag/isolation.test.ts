import { expect, it } from "vitest";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { CARD_DEFINITIONS_BY_ID } from "../../../packages/engine/src/index";
it.each([642, 643])(
  "keeps %s outside ordinary discovery and normal Engine",
  (id) => {
    expect(authoredCardSpecByDefinitionId(id)).toBeUndefined();
    expect(CARD_DEFINITIONS_BY_ID[id]).toBeUndefined();
  },
);
