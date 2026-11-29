import { expect, it } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
it.each([638, 639, 640, 641])(
  "does not activate prototype %s in the ordinary registry",
  (id) => {
    expect(getPublicCardView(id)).toBeUndefined();
  },
);
