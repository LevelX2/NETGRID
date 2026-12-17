import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  icepickId,
  registrationFixture,
} from "../electronic-registration/fixture";

export const softwareHouse = 1302;
export function softwareHouseFixture({
  credits = 4,
  rezzed = true,
  copies = 1,
  definitionId = icepickId,
} = {}) {
  const electronic = registrationFixture({
    programs: [definitionId],
    seed: `rip-software-house-${credits}-${rezzed}-${copies}-${definitionId}`,
  });
  const state = electronic.before;
  const houses = Array.from({ length: copies }, (_, index) => {
    const id = addRezzedCorpRootForTest(
      state,
      softwareHouse,
      index === 0 ? "r1" : "r2",
      `software-house-${index}`,
    );
    state.cardInstances[id]!.rezzed = rezzed;
    state.cardInstances[id]!.faceup = rezzed;
    return id;
  });
  state.corp.credits = credits;
  state.runner.clicks = 3;
  const installed = electronic.installed[0]!.instanceId;
  return { ...electronic, state, houses, installed };
}

export function installSoftwareCandidate(
  f: ReturnType<typeof softwareHouseFixture>,
) {
  return apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.second,
  );
}

export function softwareHouseTranscript() {
  const f = softwareHouseFixture();
  const offer = installSoftwareCandidate(f);
  const marked = applyChoice(offer, "corp", "mark");
  return { ...f, offer, marked };
}
