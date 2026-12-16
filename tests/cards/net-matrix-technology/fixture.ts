import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { brazen, brazenAccess } from "../brazen-ai/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const netMatrix = 1106;
export const hitOnRd = 1205;
export function netMatrixFixture({
  copies = 1,
  tags = 2,
  credits = 3,
  badPublicity = 0,
  event = false,
  scored = true,
  loss = false,
} = {}) {
  const f = brazenAccess({ rd: true });
  const state = f.beforeRun;
  state.runner.tags = tags;
  state.runner.credits = credits;
  state.runner.clicks = 4;
  state.corp.badPublicity = badPublicity;
  const sources = Array.from({ length: copies }, (_, i) => {
    const id = addCorpCardToHqForTest(
      state,
      netMatrix,
      `scored-net-matrix-${i}`,
    );
    if (scored) {
      removeFromAllZones(state, id);
      state.corp.scoreArea.push(id);
      Object.assign(state.cardInstances[id]!, {
        faceup: true,
        zone: { side: "corp", zone: "scoreArea" },
      });
    }
    return id;
  });
  const eventId = "c006-hit-on-rd";
  if (event) addRunnerHandCard(state, eventId, hitOnRd);
  if (loss) addRezzedCorpRootForTest(state, 544, "rd", "c006-newsgroup");
  return {
    state,
    sources,
    eventId,
    brazenId: state.corp.rd.find(
      (id) => state.cardInstances[id]?.definitionId === brazen,
    )!,
  };
}
