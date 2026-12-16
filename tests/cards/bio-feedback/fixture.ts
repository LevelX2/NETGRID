import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { wastelandCorpFixture } from "../wasteland/fixture";

export const bioFeedback = 1145;
export const umbrella = 398;
export function bioFeedbackFixture({
  tags = 2,
  credits = 3,
  cybernetics = 3,
  protection = false,
  seed = "bio-feedback",
} = {}) {
  const f = wastelandCorpFixture({ seed });
  const state = f.corp;
  state.corp.credits = credits;
  state.runner.tags = tags;
  const source = addCorpCardToHqForTest(
    state,
    bioFeedback,
    "bio-feedback-operation",
  );
  const install = (
    id: string,
    definitionId: number,
    kind: "hardware" | "resources",
  ) => {
    addRunnerHandCard(state, id, definitionId);
    removeFromAllZones(state, id);
    state.runner.rig[kind].push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "rig" },
    });
    return id;
  };
  const targets = [339, 339, 337]
    .slice(0, cybernetics)
    .map((def, index) => install(`bio-cybernetic-${index}`, def, "hardware"));
  const ordinary = install("bio-non-cybernetic", 351, "hardware");
  const shield = protection
    ? install("bio-umbrella", umbrella, "resources")
    : undefined;
  return { state, source, targets, ordinary, shield, wasteland: f.source };
}
