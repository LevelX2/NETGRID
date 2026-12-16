import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { weaselFixture } from "../weasel/fixture";

export const wu = 1275;
export function wuFixture({
  copies = 2,
  rdLimit = 8,
  corpCredits = 4,
  mixed = false,
} = {}) {
  const f = weaselFixture({ copies: mixed ? 1 : 0, chuck: mixed });
  const s = f.state;
  s.corp.credits = corpCredits;
  const wuIds = Array.from({ length: copies }, (_, i) => `wu-reporter-${i}`);
  for (const id of wuIds) {
    s.cardInstances[id] = {
      instanceId: id,
      definitionId: wu,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    s.runner.rig.resources.push(id);
  }
  const before = s.corp.rd.slice();
  const top = [599, 514, 435].map((definition, index) => {
    const id = addCorpCardToHqForTest(s, definition, `wu-rd-secret-${index}`);
    removeFromAllZones(s, id);
    s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    return id;
  });
  s.corp.rd = [...top, ...before];
  for (const id of s.corp.rd.slice(rdLimit)) {
    removeFromAllZones(s, id);
    s.corp.archives.push(id);
    Object.assign(s.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
      rezzed: false,
    });
  }
  return { ...f, wuIds, rdTop: top };
}
export function beginWu(f: ReturnType<typeof wuFixture>) {
  f.state.corp.clicks = 0;
  return apply(f.state, "corp", (a) => a.type === "end_turn");
}
