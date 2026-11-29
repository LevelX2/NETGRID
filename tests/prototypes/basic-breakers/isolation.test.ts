import { expect, it } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
it.each([629, 630, 631])(
  "does not add experimental definition %s to the normal catalog",
  (id) => {
    expect(getPublicCardView(id)).toBeUndefined();
    expect(authoredCardSpecByDefinitionId(id)).toBeUndefined();
  },
);
