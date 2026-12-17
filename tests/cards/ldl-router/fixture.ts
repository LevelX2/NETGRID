import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { netMatrixFixture } from "../net-matrix-technology/fixture";

export const ldlRouter = 1162;

export function ldlFixture({
  copies = 1,
  rezzed = false,
  corpCredits = 1,
  scored = true,
  runnerCredits = 0,
} = {}) {
  const f = netMatrixFixture({ credits: runnerCredits, tags: 1, scored });
  const state = f.state;
  state.corp.credits = corpCredits;
  const ids = Array.from({ length: copies }, (_, i) => {
    const id = addRezzedCorpRootForTest(
      state,
      ldlRouter,
      i === 0 ? "r3" : "r4",
      `ldl-router-${i}`,
    );
    Object.assign(state.cardInstances[id]!, { rezzed, faceup: rezzed });
    return id;
  });
  return { state, ids };
}
